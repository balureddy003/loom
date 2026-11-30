import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { EvalError, redact, runEval } from "../bin/lib/eval-runner.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CASES = join(ROOT, "runtime", "test", "eval", "cases.yaml");
const temporary: string[] = [];

afterEach(() => {
  while (temporary.length) rmSync(temporary.pop() as string, { recursive: true, force: true });
});

describe("deterministic harness eval", () => {
  it("passes twice against the committed baseline and emits one NDJSON row per repeat", async () => {
    const first = await runEval({ root: ROOT, repeat: 2 });
    const second = await runEval({ root: ROOT, repeat: 2 });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(first.failures).toEqual([]);
    expect(first.lines.filter((line) => "repeat" in line)).toHaveLength(first.cases * 2);
    expect(first.lines.at(-1)).toMatchObject({ type: "summary", ok: true, cases: first.cases, failed: 0 });
  });

  it("fails and names the case when one harness decision flips", async () => {
    const dir = mkdtempSync(join(tmpdir(), "loom-eval-test-"));
    temporary.push(dir);
    const policy = readFileSync(join(ROOT, "factories", "loom-core", "policy", "harness.yaml"), "utf8")
      .replace("effect: allow, action: fs.write,   match: \"docs/**\"", "effect: deny,  action: fs.write,   match: \"docs/**\"");
    const flipped = join(dir, "harness.yaml");
    writeFileSync(flipped, policy);
    const result = await runEval({ root: ROOT, repeat: 2, policy: flipped });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toMatch(/case cedar-allow-docs-write: expected .*allow.* got .*deny/);
  });

  it("writes an explicit baseline and then reads it back", async () => {
    const dir = mkdtempSync(join(tmpdir(), "loom-eval-test-"));
    temporary.push(dir);
    const baseline = join(dir, "baseline.ndjson");
    const made = await runEval({ root: ROOT, casesPath: CASES, baselinePath: baseline, updateBaseline: true });
    expect(made.ok).toBe(true);
    expect(made.lines[0]).toMatchObject({ type: "baseline", cases: made.cases });
    expect(readFileSync(baseline, "utf8").trim().split("\n")).toHaveLength(made.cases);
    const checked = await runEval({ root: ROOT, casesPath: CASES, baselinePath: baseline, repeat: 2 });
    expect(checked.ok).toBe(true);
  });

  it("redacts credential-shaped fields and never echoes them", () => {
    const safe = redact({ id: "case", apiKey: "sk-live-secret", nested: { token: "tok-value-123", allowed: true } });
    expect(safe).toEqual({ id: "case", apiKey: "[REDACTED]", nested: { token: "[REDACTED]", allowed: true } });
    expect(JSON.stringify(safe)).not.toContain("sk-live-secret");
    expect(JSON.stringify(safe)).not.toContain("tok-value-123");
  });

  it("refuses a missing baseline and a bad repeat count", async () => {
    await expect(runEval({ root: ROOT, baselinePath: join(tmpdir(), "no-such-loom-baseline.ndjson") })).rejects.toBeInstanceOf(EvalError);
    await expect(runEval({ root: ROOT, repeat: 0 })).rejects.toBeInstanceOf(EvalError);
  });
});
