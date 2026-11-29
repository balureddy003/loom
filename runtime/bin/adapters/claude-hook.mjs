#!/usr/bin/env node
// Claude Code PreToolUse hook: asks the Loom harness (Cedar) before every tool call. Reads the hook JSON on stdin, prints a decision JSON.
// allow -> allow. deny -> deny. ask -> ask (headless runs have nobody to ask, so it does not proceed). Unknown tool or any error -> blocked.
// Fail closed: Claude Code treats every exit code except 2 as "carry on", so anything unexpected (a failed import, a crash, bad input) exits 2; the adapter also registers onFailure: block and a timeout for a hook that cannot start or is killed.
// Env: LOOM_HARNESS_POLICY (required; the pinned copy), LOOM_HARNESS_POLICY_SOURCE (the original factory path, for protected paths), LOOM_PHASE (writes only in act and improve; anything else is read-only), LOOM_HOOK_LOG, LOOM_HOOK_TIMEOUT_MS (default 5000; the hook logs and exits 2 when it runs longer).
import { appendFileSync } from "node:fs";

let seen = {};
// Anything that is not an allow is written to LOOM_HOOK_LOG so the adapter can tell the engine what was blocked (a headless run has no one to show it to).
const logBlock = (permissionDecision, reason) => {
  if (permissionDecision === "allow" || !process.env.LOOM_HOOK_LOG) return;
  try { appendFileSync(process.env.LOOM_HOOK_LOG, `${JSON.stringify({ tool: seen.tool ?? null, action: seen.action ?? null, target: String(seen.target ?? "").slice(0, 200), decision: permissionDecision, reason: String(reason).slice(0, 300) })}\n`); } catch { /* the block still stands */ }
};
const die = (why) => {
  const reason = String(why).slice(0, 200);
  logBlock("deny", reason);
  try { process.stderr.write(`Loom harness: blocked (${reason})\n`); } catch { /* exiting anyway */ }
  process.exit(2);
};
process.on("uncaughtException", (e) => die(`uncaught ${e?.message ?? e}`));
process.on("unhandledRejection", (e) => die(`unhandled ${e?.message ?? e}`));

// A hook waiting for stdin (or a slow import) would otherwise sit until Claude Code's 10 s timeout kills it, with no reason in LOOM_HOOK_LOG. This watchdog exits 2 first. A synchronous CPU stall cannot be interrupted by a timer; the registration timeout plus onFailure still block that case, but it may have no log reason.
const rawTimeout = Number(process.env.LOOM_HOOK_TIMEOUT_MS ?? 5000);
const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 5000;
const watchdog = setTimeout(() => die(`hook exceeded the ${timeoutMs}ms timeout`), timeoutMs);
const readStdin = async () => {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data;
};
const say = (permissionDecision, reason, short = reason) => {
  logBlock(permissionDecision, short);
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason: `Loom harness: ${reason}` } })}\n`);
  process.exit(0);
};

try {
  const { check, loadHarness, protectedPaths } = await import("../lib/harness.mjs");
  const { toHarnessAction } = await import("../lib/claude-map.mjs");
  const input = JSON.parse(await readStdin());
  clearTimeout(watchdog);
  const file = process.env.LOOM_HARNESS_POLICY;
  if (!file) say("deny", "LOOM_HARNESS_POLICY is not set");
  // The bytes come from the pinned copy, but the protected folders are derived from the original factory location. Without the source path a copy in
  // /tmp would make the factory's own orders, ledger, loops and policy look unprotected.
  const sourcePolicy = process.env.LOOM_HARNESS_POLICY_SOURCE || file;
  const repoRoot = input.cwd ?? process.cwd();
  const mapped = toHarnessAction(input.tool_name, input.tool_input, repoRoot);
  seen = { tool: input.tool_name, action: mapped?.action, target: mapped?.target ?? JSON.stringify(input.tool_input ?? {}).slice(0, 120) };
  if (!mapped) say("deny", `no harness action for tool ${String(input.tool_name).slice(0, 40)}`);
  // Writes are allowed only in the phases that build. An unset or unknown phase counts as read-only, so a missing variable can never open the door.
  const phase = process.env.LOOM_PHASE;
  if (mapped.action === "fs.write" && phase !== "act" && phase !== "improve") say("deny", `writes are only allowed in the act and improve phases (phase: ${String(phase || "unset").slice(0, 20)})`);
  const d = check(loadHarness(file), { action: mapped.action, target: mapped.target, tree: mapped.tree, repoRoot, protect: protectedPaths(sourcePolicy, repoRoot) });
  say(d.decision, `${mapped.action} ${mapped.target.slice(0, 120)}: ${d.reason}`, d.reason);
} catch (e) {
  die(`harness check failed: ${e?.message ?? e}`);
}
