#!/usr/bin/env node
// Claude Code PreToolUse hook: asks the Loom harness (Cedar) before every tool call. Reads the hook JSON on stdin, prints a decision JSON.
// allow -> allow. deny -> deny. ask -> ask (headless runs have nobody to ask, so it does not proceed). Unknown tool or any error -> blocked.
// Fail closed: Claude Code treats every exit code except 2 as "carry on", so anything unexpected (a failed import, a crash, bad input) exits 2.
// Env: LOOM_HARNESS_POLICY (required), LOOM_PHASE (plan and critique are read-only: any write is denied), LOOM_HOOK_LOG.
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const die = (why) => { try { process.stderr.write(`Loom harness: blocked (${String(why).slice(0, 200)})\n`); } catch { /* exiting anyway */ } process.exit(2); };
process.on("uncaughtException", (e) => die(`uncaught ${e?.message ?? e}`));
process.on("unhandledRejection", (e) => die(`unhandled ${e?.message ?? e}`));

let seen = {};
const say = (permissionDecision, reason, short = reason) => {
  // Anything that is not an allow is written to LOOM_HOOK_LOG so the adapter can tell the engine what was blocked (a headless run has no one to show it to).
  if (permissionDecision !== "allow" && process.env.LOOM_HOOK_LOG) {
    try { appendFileSync(process.env.LOOM_HOOK_LOG, `${JSON.stringify({ tool: seen.tool, action: seen.action ?? null, target: String(seen.target ?? "").slice(0, 200), decision: permissionDecision, reason: short.slice(0, 300) })}\n`); } catch { /* the block still stands */ }
  }
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason: `Loom harness: ${reason}` } })}\n`);
  process.exit(0);
};

/** The factory's own rules, ledger and audit trail, as repo-relative paths, so the agent can never edit what judges it. */
function protectedPaths(policyFile, repoRoot) {
  const policyDir = dirname(resolve(policyFile));
  const factoryDir = dirname(policyDir);
  return [policyDir, resolve(factoryDir, "orders"), resolve(factoryDir, "audit")].map((p) => relative(resolve(repoRoot), p)).filter((p) => p && !p.startsWith(".."));
}

try {
  const { check, loadHarness } = await import("../lib/harness.mjs");
  const { toHarnessAction } = await import("../lib/claude-map.mjs");
  const input = JSON.parse(readFileSync(0, "utf8"));
  const file = process.env.LOOM_HARNESS_POLICY;
  if (!file) say("deny", "LOOM_HARNESS_POLICY is not set");
  const mapped = toHarnessAction(input.tool_name, input.tool_input);
  seen = { tool: input.tool_name, action: mapped?.action, target: mapped?.target ?? JSON.stringify(input.tool_input ?? {}).slice(0, 120) };
  if (!mapped) say("deny", `no harness action for tool ${String(input.tool_name).slice(0, 40)}`);
  const phase = process.env.LOOM_PHASE;
  if (mapped.action === "fs.write" && (phase === "plan" || phase === "critique")) say("deny", `the ${phase} phase is read-only`, `the ${phase} phase is read-only`);
  const repoRoot = input.cwd ?? process.cwd();
  const d = check(loadHarness(file), { action: mapped.action, target: mapped.target, tree: mapped.tree, repoRoot, protect: protectedPaths(file, repoRoot) });
  say(d.decision, `${mapped.action} ${mapped.target.slice(0, 120)}: ${d.reason}`, d.reason);
} catch (e) {
  die(`harness check failed: ${e?.message ?? e}`);
}
