#!/usr/bin/env node
// Loom executor for Claude Code (the user's own `claude` CLI and login). Contract: phase request as JSON on stdin, one JSON object on stdout.
// Safety: runs `claude -p` with a per-phase tool allowlist (read-only for plan and critique; read, edit and write for act and improve, no shell)
// and a PreToolUse hook that asks the Loom harness (Cedar) about every tool call. Anything the harness does not allow is blocked.
// Env: LOOM_CLAUDE_BIN (default "claude"), LOOM_HARNESS_POLICY (required), LOOM_UNIT_USD (default 1, as in operations.yaml), LOOM_MAX_USD_PER_PHASE (default 2).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPrompt, classifyBlocked, parseClaudeResult, toolsFor } from "../lib/claude-map.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const req = JSON.parse(readFileSync(0, "utf8"));
const policy = process.env.LOOM_HARNESS_POLICY;
if (!policy) { process.stderr.write("LOOM_HARNESS_POLICY is required: the Claude Code adapter will not run without a harness policy\n"); process.exit(2); }
const phase = req.phase?.name ?? req.phase;
const settings = { hooks: { PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: `${JSON.stringify(process.execPath)} ${JSON.stringify(resolve(here, "claude-hook.mjs"))}` }] }] } };
const args = ["-p", buildPrompt({ ...req, phase }), "--output-format", "json", "--no-session-persistence", "--max-budget-usd", process.env.LOOM_MAX_USD_PER_PHASE ?? "2", "--allowedTools", ...toolsFor(phase), "--settings", JSON.stringify(settings)];
const logDir = mkdtempSync(join(tmpdir(), "loom-hook-"));
const hookLog = join(logDir, "blocked.ndjson");
const r = spawnSync(process.env.LOOM_CLAUDE_BIN ?? "claude", args, { encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: resolve(policy), LOOM_HOOK_LOG: hookLog }, maxBuffer: 20 * 1024 * 1024, timeout: 15 * 60 * 1000 });
let blocked = [];
try { blocked = readFileSync(hookLog, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { /* nothing was blocked */ }
rmSync(logDir, { recursive: true, force: true });
if (r.error) { process.stderr.write(`could not run claude: ${r.error.message}\n`); process.exit(1); }
if (r.status !== 0) { process.stderr.write(`claude exited ${r.status}: ${(r.stderr || r.stdout).slice(-400)}\n`); process.exit(1); }
let json;
try { json = JSON.parse(r.stdout); } catch { process.stderr.write(`claude did not print JSON: ${r.stdout.slice(0, 200)}\n`); process.exit(1); }
try { process.stdout.write(`${JSON.stringify(parseClaudeResult(json, { phase, unitUsd: Number(process.env.LOOM_UNIT_USD ?? 1), blocked: classifyBlocked(blocked, phase) }))}\n`); } catch (e) { process.stderr.write(`${e.message}\n`); process.exit(1); }
