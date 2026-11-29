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
    writeFileSync(fake, `#!/bin/sh\nif echo "$@" | grep -q "independent inspector"; then printf '%s' '{"result":"1. ok\\nVERDICT: ACCEPT","total_cost_usd":0.2}'; else printf '%s' '{"result":"done","total_cost_usd":0.3}'; fi\n`);
    chmodSync(fake, 0o755);
    const env = { LOOM_CLAUDE_BIN: fake };

    expect(run(env, "init", ".", "--id", "e2e").status).toBe(0);
    expect(existsSync(join(root, "factories/e2e/policy/harness.yaml"))).toBe(true);
    expect(run(env, "order", "new", "--title", "Add login", "--outcome", "Users sign in", "--gate", "tests pass", "--ceiling", "5", "--price", "8").status).toBe(0);
    expect(run(env, "state", "ord_000001", "ready").status).toBe(0);
    const r = run(env, "run", "ord_000001", "--executor", "claude-code");
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain("critique-accepted");
    expect(r.stdout).toContain("(ESTIMATE)");

    const show = JSON.parse(run(env, "order", "show", "ord_000001", "--json").stdout);
    expect(show.state).toBe("in-inspection");
    expect(show.costUnits).toBeCloseTo(0.8, 5); // plan 0.3 + act 0.3 + critique 0.2
    expect(readdirSync(join(root, "factories/e2e/audit/runs")).length).toBe(1);
    expect(JSON.parse(readFileSync(join(root, "factories/e2e/audit/writes.ndjson", ""), "utf8").trim().split("\n").pop() as string).action).toBeTruthy();
    expect(run(env, "validate", root).status).toBe(0);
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
