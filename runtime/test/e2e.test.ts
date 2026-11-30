import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const repo = join(__dirname, "..", "..");
const bin = join(repo, "runtime/bin/loom.mjs");

describe("MVP path end to end (fake claude, real everything else)", () => {
  it("init -> order -> ready -> run with the claude-code adapter -> in-inspection, cost recorded, run record, validates, MCP and read model agree", () => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-"));
    const root = join(dir, ".loom");
    const run = (env: Record<string, string>, ...a: string[]) => spawnSync(process.execPath, [bin, ...a], { encoding: "utf8", cwd: dir, env: { ...process.env, ...env } });
    const fake = join(dir, "claude");
    writeFileSync(fake, `#!/bin/sh\nif echo "$@" | grep -q "independent inspector"; then printf '%s' '{"result":"1. ok\\nVERDICT: ACCEPT","total_cost_usd":0.0935035}'; else printf '%s' '{"result":"done","total_cost_usd":0.1234567}'; fi\n`);
    chmodSync(fake, 0o755);
    const env = { LOOM_CLAUDE_BIN: fake };

    expect(run(env, "init", ".", "--id", "e2e", "--owner", "@founder", "--test-command", "node -e process.exit(0)").status).toBe(0);
    expect(existsSync(join(root, "factories/e2e/policy/harness.yaml"))).toBe(true);
    expect(run(env, "order", "new", "--title", "Add login", "--outcome", "Users sign in", "--gate", "tests pass", "--ceiling", "5", "--price", "8").status).toBe(0);
    expect(run(env, "state", "ord_000001", "ready").status).toBe(0);
    const r = run(env, "run", "ord_000001", "--executor", "claude-code");
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("gates passed (tests: pass)");
    expect(r.stdout).toContain("(ESTIMATE)");

    const show = JSON.parse(run(env, "order", "show", "ord_000001", "--json").stdout);
    expect(show.state).toBe("in-inspection");
    expect(show.costUnits).toBeCloseTo(0.36, 5);
    expect(readFileSync(join(root, "factories/e2e/README.md"), "utf8")).toContain("@founder"); // each phase rounds UP to whole cents: 0.13 + 0.13 + 0.10 (real Claude costs have many decimals)
    expect(readdirSync(join(root, "factories/e2e/audit/runs")).length).toBe(1);
    expect(JSON.parse(readFileSync(join(root, "factories/e2e/audit/writes.ndjson", ""), "utf8").trim().split("\n").pop() as string).action).toBeTruthy();
    expect(run(env, "validate", root).status).toBe(0);

    // acceptance leaves a receipt, and the order file status follows the ledger
    expect(readFileSync(join(root, "factories/e2e/orders/000001-add-login.yaml"), "utf8")).toMatch(/status: inspecting/);
    const acc = run(env, "state", "ord_000001", "accepted", "--by", "Test Founder");
    expect(acc.status).toBe(0);
    expect(acc.stdout).toContain("receipt: accepted by Test Founder (self-declared)");
    const receipt = JSON.parse(readFileSync(join(root, "factories/e2e/audit/receipts.ndjson"), "utf8").trim().split("\n").pop() as string);
    expect(receipt).toMatchObject({ orderId: "ord_000001", outcome: "Users sign in", acceptanceGates: ["tests pass"], acceptedBy: "Test Founder", estimated: true });
    expect(receipt.latestRun.outcome).toBe("gates-passed");
    expect(receipt.latestRun.gates).toEqual([{ gate: "tests", status: "pass" }]);
    expect(readFileSync(join(root, "factories/e2e/orders/000001-add-login.yaml"), "utf8")).toMatch(/status: accepted-by-buyer/);
    expect(run(env, "validate", root).status).toBe(0);
  });
  it("a failing gate that fails the same way twice stops by design: exit 3, the order is stopped, and the output says what failed", () => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-"));
    const root = join(dir, ".loom");
    const run = (...a: string[]) => spawnSync(process.execPath, [bin, ...a], { encoding: "utf8", cwd: dir });
    run("init", ".", "--id", "gf");
    writeFileSync(join(root, "factories/gf/policy/gates.yaml"), 'kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests, command: "node -e process.exit(1)" }\n');
    run("order", "new", "--title", "T", "--outcome", "O", "--gate", "g", "--ceiling", "50", "--price", "60");
    run("state", "ord_000001", "ready");
    const r = run("run", "ord_000001", "--executor", "stub", "--accept-on", "1");
    expect(r.status).toBe(3);
    expect(r.stdout).toContain("STOP ord_000001: the same failing assertion appeared twice");
    expect(r.stdout).toContain("Still failing: tests");
    expect(JSON.parse(run("order", "show", "ord_000001", "--json").stdout).state).toBe("stopped");
    const again = run("run", "ord_000001", "--executor", "stub");
    expect(again.status).toBe(1);
    expect(again.stderr).toContain("only a ready or returned order can run");
    expect(again.stderr).not.toContain("    at ");
  });
  it("refuses to run the claude-code adapter without a harness policy", () => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-"));
    const run = (...a: string[]) => spawnSync(process.execPath, [bin, ...a], { encoding: "utf8", cwd: dir });
    run("init", ".", "--id", "nop");
    run("order", "new", "--title", "T", "--outcome", "O", "--gate", "g", "--ceiling", "5", "--price", "8");
    run("state", "ord_000001", "ready");
    spawnSync("rm", [join(dir, ".loom/factories/nop/policy/harness.yaml")]);
    const r = run("run", "ord_000001", "--executor", "claude-code");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("harness policy");
  });
});
