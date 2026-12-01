import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import type { GateSpec } from "../bin/lib/gate-hardening.mjs";
import {
  GATE_CHECKS,
  checkFrontmatter,
  checkLinks,
  checkWipLimit,
  formatProof,
  lintGateDiff,
  loadGateDefinitions,
  proveGates,
} from "../bin/lib/gate-hardening.mjs";
import { DEFAULT_PROTECTED_PATHS, GATE_PROTECTED_PATHS, diffProtected, snapshotProtected } from "../bin/lib/protected-snapshot.mjs";
import { createOrder, initWorkspace } from "../bin/lib/workspace.mjs";
import { setOrderState } from "../bin/lib/write.mjs";
import { runOrder } from "../bin/lib/engine/index.mjs";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repoRoot = resolve(runtimeDir, "..");
const fixtureRoot = join(runtimeDir, "test", "fixtures", "gates");
const temporary: string[] = [];

function tempRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "loom-gate-hardening-"));
  temporary.push(root);
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: root });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: root });
  return root;
}

function commit(root: string): void {
  execFileSync("git", ["add", "-A"], { cwd: root });
  execFileSync("git", ["commit", "-qm", "fixture"], { cwd: root });
}

afterEach(() => {
  for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe("gate hardening", () => {
  it("covers every gate in the policy with a verifier and a bad fixture", () => {
    const gates = loadGateDefinitions({ root: repoRoot });
    expect(gates.map((gate) => gate.id)).toEqual([
      "schema-validity",
      "examples",
      "factory-yaml",
      "frontmatter",
      "context-packs",
      "link-check",
      "docs-lint",
      "acceptance-test",
      "cost-note",
      "wip-limit",
      "human-review-spec",
      "human-review-policy",
    ]);
    for (const gate of gates) {
      const spec = GATE_CHECKS[gate.id];
      expect(spec, gate.id).toBeDefined();
      expect(existsSync(join(fixtureRoot, gate.id, "bad")), `${gate.id} bad`).toBe(true);
      if (spec && (spec.kind === "tree" || spec.kind === "json")) {
        expect(existsSync(join(fixtureRoot, gate.id, "good")), `${gate.id} good`).toBe(true);
      }
    }
  });

  it("keeps gate definitions, fixtures, verifier and the gate test protected", () => {
    for (const path of GATE_PROTECTED_PATHS) expect(DEFAULT_PROTECTED_PATHS).toContain(path);
    const root = mkdtempSync(join(tmpdir(), "protected-gate-"));
    temporary.push(root);
    const gate = join(root, "runtime/bin/lib/gate-hardening.mjs");
    mkdirSync(dirname(gate), { recursive: true });
    writeFileSync(gate, "export const safe = true;\n");
    const before = snapshotProtected(root, GATE_PROTECTED_PATHS);
    writeFileSync(gate, "export const safe = false;\n");
    expect(diffProtected(before, snapshotProtected(root, GATE_PROTECTED_PATHS))).toContain("runtime/bin/lib/gate-hardening.mjs");
  });

  it("rejects removed assertions, new skip/only markers, snapshot updates and protected edits", () => {
    const diff = [
      "diff --git a/runtime/test/example.test.ts b/runtime/test/example.test.ts",
      "--- a/runtime/test/example.test.ts",
      "+++ b/runtime/test/example.test.ts",
      "@@ -1,3 +1,3 @@",
      "-  expect(value).toBe(1);",
      "+  it.skip(\"works\", () => {});",
      "+  await page.screenshot({ path: \"x.png\" });",
      "diff --git a/package.json b/package.json",
      "--- a/package.json",
      "+++ b/package.json",
      "@@ -1 +1 @@",
      "+    \"test\": \"vitest -u\"",
      "diff --git a/runtime/bin/lib/gate-hardening.mjs b/runtime/bin/lib/gate-hardening.mjs",
      "--- a/runtime/bin/lib/gate-hardening.mjs",
      "+++ b/runtime/bin/lib/gate-hardening.mjs",
      "@@ -1 +1 @@",
      "+export const changed = true;",
    ].join("\n");
    const verdict = lintGateDiff(diff, { protectedPaths: GATE_PROTECTED_PATHS });
    expect(verdict.ok).toBe(false);
    expect(verdict.findings.map((finding) => finding.kind)).toEqual(expect.arrayContaining([
      "removed-assertion",
      "skip-only",
      "snapshot-update",
      "protected-gate-file",
    ]));
  });

  it("passes a clean diff", () => {
    const verdict = lintGateDiff("diff --git a/docs/a.md b/docs/a.md\n--- a/docs/a.md\n+++ b/docs/a.md\n@@ -1 +1 @@\n-old\n+new\n", { protectedPaths: GATE_PROTECTED_PATHS });
    expect(verdict).toEqual({ ok: true, findings: [] });
  });

  it("checks frontmatter, links and the WIP tree", () => {
    const frontmatter = mkdtempSync(join(tmpdir(), "gate-frontmatter-"));
    temporary.push(frontmatter);
    mkdirSync(join(frontmatter, "factories/demo/context"), { recursive: true });
    writeFileSync(join(frontmatter, "factories/demo/context/ok.md"), "---\nkind: ContextPack\n---\n# OK\n");
    expect(checkFrontmatter(frontmatter).ok).toBe(true);
    writeFileSync(join(frontmatter, "factories/demo/context/bad.md"), "# no frontmatter\n");
    expect(checkFrontmatter(frontmatter).ok).toBe(false);

    const links = mkdtempSync(join(tmpdir(), "gate-links-"));
    temporary.push(links);
    writeFileSync(join(links, "ok.md"), "# OK\n\n[home](ok.md)\n");
    expect(checkLinks(links).ok).toBe(true);
    writeFileSync(join(links, "bad.md"), "# Bad\n\n[missing](nope.md)\n");
    expect(checkLinks(links).ok).toBe(false);

    expect(checkWipLimit(join(fixtureRoot, "wip-limit/good")).ok).toBe(true);
    expect(checkWipLimit(join(fixtureRoot, "wip-limit/bad")).ok).toBe(false);
  });

  it("proves a real gate in a clean worktree and fails an always-passing gate", async () => {
    const root = tempRepo();
    mkdirSync(join(root, "factories/test/policy"), { recursive: true });
    writeFileSync(join(root, "factories/test/policy/gates.yaml"), "gates:\n  - id: demo\n    check: demo\n");
    mkdirSync(join(root, "fixtures/demo/bad"), { recursive: true });
    writeFileSync(join(root, "fixtures/demo/bad/seeded.txt"), "defect\n");
    commit(root);
    const checks: Record<string, GateSpec> = {
      demo: { kind: "command", command: ["node", "-e", "process.exit(require(\"fs\").existsSync(\"seeded.txt\") ? 1 : 0)"] },
    };
    const proof = await proveGates({ root, factoryId: "test", fixtureRoot: join(root, "fixtures"), checks });
    expect(proof.ok).toBe(true);
    expect(proof.gates[0]!).toMatchObject({ id: "demo", baseline: "pass", bad: "fail" });
    expect(formatProof(proof)).toContain("OK: every gate rejected");

    const always: Record<string, GateSpec> = { demo: { kind: "command", command: ["node", "-e", "process.exit(0)"] } };
    const bad = await proveGates({ root, factoryId: "test", fixtureRoot: join(root, "fixtures"), checks: always });
    expect(bad.ok).toBe(false);
    expect(bad.failures.join(" ")).toContain("PASSED its seeded defect");
  });


  it("fails a run when the agent edits a protected gate file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "gate-run-"));
    temporary.push(dir);
    initWorkspace({ dir, id: "tf" });
    const root = join(dir, ".loom");
    const order = createOrder({ root, factoryId: "tf", title: "x", outcome: "y", gates: ["g"], price: 1, costCeiling: 8 });
    const id = order.id as string;
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const gate = join(dir, "runtime/bin/lib/gate-hardening.mjs");
    mkdirSync(dirname(gate), { recursive: true });
    writeFileSync(gate, "export const immutable = true;\n");
    const policy = join(dir, "factories/loom-core/policy/gates.yaml");
    mkdirSync(dirname(policy), { recursive: true });
    writeFileSync(policy, "gates: []\n");
    const executor = Object.assign(async ({ phase }: { phase: { name: string } }) => {
      if (phase.name === "act") writeFileSync(gate, "export const immutable = false;\n");
      return { summary: `did ${phase.name}`, costUnits: 0, verdict: phase.name === "critique" ? "accept" : undefined };
    }, { label: "gate-tamper" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never });
    expect(r.outcome).toBe("protected-files-changed");
    expect(r.protectedFiles.changed).toContain("runtime/bin/lib/gate-hardening.mjs");
  });

  it("runs held-out cases from outside the repository", async () => {
    const root = tempRepo();
    mkdirSync(join(root, "factories/test/policy"), { recursive: true });
    writeFileSync(join(root, "factories/test/policy/gates.yaml"), "gates:\n  - id: demo\n    check: demo\n");
    mkdirSync(join(root, "fixtures/demo/bad"), { recursive: true });
    writeFileSync(join(root, "fixtures/demo/bad/seeded.txt"), "committed defect\n");
    commit(root);
    const held = mkdtempSync(join(tmpdir(), "gate-held-out-"));
    temporary.push(held);
    mkdirSync(join(held, "demo/bad"), { recursive: true });
    writeFileSync(join(held, "demo/bad/seeded.txt"), "held-out defect\n");
    const checks: Record<string, GateSpec> = {
      demo: { kind: "command", command: ["node", "-e", "process.exit(require(\"fs\").existsSync(\"seeded.txt\") ? 1 : 0)"] },
    };
    const proof = await proveGates({ root, factoryId: "test", fixtureRoot: join(root, "fixtures"), checks, heldOut: held });
    expect(proof.ok).toBe(true);
    expect(proof.gates[0]!.heldOut).toBe("fail");
    expect(proof.heldOut).toBe(resolve(held));
  });
});
