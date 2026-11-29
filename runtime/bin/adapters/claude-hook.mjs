#!/usr/bin/env node
// Claude Code PreToolUse hook: asks the Loom harness (Cedar) before every tool call. Reads the hook JSON on stdin, prints a decision JSON.
// allow -> allow. deny -> deny. ask -> ask (headless runs have nobody to ask, so it does not proceed). Unknown tool or any error -> deny.
import { readFileSync } from "node:fs";
import { check, loadHarness } from "../lib/harness.mjs";
import { toHarnessAction } from "../lib/claude-map.mjs";

const say = (permissionDecision, reason) => {
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason: `Loom harness: ${reason}` } })}\n`);
  process.exit(0);
};
try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const file = process.env.LOOM_HARNESS_POLICY;
  if (!file) say("deny", "LOOM_HARNESS_POLICY is not set");
  const mapped = toHarnessAction(input.tool_name, input.tool_input);
  if (!mapped) say("deny", `no harness action for tool ${String(input.tool_name).slice(0, 40)}`);
  const d = check(loadHarness(file), { ...mapped, repoRoot: input.cwd ?? process.cwd() });
  say(d.decision, `${mapped.action} ${mapped.target.slice(0, 120)}: ${d.reason}`);
} catch (e) {
  say("deny", `harness check failed (${String(e.message).slice(0, 120)})`);
}
