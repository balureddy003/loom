// Tests for the 007a write library (bin/lib/write.mjs), written before the code (order ord_000007).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, lstatSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { createOrder, initWorkspace, WorkspaceError } from "../bin/lib/workspace.mjs";
import { renderTemplateFile, TemplateError } from "../bin/lib/template.mjs";
import { createOrderAudited, createPack, recordCost, setOrderState, TRANSITIONS } from "../bin/lib/write.mjs";
import { readSnapshot } from "../src/reader/index.js";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repoRoot = resolve(runtimeDir, "..");
const loom = (...args: string[]) => spawnSync(process.execPath, [join(runtimeDir, "bin", "loom.mjs"), ...args], { encoding: "utf8" });
const scratch = mkdtempSync(join(tmpdir(), "loom-write-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;

export function hashAll(dir: string): string {
  const h = createHash("sha256");
  const walk = (d: string) => {
    for (const e of readdirSync(d).sort()) {
      if (e === ".git") continue;
      const p = join(d, e);
      const st = lstatSync(p);
      if (st.isDirectory()) walk(p);
      else h.update(relative(dir, p)).update(st.isSymbolicLink() ? "link" : readFileSync(p));
    }
  };
  walk(dir);
  return h.digest("hex");
}
function ws(id = "demo") {
  const dir = join(scratch, `w${n++}`);
  mkdirSync(dir);
  const r = initWorkspace({ dir, id });
  return { dir, root: r.root, id, fdir: join(r.root, "factories", id) };
}
const good = { title: "Add login", outcome: "Users can sign in", gates: ["tests pass"], costCeiling: 5, price: 8 };
const mk = (w: ReturnType<typeof ws>, over: Record<string, unknown> = {}) => createOrder({ root: w.root, factoryId: w.id, ...good, ...over }).id;
const problems = (fn: () => unknown): WorkspaceError => {
  try {
    fn();
  } catch (e) {
    if (e instanceof WorkspaceError) return e;
    throw e;
  }
  throw new Error("expected WorkspaceError");
};
const ledgerOf = (w: ReturnType<typeof ws>) => parseYaml(readFileSync(join(w.fdir, "orders", "ledger.yaml"), "utf8"));
const auditLines = (w: ReturnType<typeof ws>) => {
  const p = join(w.fdir, "audit", "writes.ndjson");
  return existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
};
const move = (w: ReturnType<typeof ws>, id: string | undefined, to: string, override?: { reason: string }) => setOrderState({ root: w.root, factoryId: w.id, id, to, override });

describe("renderTemplateFile (exported substitution helper)", () => {
  it("renders one file of a template with checked parameters and refuses unsafe values", () => {
    const dir = join(repoRoot, "factories", "templates", "context-pack");
    const text = renderTemplateFile({ templateDir: dir, file: "pack.md", params: { id: "my-pack", title: "My pack", owner: "@me", sourceType: "file", sourceRef: "docs/a.md", sensitivity: "internal", createdAt: "2026-11-29T00:00:00Z" } });
    expect(text).toContain("id: my-pack");
    expect(() => renderTemplateFile({ templateDir: dir, file: "pack.md", params: { title: 'x"\ninjected: 1' } })).toThrow(TemplateError);
    expect(() => renderTemplateFile({ templateDir: dir, file: "../template.yaml", params: {} })).toThrow(TemplateError);
    expect(() => renderTemplateFile({ templateDir: dir, file: "nope.md", params: {} })).toThrow(TemplateError);
  });
});

describe("createPack", () => {
  const input = { id: "billing-notes", title: "Billing notes", owner: "@owner", source: { type: "file", ref: "docs/billing.md", sensitivity: "internal" } };
  it("writes context/<id>.md that loom validate accepts, quality 0.0, and one audit line", () => {
    const w = ws();
    const r = createPack({ root: w.root, factoryId: w.id, ...input });
    expect(r.paths.map((p: { change: string }) => p.change)).toContain("created");
    const text = readFileSync(join(w.fdir, "context", "billing-notes.md"), "utf8");
    const fm = parseYaml(text.split("---")[1] ?? "");
    expect(fm).toMatchObject({ kind: "ContextPack", id: "billing-notes", quality: { score: 0 } });
    const v = loom("validate", w.root);
    expect(v.status, v.stdout).toBe(0);
    const lines = auditLines(w);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ action: "create-pack", via: "local-api" });
  });
  it("never overwrites and writes nothing on invalid input", () => {
    const w = ws();
    createPack({ root: w.root, factoryId: w.id, ...input });
    const before = hashAll(w.dir);
    expect(problems(() => createPack({ root: w.root, factoryId: w.id, ...input })).code).toBe("exists");
    for (const bad of [{ id: "../x" }, { id: "A" }, { id: "a/b" }, { id: "x\u0000y" }, { title: "" }, { title: 'q"uote' }, { title: "a\nb" }, { owner: "" }, { source: { type: "bogus", ref: "x" } }, { source: { type: "file", ref: "" } }, { source: undefined }]) {
      expect(problems(() => createPack({ root: w.root, factoryId: w.id, ...input, id: "other-pack", ...bad })).problems.length, JSON.stringify(bad)).toBeGreaterThan(0);
    }
    expect(hashAll(w.dir)).toBe(before);
  });
  it("hostile text cannot inject frontmatter keys", () => {
    const w = ws();
    expect(() => createPack({ root: w.root, factoryId: w.id, ...input, title: "ok\nkind: Evil" })).toThrow(WorkspaceError);
    createPack({ root: w.root, factoryId: w.id, ...input, title: "<script>alert(1)</script> ${x} #c: d" });
    expect(loom("validate", w.root).status).toBe(0);
  });
  it("refuses a symlinked context folder and a symlinked audit folder", () => {
    const w = ws();
    const outside = join(scratch, `out${n++}`);
    mkdirSync(outside);
    rmSync(join(w.fdir, "context"), { recursive: true });
    symlinkSync(outside, join(w.fdir, "context"));
    expect(() => createPack({ root: w.root, factoryId: w.id, ...input })).toThrow(WorkspaceError);
    expect(readdirSync(outside)).toEqual([]);
    const w2 = ws();
    symlinkSync(outside, join(w2.fdir, "audit"));
    const id = mk(w2);
    expect(() => recordCost({ root: w2.root, factoryId: w2.id, id, units: 1, source: "manual-estimate" })).toThrow(WorkspaceError);
    expect(readdirSync(outside)).toEqual([]);
  });
  it("refuses a pre-planted symlink at the pack file name", () => {
    const w = ws();
    const outside = join(scratch, `t${n++}.md`);
    writeFileSync(outside, "keep");
    symlinkSync(outside, join(w.fdir, "context", "billing-notes.md"));
    expect(() => createPack({ root: w.root, factoryId: w.id, ...input })).toThrow(WorkspaceError);
    expect(readFileSync(outside, "utf8")).toBe("keep");
  });
});

describe("recordCost", () => {
  it("adds units, labels an estimate, writes the source and one audit line", () => {
    const w = ws();
    const id = mk(w);
    const r = recordCost({ root: w.root, factoryId: w.id, id, units: 2.5, source: "token-estimate", note: "first run" });
    expect(r).toMatchObject({ costUnits: 2.5, estimated: true, ceiling: 5, over: false });
    recordCost({ root: w.root, factoryId: w.id, id, units: 1.25, source: "token-estimate" });
    const e = ledgerOf(w).orders[0];
    expect(e.actuals).toMatchObject({ costUnits: 3.75, estimated: true, source: "token-estimate" });
    expect(auditLines(w).map((l) => l.action)).toEqual(["record-cost", "record-cost"]);
    expect(auditLines(w)[0].after.costUnits).toBe(2.5);
  });
  it("only a provider invoice clears the estimate flag, and mixing keeps it", () => {
    const w = ws();
    const a = mk(w);
    const b = mk(w, { title: "Other" });
    recordCost({ root: w.root, factoryId: w.id, id: a, units: 4, source: "provider-invoice" });
    expect(ledgerOf(w).orders[0].actuals).toMatchObject({ costUnits: 4, estimated: false, source: "provider-invoice" });
    recordCost({ root: w.root, factoryId: w.id, id: a, units: 1, source: "manual-estimate" });
    expect(ledgerOf(w).orders[0].actuals).toMatchObject({ costUnits: 5, estimated: true, source: "mixed" });
    recordCost({ root: w.root, factoryId: w.id, id: b, units: 0.1, source: "manual-estimate" });
    recordCost({ root: w.root, factoryId: w.id, id: b, units: 0.2, source: "manual-estimate" });
    expect(ledgerOf(w).orders[1].actuals.costUnits).toBe(0.3);
  });
  it("invalid input writes nothing (tree hash unchanged)", () => {
    const w = ws();
    const id = mk(w);
    const before = hashAll(w.dir);
    for (const bad of [{ units: 0 }, { units: -1 }, { units: "abc" }, { units: 1001 }, { units: 1.005 }, { units: Number.NaN }, { units: Infinity }, { source: "measured" }, { source: undefined }, { id: "ord_999999" }, { id: "../x" }, { note: "a\nb" }, { note: "x".repeat(201) }]) {
      expect(problems(() => recordCost({ root: w.root, factoryId: w.id, id, units: 1, source: "manual-estimate", ...bad })).problems.length, JSON.stringify(bad)).toBeGreaterThan(0);
    }
    expect(hashAll(w.dir)).toBe(before);
  });
  it("the reader's cost API reflects the new actual", () => {
    const w = ws();
    const id = mk(w);
    recordCost({ root: w.root, factoryId: w.id, id, units: 6, source: "manual-estimate" });
    const snap = readSnapshot(w.root, w.id);
    const o = snap.orders.find((x) => x.id === id);
    expect(o?.actuals?.costUnits).toBe(6);
    expect(o?.actuals?.estimated).toBe(true);
  });
});

describe("setOrderState", () => {
  it("follows the transition table exactly (every pair)", () => {
    const states = ["draft", "ready", "in-progress", "in-inspection", "accepted", "returned", "stopped"];
    expect(Object.keys(TRANSITIONS).sort()).toEqual([...states].sort());
    for (const from of states) {
      for (const to of states) {
        const w = ws();
        const id = mk(w);
        // put the order in `from` by editing the ledger text (test setup only)
        const p = join(w.fdir, "orders", "ledger.yaml");
        writeFileSync(p, readFileSync(p, "utf8").replace("state: draft", `state: ${from}`));
        const before = hashAll(w.dir);
        if (TRANSITIONS[from]?.includes(to)) {
          expect(move(w, id, to).state, `${from}->${to}`).toBe(to);
        } else {
          const e = problems(() => move(w, id, to));
          expect(e.code, `${from}->${to}`).toBe("bad-transition");
          expect(e.problems.join(" ")).toMatch(/allowed/i);
          expect(hashAll(w.dir)).toBe(before);
        }
      }
    }
    expect(TRANSITIONS.accepted).toEqual([]);
    expect(TRANSITIONS.draft).toContain("ready");
  });
  it("draft to ready is a plain move with an audit line", () => {
    const w = ws();
    const id = mk(w);
    const r = move(w, id, "ready");
    expect(r).toMatchObject({ from: "draft", state: "ready" });
    expect(ledgerOf(w).orders[0].state).toBe("ready");
    expect(auditLines(w)[auditLines(w).length - 1]).toMatchObject({ action: "set-state", before: { state: "draft" }, after: { state: "ready" } });
  });
  it("unknown order, unknown state and bad ids write nothing", () => {
    const w = ws();
    const id = mk(w);
    const before = hashAll(w.dir);
    for (const bad of [{ id: "ord_999999" }, { id: "../x" }, { to: "done" }, { to: undefined }]) {
      expect(() => setOrderState({ root: w.root, factoryId: w.id, id, to: "ready", ...bad })).toThrow(WorkspaceError);
    }
    expect(hashAll(w.dir)).toBe(before);
  });
  const setOps = (w: ReturnType<typeof ws>, total: number, build: number) => {
    const p = join(w.fdir, "operations.yaml");
    writeFileSync(p, readFileSync(p, "utf8").replace(/totalInProgressOrders: \d+/, `totalInProgressOrders: ${total}`).replace(/build: \d+/, `build: ${build}`));
  };
  it("returns wip-limit at the total limit with counts and writes nothing; an override with a reason succeeds and is logged twice", () => {
    const w = ws();
    setOps(w, 1, 5);
    const [a, b] = [mk(w, { title: "T1" }), mk(w, { title: "T2" })] as [string, string];
    move(w, a, "ready");
    move(w, b, "ready");
    move(w, a, "in-progress");
    const before = hashAll(w.dir);
    const e = problems(() => move(w, b, "in-progress"));
    expect(e.code).toBe("wip-limit");
    expect(e.problems.join(" ")).toMatch(/1 .*limit.*1/i);
    expect(hashAll(w.dir)).toBe(before);
    expect(problems(() => move(w, b, "in-progress", { reason: "short" })).code).toBe("invalid");
    expect(problems(() => move(w, b, "in-progress", { reason: "x\ny long enough reason" })).code).toBe("invalid");
    expect(hashAll(w.dir)).toBe(before);
    const reason = "maintainer approved a second slot for the release";
    expect(move(w, b, "in-progress", { reason })).toMatchObject({ state: "in-progress", overridden: true });
    const last = auditLines(w).pop();
    expect(last.override.reason).toBe(reason);
    const entry = ledgerOf(w).orders.find((x: { id: string }) => x.id === b);
    expect(entry.state).toBe("in-progress");
    expect(JSON.stringify(entry.history)).toContain(reason);
  });
  it("returns wip-limit when a station is full even if the total is not", () => {
    const w = ws();
    setOps(w, 5, 1);
    const [a, b] = [mk(w, { title: "T1" }), mk(w, { title: "T2" })] as [string, string];
    move(w, a, "ready");
    move(w, b, "ready");
    move(w, a, "in-progress");
    expect(problems(() => move(w, b, "in-progress")).code).toBe("wip-limit");
  });
  it("stop-the-line: an order over its ceiling cannot enter in-progress without an override", () => {
    const w = ws();
    setOps(w, 5, 5);
    const a = mk(w);
    recordCost({ root: w.root, factoryId: w.id, id: a, units: 5.01, source: "manual-estimate" });
    move(w, a, "ready");
    const e = problems(() => move(w, a, "in-progress"));
    expect(e.code).toBe("stop-the-line");
    expect(move(w, a, "stopped").state).toBe("stopped"); // leaving the line is always allowed
    move(w, a, "ready");
    expect(move(w, a, "in-progress", { reason: "ceiling to be raised by the maintainer" }).overridden).toBe(true);
    expect(auditLines(w).pop().override.kind).toBe("stop-the-line");
  });
  it("an override sent when nothing is breached is reported as ignored and logged", () => {
    const w = ws();
    const a = mk(w);
    const r = move(w, a, "ready", { reason: "not actually needed here" });
    expect(r).toMatchObject({ overridden: false, overrideIgnored: true });
    expect(auditLines(w).pop().overrideIgnored.reason).toBe("not actually needed here");
    expect(JSON.stringify(ledgerOf(w).orders[0].history ?? [])).not.toContain("not actually needed");
  });
  it("warns, without blocking, when a dependency is not accepted", () => {
    const w = ws();
    setOps(w, 5, 5);
    const a = mk(w);
    const b = mk(w, { title: "Child", dependsOn: [a] });
    move(w, b, "ready");
    expect(move(w, b, "in-progress").warnings.join(" ")).toContain(a);
  });
});

describe("audit, concurrency, confinement and undo", () => {
  it("createOrderAudited creates a valid order, ledger entry and one audit line", () => {
    const w = ws();
    const r = createOrderAudited({ root: w.root, factoryId: w.id, ...good });
    expect(r.id).toBe("ord_000001");
    expect(loom("validate", w.root).status).toBe(0);
    expect(auditLines(w)).toHaveLength(1);
    expect(auditLines(w)[0]).toMatchObject({ action: "create-order", ids: { orderId: "ord_000001" } });
    expect(r.paths.length).toBe(3); // order file, ledger, audit
  });
  it("four processes recording cost at once keep the ledger valid and lose nothing", async () => {
    const w = ws();
    const id = mk(w);
    const code = `import { recordCost } from ${JSON.stringify(join(runtimeDir, "bin/lib/write.mjs"))};
      for (let i = 0; i < 5; i++) recordCost({ root: ${JSON.stringify(w.root)}, factoryId: ${JSON.stringify(w.id)}, id: ${JSON.stringify(id)}, units: 1, source: "manual-estimate" });`;
    const { spawn } = await import("node:child_process");
    const runs = [0, 1, 2, 3].map(() => new Promise<number>((res) => { const c = spawn(process.execPath, ["--input-type=module", "-e", code]); c.on("close", (x) => res(x ?? 1)); }));
    expect(await Promise.all(runs)).toEqual([0, 0, 0, 0]);
    expect(ledgerOf(w).orders[0].actuals.costUnits).toBe(20);
    expect(auditLines(w)).toHaveLength(20);
    expect(loom("validate", w.root).status).toBe(0);
  });
  it("every write changes only orders/, context/ and audit/ of the factory", () => {
    const w = ws();
    const before = new Map<string, string>();
    const snap = (m: Map<string, string>) => { const walk = (d: string) => { for (const e of readdirSync(d)) { const p = join(d, e); if (lstatSync(p).isDirectory()) walk(p); else m.set(relative(w.dir, p), createHash("sha1").update(readFileSync(p)).digest("hex")); } }; walk(w.dir); };
    snap(before);
    const id = createOrderAudited({ root: w.root, factoryId: w.id, ...good }).id;
    createPack({ root: w.root, factoryId: w.id, id: "p-one", title: "P", owner: "@o", source: { type: "file", ref: "a.md" } });
    recordCost({ root: w.root, factoryId: w.id, id, units: 1, source: "manual-estimate" });
    move(w, id, "ready");
    const after = new Map<string, string>();
    snap(after);
    const changed = [...after.keys()].filter((k) => before.get(k) !== after.get(k));
    expect(changed.length).toBeGreaterThan(0);
    for (const c of changed) expect(c, c).toMatch(/^\.loom\/factories\/demo\/(orders|context|audit)\//);
    for (const k of before.keys()) expect(after.has(k)).toBe(true);
  });
  it("undo: the listed paths restore the tree (git restore for modified, git clean for created)", () => {
    const w = ws();
    const git = (...a: string[]) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd: w.dir, encoding: "utf8" });
    expect(git("init", "-q").status).toBe(0);
    const id = mk(w);
    git("add", "-A");
    expect(git("commit", "-qm", "base").status).toBe(0);
    const base = hashAll(w.dir);
    const results = [
      recordCost({ root: w.root, factoryId: w.id, id, units: 2, source: "manual-estimate" }),
      createPack({ root: w.root, factoryId: w.id, id: "p-two", title: "P", owner: "@o", source: { type: "file", ref: "a.md" } }),
      move(w, id, "ready"),
    ];
    expect(hashAll(w.dir)).not.toBe(base);
    const paths = new Map<string, string>();
    for (const r of results) for (const p of r.paths) if (!paths.has(p.path)) paths.set(p.path, p.change);
    const modified = [...paths].filter(([, c]) => c === "modified").map(([p]) => p);
    const created = [...paths].filter(([, c]) => c === "created").map(([p]) => p);
    expect(modified.length).toBeGreaterThan(0);
    expect(created.length).toBeGreaterThan(0);
    // The first write that touches a path decides whether it was created: audit is created by the first write only.
    expect(git("restore", "--", ...modified).status).toBe(0);
    expect(git("clean", "-fq", "--", ...created).status).toBe(0);
    expect(hashAll(w.dir)).toBe(base);
  });
  it("the library source has no network, process spawning or dynamic code", () => {
    for (const f of ["write.mjs"]) {
      const t = readFileSync(join(runtimeDir, "bin", "lib", f), "utf8");
      expect(t).not.toMatch(/node:(child_process|http|https|net|dgram|dns|tls)|\bfetch\s*\(|\beval\s*\(|new Function/);
    }
  });
});
