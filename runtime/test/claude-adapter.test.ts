import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildPrompt, classifyBlocked, parseClaudeResult, toHarnessAction, toolsFor } from "../bin/lib/claude-map.mjs";

const repo = join(__dirname, "..", "..");
const policy = join(repo, "factories/loom-core/policy/harness.yaml");
const hook = (input: unknown, env: Record<string, string> = {}) => {
  const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-hook.mjs")], { input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: policy, ...env } });
  return JSON.parse(r.stdout).hookSpecificOutput.permissionDecision as string;
};

describe("tool call to harness action", () => {
  it("maps tools", () => {
    expect(toHarnessAction("Read", { file_path: "a.ts" })).toEqual({ action: "fs.read", target: "a.ts" });
    expect(toHarnessAction("Edit", { file_path: "docs/a.md" })).toEqual({ action: "fs.write", target: "docs/a.md" });
    expect(toHarnessAction("Bash", { command: "git push origin main" })).toMatchObject({ action: "git.push" });
    expect(toHarnessAction("Bash", { command: "ls" })).toEqual({ action: "shell.exec", target: "ls" });
    expect(toHarnessAction("WebFetch", { url: "https://x" })).toMatchObject({ action: "net.request" });
    expect(toHarnessAction("Mystery", {})).toBeNull();
  });
});

describe("PreToolUse hook (real process, real Cedar policy)", () => {
  it("logs every non-allow decision to LOOM_HOOK_LOG so the engine can report it", () => {
    const dir = mkdtempSync(join(tmpdir(), "hooklog-"));
    const log = join(dir, "b.ndjson");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "spec/x.json" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("ask");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "docs/ok.md" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("allow");
    expect(hook({ tool_name: "Read", tool_input: { file_path: ".env" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("deny");
    const lines = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.map((l) => [l.decision, l.target])).toEqual([["ask", "spec/x.json"], ["deny", ".env"]]);
  });
  it("allows docs writes, asks for spec, denies secrets, shell rm and unknown tools", () => {
    expect(hook({ tool_name: "Write", tool_input: { file_path: "docs/a.md" }, cwd: repo })).toBe("allow");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "spec/schemas/x.json" }, cwd: repo })).toBe("ask");
    expect(hook({ tool_name: "Read", tool_input: { file_path: ".env" }, cwd: repo })).toBe("deny");
    expect(hook({ tool_name: "Bash", tool_input: { command: "rm -rf /" }, cwd: repo })).toBe("deny");
    expect(hook({ tool_name: "Mystery", tool_input: {}, cwd: repo })).toBe("deny");
  });
  it("fails closed: no policy, bad policy path or bad input is a deny", () => {
    expect(hook({ tool_name: "Read", tool_input: { file_path: "a" } }, { LOOM_HARNESS_POLICY: "" })).toBe("deny");
    expect(hook({ tool_name: "Read", tool_input: { file_path: "a" } }, { LOOM_HARNESS_POLICY: "/nope.yaml" })).toBe("deny");
  });
});

describe("prompt and result parsing", () => {
  it("hands the last critique and failed gate evidence to improve (every phase is a fresh session)", () => {
    const history = [
      { phase: "plan", summary: "p", detail: "THE-PLAN" },
      { phase: "act", summary: "a", detail: "BUILT-IT" },
      { phase: "critique", summary: "c", detail: "1. FINDING-ONE missing package.json\nVERDICT: REJECT", verdict: "reject" },
      { phase: "gates", summary: "failed: tests", detail: 'Gate "tests" FAILED:\nno package.json', verdict: "reject" },
    ];
    const p = buildPrompt({ phase: "improve", iteration: 1, order: { id: "ord_1", title: "T" }, packs: { read: [], missing: [] }, history });
    expect(p).toContain("FINDING-ONE missing package.json");
    expect(p).toContain("no package.json");
    expect(p).toContain("THE-PLAN");
    expect(buildPrompt({ phase: "plan", iteration: 1, order: { id: "o" }, history })).not.toContain("FINDING-ONE");
  });
  it("an ask on a tool the phase does not offer is a denial; an ask on an offered tool needs a human", () => {
    const entries = [
      { tool: "Bash", action: "shell.exec", target: "ls", decision: "ask", reason: "Shell commands need a human" },
      { tool: "Write", action: "fs.write", target: "package.json", decision: "ask", reason: "New dependencies need a human" },
    ];
    expect(classifyBlocked(entries, "plan").map((e) => e.decision)).toEqual(["deny", "deny"]); // plan offers read tools only
    expect(classifyBlocked(entries, "act").map((e) => e.decision)).toEqual(["deny", "ask"]);
  });
  it("passes the hook's blocked list through", () => {
    const r = parseClaudeResult({ result: "x" }, { phase: "act", blocked: [{ action: "fs.write", target: "package.json", decision: "ask", reason: "New dependencies need a human" }] });
    expect((r.blocked?.[0] as { decision: string }).decision).toBe("ask");
  });
  it("critique is rejected unless the last line is an explicit ACCEPT", () => {
    expect(parseClaudeResult({ result: "1. fine\nVERDICT: ACCEPT", total_cost_usd: 0.5 }, { phase: "critique" }).verdict).toBe("accept");
    expect(parseClaudeResult({ result: "looks good", total_cost_usd: 0.5 }, { phase: "critique" }).verdict).toBe("reject");
    expect(parseClaudeResult({ result: "VERDICT: ACCEPT but wait\nVERDICT: REJECT" }, { phase: "critique" }).verdict).toBe("reject");
  });
  it("converts dollars to units and refuses an error result", () => {
    expect(parseClaudeResult({ result: "x", total_cost_usd: 0.9 }, { phase: "act", unitUsd: 3 }).costUnits).toBe(0.3);
    expect(parseClaudeResult({ result: "x", total_cost_usd: 0.1234567 }, { phase: "act" }).costUnits).toBe(0.13); // rounds up to cents, as the ledger takes 2 decimals
    expect(() => parseClaudeResult({ result: "boom", is_error: true }, { phase: "act" })).toThrow(/error/);
  });
  it("plan and critique get read-only tools; act gets edit and write but no shell", () => {
    expect(toolsFor("plan")).toEqual(["Read", "Grep", "Glob"]);
    expect(toolsFor("act")).toContain("Edit");
    expect(toolsFor("act")).not.toContain("Bash");
    expect(buildPrompt({ phase: "plan", iteration: 1, order: { id: "ord_1", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] } })).toContain("Write NO files");
  });
});

describe("adapter program with a fake claude", () => {
  it("runs, passes a tool allowlist and the hook, and prints the engine contract", () => {
    const dir = mkdtempSync(join(tmpdir(), "fakeclaude-"));
    const fake = join(dir, "claude");
    writeFileSync(fake, `#!/bin/sh\necho "$@" > "${dir}/args.txt"\nprintf '%s' '{"result":"plan done","total_cost_usd":0.25,"is_error":false}'\n`);
    chmodSync(fake, 0o755);
    const req = { phase: { name: "plan", actor: "planner" }, iteration: 1, order: { id: "ord_000001", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] } };
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: JSON.stringify(req), encoding: "utf8", env: { ...process.env, LOOM_CLAUDE_BIN: fake, LOOM_HARNESS_POLICY: policy } });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual({ summary: "plan done", detail: "plan done", costUnits: 0.25 });
    const args = readFileSync(join(dir, "args.txt"), "utf8");
    expect(args).toContain("--allowedTools Read Grep Glob");
    expect(args).toContain("PreToolUse");
    expect(args).toContain("--max-budget-usd 2");
  });
  it("refuses to run without a harness policy", () => {
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: "{}", encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: "" } });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("LOOM_HARNESS_POLICY is required");
  });
});
