import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { ablateContext, checkContext, lintContext } from "../bin/lib/context.mjs";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repoRoot = resolve(runtimeDir, "..");
const bin = join(runtimeDir, "bin", "loom.mjs");
const scratch = mkdtempSync(join(tmpdir(), "loom-context-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const fresh = (name = `t${n++}`) => join(scratch, name);

function pack(overrides: Record<string, unknown> = {}) {
  const data = {
    kind: "ContextPack", specVersion: "0.1.0", id: "alpha", version: "0.1.0", title: "Alpha", owner: "@owner",
    reviewBy: "2027-02-28T00:00:00Z", expiresAt: "2027-08-31T00:00:00Z",
    provenance: { sourceOrder: "ord_000030", evidence: ["docs/rfcs/RFC-7-context-pack-hygiene.md"] },
    sources: [{ type: "file", ref: "README.md", sensitivity: "public" }],
    ...overrides,
  };
  return `---\n${stringify(data)}---\n# Alpha\n\nA stable line.\n`;
}

function index(entries: unknown[]) {
  return stringify({ kind: "ContextIndex", specVersion: "0.1.0", factory: "demo", packs: entries });
}

function factory({ packText = pack(), indexText = index([{ id: "alpha", path: "context/alpha.md", version: "0.1.0", summary: "Alpha." }]) } = {}) {
  const root = fresh();
  const dir = join(root, "factories", "demo");
  mkdirSync(join(dir, "context"), { recursive: true });
  mkdirSync(join(dir, "orders"), { recursive: true });
  writeFileSync(join(dir, "context", "alpha.md"), packText);
  writeFileSync(join(dir, "context", "index.yaml"), indexText);
  return { root, dir, context: join(dir, "context") };
}

describe("context check", () => {
  it("passes the migrated loom-core packs and reports all five", () => {
    const report = checkContext({ root: repoRoot, factory: "loom-core", requireIndex: true, now: new Date("2026-12-01T00:00:00Z") });
    expect(report.problems).toEqual([]);
    expect(report.packs.map((p: { id: string }) => p.id)).toEqual(["decisions-index", "definition-of-done", "engineering-conventions", "glossary", "product-context"]);
    expect(report.packs.every((p: { dueSource: string }) => p.dueSource === "reviewBy")).toBe(true);
  });

  it("fails a stale pack past reviewBy, and reports the due date", () => {
    const { root } = factory({ packText: pack({ reviewBy: "2026-01-01T00:00:00Z", expiresAt: "2027-01-01T00:00:00Z" }), indexText: index([{ id: "alpha", path: "context/alpha.md", version: "0.1.0", summary: "Alpha.", reviewBy: "2026-01-01T00:00:00Z" }]) });
    const report = checkContext({ root, factory: "demo", now: new Date("2026-12-01T00:00:00Z") });
    expect(report.ok).toBe(false);
    expect(report.problems.join(" ")).toContain("stale (reviewBy 2026-01-01T00:00:00.000Z)");
  });

  it("derives freshness from reviewedAt + maxAgeDays when reviewBy is absent", () => {
    const { root } = factory({ packText: pack({ reviewBy: undefined, expiresAt: undefined, freshness: { reviewedAt: "2020-01-01T00:00:00Z", maxAgeDays: 30 } }) });
    const report = checkContext({ root, factory: "demo", now: new Date("2026-12-01T00:00:00Z") });
    expect(report.problems.join(" ")).toContain("stale (derived 2020-01-31T00:00:00.000Z)");
  });

  it("fails when neither reviewBy nor a usable freshness block exists, and when expiresAt precedes reviewBy", () => {
    const unknown = factory({ packText: pack({ reviewBy: undefined, expiresAt: undefined }) });
    expect(checkContext({ root: unknown.root, factory: "demo" }).problems.join(" ")).toContain("no reviewBy and no usable freshness");
    const backwards = factory({ packText: pack({ expiresAt: "2026-01-01T00:00:00Z" }) });
    expect(checkContext({ root: backwards.root, factory: "demo" }).problems.join(" ")).toContain("expiresAt is earlier than reviewBy");
  });

  it("rejects duplicate ids, an index/version mismatch and a missing pack file", () => {
    const duplicate = factory({ indexText: index([
      { id: "alpha", path: "context/alpha.md", version: "0.1.0", summary: "Alpha." },
      { id: "alpha", path: "context/alpha.md", version: "0.1.0", summary: "Alpha again." },
    ]) });
    expect(checkContext({ root: duplicate.root, factory: "demo" }).problems).toContain("context index has duplicate pack ids");
    const mismatch = factory({ indexText: index([{ id: "alpha", path: "context/alpha.md", version: "0.2.0", summary: "Alpha." }]) });
    expect(checkContext({ root: mismatch.root, factory: "demo" }).problems.join(" ")).toContain("index version 0.2.0 does not match pack version 0.1.0");
    const missing = factory({ indexText: index([{ id: "beta", path: "context/beta.md", version: "0.1.0", summary: "Missing." }]) });
    expect(checkContext({ root: missing.root, factory: "demo" }).problems.join(" ")).toContain("not found");
  });

  it("rejects a bill of context that is missing from the index or has the wrong version", () => {
    const { root, dir } = factory();
    writeFileSync(join(dir, "orders", "000001-demo.yaml"), stringify({ kind: "OutcomeOrder", specVersion: "0.1.0", id: "ord_000001", billOfContext: [{ pack: "beta", version: "0.1.0" }] }));
    expect(checkContext({ root, factory: "demo" }).problems.join(" ")).toContain("bill of context names beta, which is not in the index");
    writeFileSync(join(dir, "orders", "000001-demo.yaml"), stringify({ kind: "OutcomeOrder", specVersion: "0.1.0", id: "ord_000001", billOfContext: [{ pack: "alpha", version: "0.2.0" }] }));
    expect(checkContext({ root, factory: "demo" }).problems.join(" ")).toContain("requests 0.2.0 but the index has 0.1.0");
  });

  it("rejects the same source with incompatible sensitivity", () => {
    const { root, dir } = factory();
    writeFileSync(join(dir, "context", "alpha.md"), pack({ sources: [{ type: "file", ref: "README.md", sensitivity: "public" }] }));
    writeFileSync(join(dir, "context", "beta.md"), pack({ id: "beta", sources: [{ type: "file", ref: "README.md", sensitivity: "internal" }] }));
    writeFileSync(join(dir, "context", "index.yaml"), index([
      { id: "alpha", path: "context/alpha.md", version: "0.1.0", summary: "Alpha." },
      { id: "beta", path: "context/beta.md", version: "0.1.0", summary: "Beta." },
    ]));
    expect(checkContext({ root, factory: "demo" }).problems.join(" ")).toContain("source README.md has incompatible sensitivity");
  });

  it("warns but passes when the index is absent, and fails with --require-index", () => {
    const { root, context } = factory();
    rmSync(join(context, "index.yaml"));
    const warned = checkContext({ root, factory: "demo" });
    expect(warned.ok).toBe(true);
    expect(warned.warnings.join(" ")).toContain("context index not found");
    expect(checkContext({ root, factory: "demo", requireIndex: true }).ok).toBe(false);
  });

  it("reports malformed frontmatter without throwing", () => {
    const { root } = factory({ packText: "no frontmatter\n" });
    expect(checkContext({ root, factory: "demo" }).problems.join(" ")).toContain("no YAML frontmatter");
  });
});

function git(root: string, ...args: string[]) {
  execFileSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=T", ...args], { cwd: root, stdio: "ignore" });
}

function repoWithPack(text = pack()) {
  const { root, dir } = factory({ packText: text });
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "docs", "rfcs"), "not a dir");
  git(root, "init", "-q");
  git(root, "add", ".");
  git(root, "commit", "-qm", "base");
  return { root, dir };
}

describe("context lint", () => {
  it("lints only a changed pack, and never writes it", () => {
    const { root, dir } = repoWithPack();
    const file = join(dir, "context", "alpha.md");
    writeFileSync(file, pack({ owner: "@new-owner" }));
    const before = createHash("sha256").update(readFileSync(file)).digest("hex");
    const report = lintContext({ root, factory: "demo", base: "HEAD" });
    expect(report.changed).toEqual(["factories/demo/context/alpha.md"]);
    expect(report.ok).toBe(true);
    expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(before);
  });

  it("uses a saved diff and ignores an unchanged pack", () => {
    const { root, dir } = repoWithPack();
    const diff = join(root, "changed.diff");
    writeFileSync(diff, "+++ b/factories/demo/context/alpha.md\n");
    expect(lintContext({ root, factory: "demo", diffFile: diff }).changed).toEqual(["factories/demo/context/alpha.md"]);
    expect(lintContext({ root, factory: "demo", base: "HEAD" }).changed).toEqual([]);
    expect(dir).toBeTruthy();
  });

  it("requires owner, reviewBy and provenance on a changed pack", () => {
    const { root, dir } = repoWithPack();
    writeFileSync(join(dir, "context", "alpha.md"), pack({ owner: undefined, reviewBy: undefined, provenance: undefined }));
    const text = lintContext({ root, factory: "demo", base: "HEAD" }).problems.join(" ");
    expect(text).toContain("owner is required");
    expect(text).toContain("reviewBy is required");
    expect(text).toContain("provenance is required");
  });

  it("enforces one H1, unique headings, the line cap and secret patterns", () => {
    const { root, dir } = repoWithPack();
    const body = ["# One", "# Two", "## Same", "## Same", "TOKEN=ghp_abcdefghijklmnopqrstuvwxyz012345", ...Array.from({ length: 405 }, (_, i) => `line ${i}`)].join("\n");
    writeFileSync(join(dir, "context", "alpha.md"), pack().split("# Alpha")[0] + body + "\n");
    const text = lintContext({ root, factory: "demo", base: "HEAD" }).problems.join(" ");
    expect(text).toContain("expected exactly one H1");
    expect(text).toContain("duplicate heading");
    expect(text).toContain("exceeds the 400-line cap");
    expect(text).toContain("looks like it contains a private key or token");
  });
});

describe("context ablation", () => {
  it("reports a required line as effect and a heading as inert, and writes no real pack", async () => {
    const file = join(repoRoot, "factories/loom-core/context/product-context.md");
    const before = createHash("sha256").update(readFileSync(file)).digest("hex");
    const report = await ablateContext({ root: repoRoot, factory: "loom-core", packIds: ["product-context"] });
    expect(report.measured).toBe(true);
    expect(report.cases).toBeGreaterThanOrEqual(3);
    const lines = report.packs[0]?.lines ?? [];
    expect(lines.find((line: { text: string }) => line.text.includes("Five primitives"))?.status).toBe("effect");
    expect(lines.find((line: { text: string }) => line.text === "# Product context: Loom")?.status).toBe("inert");
    expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(before);
  }, 120_000);

  it("returns UNMEASURED when the case file has no context cases", async () => {
    const cases = join(scratch, "no-context.yaml");
    writeFileSync(cases, "cases:\n  - id: cedar-only\n    kind: cedar\n    action: fs.read\n    target: README.md\n");
    const report = await ablateContext({ root: repoRoot, factory: "loom-core", casesPath: cases, baselinePath: join(scratch, "unused.ndjson") });
    expect(report).toMatchObject({ measured: false, status: "UNMEASURED" });
  });
});

describe("context CLI", () => {
  it("prints stable JSON for check and exits 0 on the migrated factory", () => {
    const run = spawnSync(process.execPath, [bin, "context", "check", "--root", repoRoot, "--factory", "loom-core", "--require-index", "--json"], { encoding: "utf8" });
    expect(run.status, run.stderr).toBe(0);
    const report = JSON.parse(run.stdout);
    expect(report.ok).toBe(true);
    expect(report.packs).toHaveLength(5);
    expect(report.checkedAt).toMatch(/^\d{4}-/);
  });

  it("prints a lint failure and exits 1", () => {
    const { root, dir } = repoWithPack();
    writeFileSync(join(dir, "context", "alpha.md"), pack({ owner: undefined }));
    const diff = join(root, "changed.diff");
    writeFileSync(diff, "+++ b/factories/demo/context/alpha.md\n");
    const run = spawnSync(process.execPath, [bin, "context", "lint", "--root", root, "--factory", "demo", "--diff-file", diff], { encoding: "utf8" });
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("owner is required");
  });
});