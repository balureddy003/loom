import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { parse as parseYaml, stringify } from "yaml";
import { createOrder, initWorkspace, listOrders, showOrder, testHooks, WorkspaceError } from "../bin/lib/workspace.mjs";
import { readSnapshot } from "../src/reader/index.js";
import { fixture, hashTree } from "./helpers.js";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repoRoot = resolve(runtimeDir, "..");
const bin = join(runtimeDir, "bin", "loom.mjs");
const loom = (cwd: string, ...args: string[]) => spawnSync(process.execPath, [bin, ...args], { encoding: "utf8", cwd });

const scratch = mkdtempSync(join(tmpdir(), "loom-ws-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const fresh = () => join(scratch, `t${n++}`);
/** An initialised workspace; returns the folder, the workspace root and the factory id. */
function workspace(id = "demo") {
  const dir = fresh();
  mkdirSync(dir);
  const r = initWorkspace({ dir, id });
  return { dir, root: r.root, id, orders: join(r.root, "factories", id, "orders") };
}
const good = { title: "Add login", outcome: "Users can sign in", gates: ["tests pass"], costCeiling: 5, price: 8 };
const newArgs = ["order", "new", "--title", "Add login", "--outcome", "Users can sign in", "--gate", "tests pass", "--ceiling", "5", "--price", "8"];
const validate = (path: string) => spawnSync(process.execPath, [bin, "validate", path], { encoding: "utf8" });
const problemsOf = (fn: () => unknown): string[] => {
  try {
    fn();
  } catch (e) {
    if (e instanceof WorkspaceError) return e.problems;
    throw e;
  }
  throw new Error("expected a WorkspaceError");
};

describe("G1 and G2: loom init", () => {
  it("creates a workspace that loom validate accepts, with the chosen factory id", () => {
    const dir = fresh();
    mkdirSync(dir);
    const run = loom(dir, "init", "--id", "demo");
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain("wrote .loom/factories/demo/factory.yaml");
    const v = validate(join(dir, ".loom"));
    expect(v.status, v.stdout).toBe(0);
    const factory = parseYaml(readFileSync(join(dir, ".loom/factories/demo/factory.yaml"), "utf8"));
    const ledger = parseYaml(readFileSync(join(dir, ".loom/factories/demo/orders/ledger.yaml"), "utf8"));
    expect(factory.id).toBe("demo");
    expect(ledger.factory).toBe("demo");
  });

  it("works from the library with no process involvement and the reader can read it", () => {
    const { root, id } = workspace();
    expect(readSnapshot(root, id).factory?.id).toBe(id);
  });

  it("refuses an existing .loom (folder, empty folder, file, symlink) and changes nothing", () => {
    const first = fresh();
    mkdirSync(first);
    expect(loom(first, "init").status).toBe(0);
    const before = hashTree(first);
    const again = loom(first, "init");
    expect(again.status).toBe(1);
    expect(again.stderr).toContain("already exists");
    expect(hashTree(first)).toBe(before);

    for (const make of [(p: string) => mkdirSync(p), (p: string) => writeFileSync(p, "x"), (p: string) => symlinkSync(first, p)]) {
      const dir = fresh();
      mkdirSync(dir);
      make(join(dir, ".loom"));
      const run = loom(dir, "init");
      expect(run.status).toBe(1);
      expect(run.stderr).toContain("already exists");
    }
  });

  it("rejects a bad factory id before writing anything", () => {
    const dir = fresh();
    mkdirSync(dir);
    expect(problemsOf(() => initWorkspace({ dir, id: "../evil" }))[0]).toContain("not valid");
    expect(existsSync(join(dir, ".loom"))).toBe(false);
  });
});

describe("G3: order new", () => {
  it("writes a valid order file, adds a draft ledger entry, and the next call gets the next id", () => {
    const { dir, root, orders } = workspace();
    const run = loom(dir, ...newArgs);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.split("\n")[0]).toBe("ord_000001");
    const second = loom(dir, ...newArgs, "--depends-on", "ord_000001");
    expect(second.stdout.split("\n")[0]).toBe("ord_000002");
    const v = validate(root);
    expect(v.status, v.stdout).toBe(0);
    const ledger = parseYaml(readFileSync(join(orders, "ledger.yaml"), "utf8"));
    expect(ledger.orders.map((e: { id: string }) => e.id)).toEqual(["ord_000001", "ord_000002"]);
    expect(ledger.orders[1]).toMatchObject({ state: "draft", dependsOn: ["ord_000001"], actuals: { costUnits: null, estimated: true } });
    for (const e of ledger.orders) expect(existsSync(join(orders, e.file))).toBe(true);
    const order = parseYaml(readFileSync(join(orders, ledger.orders[0].file), "utf8"));
    expect(order).toMatchObject({ kind: "OutcomeOrder", status: "quoted", costCeiling: { amount: 5, currency: "XXX" } });
  });

  it("warns when the context index is absent and rejects a bill that disagrees with it", () => {
    const { root, id, orders } = workspace();
    const withContext = { ...good, context: ["product-context@0.1.0"] };
    const made = createOrder({ root, factoryId: id, ...withContext });
    expect(made.warnings?.[0]).toContain("context/index.yaml is absent");
    writeFileSync(join(orders, "..", "context", "index.yaml"), stringify({ kind: "ContextIndex", specVersion: "0.1.0", factory: id, packs: [{ id: "product-context", path: "context/product-context.md", version: "0.1.0", summary: "Product." }] }));
    expect(problemsOf(() => createOrder({ root, factoryId: id, ...withContext, context: ["product-context@0.2.0"] }))[0]).toContain("is 0.1.0 in the index, not 0.2.0");
  });

  it("allocates above the highest id on the ledger or on disk and never reuses it", () => {
    const { root, id, orders } = workspace();
    writeFileSync(join(orders, "000007-stray.yaml"), "kind: OutcomeOrder\n");
    expect(createOrder({ root, factoryId: id, ...good }).id).toBe("ord_000008");
  });

  it("keeps comments in the ledger", () => {
    const { root, id, orders } = workspace();
    createOrder({ root, factoryId: id, ...good });
    const text = readFileSync(join(orders, "ledger.yaml"), "utf8");
    expect(text).toContain("# Manual order ledger");
    expect(text).toContain("# state values:");
  });

  it("survives hostile text, writing it as data", () => {
    const { root, id, orders } = workspace();
    const title = `a: b # c --- {{ x }} "q" 'r'`;
    const made = createOrder({ root, factoryId: id, ...good, title, outcome: "line: with {{ braces }} and --- and \"quotes\"" });
    expect(listOrders({ root, factoryId: id }).orders[0]?.title).toBe(title);
    expect(showOrder({ root, factoryId: id, id: made.id }).outcome).toContain("{{ braces }}");
    expect(readdirSync(orders).filter((f) => f.endsWith(".tmp") || f.endsWith(".lock"))).toEqual([]);
  });

  it("two racing processes get different ids and both files and entries exist", async () => {
    const { dir, root, orders } = workspace();
    const runOne = () => new Promise<number | null>((done) => spawn(process.execPath, [bin, ...newArgs], { cwd: dir }).on("close", done));
    const codes = await Promise.all([runOne(), runOne(), runOne(), runOne()]);
    expect(codes).toEqual([0, 0, 0, 0]);
    const ledger = parseYaml(readFileSync(join(orders, "ledger.yaml"), "utf8"));
    expect(ledger.orders.map((e: { id: string }) => e.id).sort()).toEqual(["ord_000001", "ord_000002", "ord_000003", "ord_000004"]);
    expect(validate(root).status).toBe(0);
  });

  it("removes the order file when the ledger write fails, and leaves the ledger as it was", () => {
    const { root, id, orders } = workspace();
    const before = hashTree(orders);
    testHooks.afterOrderFile = () => {
      throw new WorkspaceError(["simulated ledger failure"]);
    };
    try {
      expect(problemsOf(() => createOrder({ root, factoryId: id, ...good }))).toEqual(["simulated ledger failure"]);
    } finally {
      testHooks.afterOrderFile = null;
    }
    expect(hashTree(orders)).toBe(before);
  });
});

describe("G4: invalid input writes nothing and names the problem", () => {
  const cases: [string, Record<string, unknown>, string][] = [
    ["missing outcome", { outcome: undefined }, "outcome is required"],
    ["blank outcome", { outcome: "  " }, "outcome is required"],
    ["missing title", { title: undefined }, "title is required"],
    ["no gate", { gates: [] }, "at least one acceptance gate"],
    ["negative ceiling", { costCeiling: -1 }, "cost ceiling must be a number"],
    ["non-number ceiling", { costCeiling: "lots" }, "cost ceiling must be a number"],
    ["missing ceiling", { costCeiling: undefined }, "cost ceiling is required"],
    ["bad currency", { currency: "usd" }, "currency must be three capital letters"],
    ["bad dependsOn id", { dependsOn: ["nope"] }, "dependsOn must be order ids"],
    ["unknown dependsOn id", { dependsOn: ["ord_999999"] }, "not on the ledger: ord_999999"],
    ["line break in title", { title: "a\nb" }, "title must not contain control characters"],
    ["very long outcome", { outcome: "x".repeat(1001) }, "outcome is too long"],
  ];
  for (const [name, patch, message] of cases) {
    it(name, () => {
      const { root, id, orders } = workspace();
      const before = hashTree(orders);
      const problems = problemsOf(() => createOrder({ root, factoryId: id, ...good, ...patch }));
      expect(problems.join("\n")).toContain(message);
      expect(problems.join("\n")).not.toMatch(/instancePath|\/acceptanceTest/);
      expect(hashTree(orders)).toBe(before);
    });
  }

  it("the command line exits 1 with the message, and 2 for an unknown flag, writing nothing", () => {
    const { dir, root } = workspace();
    const before = hashTree(root);
    const bad = loom(dir, "order", "new", "--title", "T", "--gate", "g", "--ceiling", "5", "--price", "8");
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("outcome is required");
    expect(bad.stderr).toContain("nothing was written");
    const flag = loom(dir, ...newArgs, "--bogus", "1");
    expect(flag.status).toBe(2);
    expect(hashTree(root)).toBe(before);
  });

  it("refuses to write into a broken ledger", () => {
    const { root, id, orders } = workspace();
    writeFileSync(join(orders, "ledger.yaml"), "kind: x-OrderLedger\nspecVersion: 0.1.0\nfactory: demo\norders: nope\n");
    expect(problemsOf(() => createOrder({ root, factoryId: id, ...good }))[0]).toContain("is not valid");
  });
});

describe("G5 and G6: list and show", () => {
  it("lists id, state and cost against ceiling; null cost reads 'no cost yet', under a header", () => {
    const { dir } = workspace();
    loom(dir, ...newArgs);
    const run = loom(dir, "order", "list");
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/^ord_000001 {2}draft +no cost yet \/ 5 {2}Add login$/m);
    expect(run.stdout).toMatch(/^ORDER +STATE +COST SO FAR \/ CEILING/m);
    const json = JSON.parse(loom(dir, "order", "list", "--json").stdout);
    expect(json.orders[0]).toMatchObject({ id: "ord_000001", costUnits: null, ceiling: 5, over: false });
  });

  it("marks an order over its ceiling and flags an estimate", () => {
    const { dir, orders } = workspace();
    loom(dir, ...newArgs);
    const path = join(orders, "ledger.yaml");
    writeFileSync(path, readFileSync(path, "utf8").replace("costUnits: null", "costUnits: 6.5"));
    expect(loom(dir, "order", "list").stdout).toContain("6.5 (estimate) / 5  OVER CEILING");
  });

  it("show prints the outcome and every acceptance check; an unknown id exits 1 and lists known ids", () => {
    const { dir } = workspace();
    loom(dir, ...newArgs);
    const run = loom(dir, "order", "show", "ord_000001");
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Users can sign in");
    expect(run.stdout).toContain("1. tests pass");
    const miss = loom(dir, "order", "show", "ord_000042");
    expect(miss.status).toBe(1);
    expect(miss.stderr).toContain("no order ord_000042; known ids: ord_000001");
  });

  it("works on the real loom-core workspace layout through --root", () => {
    const run = loom(repoRoot, "order", "list", "--root", join(fixture("loom-core-annotated")));
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain("ord_000001");
  });

  it("parity: rows equal the TypeScript reader on every fixture and on a created workspace", () => {
    const made = workspace();
    createOrder({ root: made.root, factoryId: made.id, ...good });
    createOrder({ root: made.root, factoryId: made.id, ...good, title: "Second", dependsOn: ["ord_000001"] });
    const sets: [string, string][] = [
      [fixture("loom-core-annotated"), "loom-core"],
      [fixture("factory-b"), "factory-b"],
      [fixture("wip-breach"), "wip-demo"],
      [made.root, made.id],
    ];
    for (const [root, factoryId] of sets) {
      const mine = listOrders({ root, factoryId }).orders.map((r) => ({ id: r.id, title: r.title, state: r.state, costUnits: r.costUnits, ceiling: r.ceiling }));
      const theirs = readSnapshot(root, factoryId).orders.filter((o) => o.inLedger).map((o) => ({ id: o.id, title: o.title, state: o.state, costUnits: o.actuals?.costUnits ?? null, ceiling: o.ceiling }));
      expect(mine).toEqual(theirs);
    }
  });
});

describe("file system errors", () => {
  it("a read-only orders folder gives a plain message, exit 1 and no stack trace", () => {
    const { dir, orders } = workspace();
    chmodSync(orders, 0o555);
    try {
      if (process.getuid?.() === 0) return; // root ignores permissions
      const run = loom(dir, ...newArgs);
      expect(run.status).toBe(1);
      expect(run.stderr).toMatch(/file system refused the operation \(EACCES/);
      expect(run.stderr).not.toMatch(/\n\s+at /);
    } finally {
      chmodSync(orders, 0o755);
    }
  });
});

describe("G8: README", () => {
  it("documents each command with an example", () => {
    const text = readFileSync(join(runtimeDir, "README.md"), "utf8");
    for (const c of ["loom init", "loom order new", "loom order list", "loom order show"]) expect(text).toContain(c);
  });
});
