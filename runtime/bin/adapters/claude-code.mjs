#!/usr/bin/env node
// Loom executor for Claude Code (the user's own `claude` CLI and login). Contract: phase request as JSON on stdin, one JSON object on stdout.
// Safety: runs `claude -p` with a per-phase tool list (read-only for plan and critique; read, edit and write for act and improve, no shell),
// every other tool explicitly disallowed, and a PreToolUse hook that asks the Loom harness (Cedar) about every tool call. The hook is told the
// phase (LOOM_PHASE) and denies writes in the read-only phases itself, so the phase does not rest on the allowlist alone (an allowlist only skips prompts).
// Each phase is capped to the money left under the order's ceiling. A failed phase still reports what it cost.
// Env: LOOM_CLAUDE_BIN (default "claude"), LOOM_HARNESS_POLICY (required), LOOM_UNIT_USD (default 1, as in operations.yaml), LOOM_MAX_USD_PER_PHASE (default 2, lowered to what is left under the order's ceiling), LOOM_HOOK_TIMEOUT_MS (default 5000, clamped to 9000).
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPrompt, classifyBlocked, parseClaudeResult, toolsFor } from "../lib/claude-map.mjs";
import { assertSandboxSupported, loadSandboxSettings } from "../lib/claude-sandbox.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const req = JSON.parse(readFileSync(0, "utf8"));
const policy = process.env.LOOM_HARNESS_POLICY;
if (!policy) { process.stderr.write("LOOM_HARNESS_POLICY is required: the Claude Code adapter will not run without a harness policy\n"); process.exit(2); }
const phase = req.phase?.name ?? req.phase;
const sandboxOn = process.env.LOOM_SANDBOX === "1";
const unitUsd = Number(process.env.LOOM_UNIT_USD ?? 1);
if (!(unitUsd > 0) || !Number.isFinite(unitUsd)) { process.stderr.write(`LOOM_UNIT_USD must be a positive number (got ${process.env.LOOM_UNIT_USD})\n`); process.exit(2); }
const perPhaseUsd = Number(process.env.LOOM_MAX_USD_PER_PHASE ?? 2);
if (!(perPhaseUsd > 0) || !Number.isFinite(perPhaseUsd)) { process.stderr.write(`LOOM_MAX_USD_PER_PHASE must be a positive number (got ${process.env.LOOM_MAX_USD_PER_PHASE})\n`); process.exit(2); }
const toUnits = (usd) => Math.ceil((usd / unitUsd) * 100 - 1e-9) / 100;
const emit = (o) => { process.stdout.write(`${JSON.stringify(o)}\n`); process.exit(0); };

// Never let one phase spend more than what is left under the ceiling (claude checks its budget between turns, so a phase can still overshoot a little).
const ceiling = Number(req.order?.costCeiling?.amount);
const spent = Number(req.order?.costUnits ?? 0) || 0;
let capUsd = perPhaseUsd;
if (Number.isFinite(ceiling) && ceiling > 0) {
  const left = (ceiling - spent) * unitUsd;
  if (left <= 0) emit({ summary: `cost ceiling already reached (${spent} of ${ceiling} units); nothing was run`, costUnits: 0, failed: true });
  capUsd = Math.min(perPhaseUsd, Math.max(0.01, Math.floor(left * 100) / 100));
}

const writes = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
const allowed = toolsFor(phase);
const disallowed = [...writes, "Bash", "WebFetch", "WebSearch"].filter((t) => !allowed.includes(t));
const logDir = mkdtempSync(join(tmpdir(), "loom-hook-"));
const hookLog = join(logDir, "blocked.ndjson");
const sourcePolicy = resolve(policy);
// Keep the hook's own watchdog inside Claude's registration timeout so the reason is logged before Claude kills it.
const configuredHookTimeoutMs = Number(process.env.LOOM_HOOK_TIMEOUT_MS);
const hookWatchdogMs = configuredHookTimeoutMs > 0 ? Math.min(configuredHookTimeoutMs, 9000) : 5000;

// Pin the policy bytes outside the workspace: the agent cannot edit the copy, and the hook never reads a path the agent can write.
const pinnedPolicy = join(logDir, "harness.yaml");
try {
  copyFileSync(sourcePolicy, pinnedPolicy);
} catch (e) {
  rmSync(logDir, { recursive: true, force: true });
  process.stderr.write(`could not pin the harness policy at ${sourcePolicy}: ${e?.message ?? e}\n`);
  process.exit(2);
}

// The explicit settings file is outside the workspace. --setting-sources user keeps project and local .claude/settings.json out of the run, so they
// cannot disable the hook; disableAllHooks: false is explicit for the user-level setting. timeout + onFailure cover a hook that hangs, crashes or
// cannot start, while exit 2 remains the hook's own fail-closed path. onFailure requires Claude Code 2.1.295+ (verified on 2.1.332). The hook
// watchdog (5 s) fires before Claude's 10 s registration timeout.
const hookTimeoutSeconds = 10;
const settings = {
  disableAllHooks: false,
  hooks: { PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: `${JSON.stringify(process.execPath)} ${JSON.stringify(resolve(here, "claude-hook.mjs"))}`, timeout: hookTimeoutSeconds, onFailure: "block" }] }] },
};
if (sandboxOn) {
  try {
    assertSandboxSupported();
    settings.sandbox = loadSandboxSettings(pinnedPolicy);
  } catch (e) {
    rmSync(logDir, { recursive: true, force: true });
    process.stderr.write(`sandbox profile cannot start: ${e?.message ?? e}\n`);
    process.exit(2);
  }
}
const settingsPath = join(logDir, "settings.json");
try {
  writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
} catch (e) {
  rmSync(logDir, { recursive: true, force: true });
  process.stderr.write(`could not write the pinned settings file: ${e?.message ?? e}\n`);
  process.exit(2);
}

const args = [
  "-p", buildPrompt({ ...req, phase }),
  "--output-format", "json",
  "--no-session-persistence",
  "--max-budget-usd", String(capUsd),
  "--allowedTools", ...allowed,
  "--disallowedTools", ...disallowed,
  "--setting-sources", "user",
  "--settings", settingsPath,
];
const r = spawnSync(process.env.LOOM_CLAUDE_BIN ?? "claude", args, { encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: pinnedPolicy, LOOM_HARNESS_POLICY_SOURCE: sourcePolicy, LOOM_HOOK_LOG: hookLog, LOOM_PHASE: String(phase), LOOM_HOOK_TIMEOUT_MS: String(hookWatchdogMs) }, maxBuffer: 20 * 1024 * 1024, timeout: Number(process.env.LOOM_CLAUDE_TIMEOUT_MS) || 15 * 60 * 1000 });
let blocked = [];
try { blocked = readFileSync(hookLog, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { /* nothing was blocked */ }
rmSync(logDir, { recursive: true, force: true });

// A failed phase can still have cost money, and the ledger must see it: report the failure as a result (failed: true) instead of exiting non-zero.
if (r.error) {
  if (r.error.code === "ETIMEDOUT") emit({ summary: `claude timed out; the real spend is unknown, so the per-phase cap (${capUsd} USD) is charged as an estimate`, costUnits: toUnits(capUsd), failed: true });
  process.stderr.write(`could not run claude: ${r.error.message}${sandboxOn ? " (the sandbox profile was requested; check that Claude Code can start its sandbox)" : ""}\n`);
  if (sandboxOn) emit({ summary: `sandbox profile was requested but Claude Code could not start: ${r.error.message}; refusing to fall back`.slice(0, 500), costUnits: 0, failed: true });
  process.exit(1);
}
let json;
try { json = JSON.parse(r.stdout); } catch { /* handled below */ }
if (!json) {
  const detail = (r.stderr || r.stdout).slice(-300);
  process.stderr.write(`claude exited ${r.status} and did not print JSON: ${detail}\n`);
  // The engine must see a clear failure, not only stderr: a sandbox request never falls through to an unsandboxed run.
  if (sandboxOn) emit({ summary: `sandbox profile was requested but Claude Code did not start a sandboxed session; refusing to fall back (${detail.replace(/\s+/g, " ").trim() || "no output"})`.slice(0, 500), costUnits: 0, failed: true });
  process.exit(1); // nothing to bill: claude never reported a cost
}
const result = parseClaudeResult(json, { phase, unitUsd, blocked: classifyBlocked(blocked, phase) });
if (r.status !== 0) { result.failed = true; result.summary = `claude exited ${r.status}: ${result.summary}`.slice(0, 400); }
emit(result);
