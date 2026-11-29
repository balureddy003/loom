// Helpers for the Claude Code adapter: map a Claude Code tool call to a harness action, build phase prompts, parse results.
// No process or network I/O: only path resolution reads the filesystem to follow links, so this stays testable without Claude Code.
import { posix } from "node:path";
import { cleanTarget } from "./path-guard.mjs";

/** Claude Code PreToolUse input -> { action, target } for the harness, or null when the tool has no harness action (then it is denied, never allowed). */
function mapTool(toolName, input = {}) {
  const t = String(toolName);
  if (["Read", "NotebookRead", "LS"].includes(t)) return { action: "fs.read", target: String(input.file_path ?? input.path ?? ".") };
  // Grep and Glob read many files: the target is the folder they search (the whole repository when no path is given), and every file under it is checked.
  if (t === "Grep" || t === "Glob") {
    const pat = String(input.pattern ?? "");
    const base = t === "Glob" && (pat.startsWith("/") || pat.includes("..")) ? pat.split(/[*?[{]/)[0] || "/" : "";
    const dir = String(input.path ?? ".");
    return { action: "fs.read", target: base ? (base.startsWith("/") ? base : posix.join(dir, base)) : dir, tree: true }; // a wide or `..` Glob pattern is judged where it points, whatever `path` says
  }
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(t)) return { action: "fs.write", target: String(input.file_path ?? input.notebook_path ?? "") };
  if (t === "WebFetch" || t === "WebSearch") return { action: "net.request", target: String(input.url ?? input.query ?? "") };
  if (t === "Bash") {
    const cmd = String(input.command ?? "");
    if (/\bgit\s+push\b/.test(cmd)) return { action: "git.push", target: cmd.replace(/^.*\bgit\s+push\s*/, "").trim() || "(no arguments)" };
    return { action: "shell.exec", target: cmd };
  }
  if (t.startsWith("mcp__")) return { action: "tool.call", target: t };
  return null;
}

/** Map a tool call and, when a repo root is given, replace a filesystem target with the real path the call will touch. An outside path is left as written so the harness denies it. */
export function toHarnessAction(toolName, input = {}, repoRoot) {
  const mapped = mapTool(toolName, input);
  if (!mapped || !repoRoot || !mapped.target || (mapped.action !== "fs.read" && mapped.action !== "fs.write")) return mapped;
  const real = cleanTarget(mapped.action, mapped.target, repoRoot);
  return real === null ? mapped : { ...mapped, target: real };
}

const PHASE_BRIEF = {
  plan: "Plan this order. Read what you need. Write NO files. Reply with: acceptance checks, files you expect to change, a cost estimate in units against the ceiling, and risks. Under 30 lines.",
  act: "Implement this order in the current working tree. Keep to the order's scope. Do not commit or push. Reply with a short summary of what you changed and what you did not do.",
  critique: "You are an independent inspector. Read only; change nothing. You have no shell and cannot run tests: the engine has already run the automated checks, and their result is given above. Do not reject only because you cannot run a command yourself. Judge the current working tree against the acceptance checks by reading it. List numbered findings. End with exactly one last line: VERDICT: ACCEPT or VERDICT: REJECT.",
  improve: "Fix only the numbered findings from the last critique. Do not widen scope. Reply with what you fixed.",
};

export function buildPrompt({ phase, actor, iteration, order, packs, history = [] }) {
  const checks = (order?.acceptanceGates ?? []).map((g, i) => `${i + 1}. ${g}`).join("\n") || "(none recorded)";
  // Every phase is a fresh Claude Code session, so what happened earlier must be handed over in the prompt.
  const cap = (t, n) => (String(t ?? "").length > n ? `${String(t).slice(0, n)}\n[cut]` : String(t ?? ""));
  const lastOf = (name) => [...history].reverse().find((h) => h.phase === name);
  const prior = [lastOf("plan") && `Plan from earlier:\n${cap(lastOf("plan").detail ?? lastOf("plan").summary, 2000)}`, phase === "critique" ? lastOf("gates") && `Automated checks the engine ran after the latest build (they passed, or you would not be here):\n${cap(lastOf("gates").detail ?? lastOf("gates").summary, 1500)}` : null, phase === "improve" || phase === "critique" ? lastOf("act") && `Latest build summary:\n${cap(lastOf("act").detail ?? lastOf("act").summary, 1500)}` : null, phase === "improve" ? lastOf("critique") && `Findings from the last critique (fix these):\n${cap(lastOf("critique").detail ?? lastOf("critique").summary, 3000)}` : null, phase === "improve" || phase === "act" ? lastOf("gates")?.verdict === "reject" && lastOf("gates").detail && `Automated checks that FAILED (fix these):\n${cap(lastOf("gates").detail, 3000)}` : null, phase === "act" && iteration > 1 ? lastOf("critique") && `Last critique:\n${cap(lastOf("critique").detail ?? lastOf("critique").summary, 2000)}` : null].filter(Boolean);
  return [
    `Loom order ${order?.id}: ${order?.title}`,
    `Outcome: ${order?.outcome ?? "unknown"}`,
    `Acceptance checks:\n${checks}`,
    `Cost ceiling: ${order?.costCeiling ? `${order.costCeiling.amount} units` : "unknown"}; spent so far: ${order?.costUnits ?? "not recorded"} units (estimate).`,
    `Context Packs read: ${(packs?.read ?? []).join(", ") || "none"}${packs?.missing?.length ? `; missing: ${packs.missing.join(", ")}` : ""}.`,
    `Phase: ${phase} (role ${actor ?? "agent"}), iteration ${iteration}.`,
    ...prior,
    PHASE_BRIEF[phase] ?? `Do the "${phase}" step for this order.`,
  ].join("\n\n");
}

export const READ_TOOLS = ["Read", "Grep", "Glob"];
export const WRITE_TOOLS = [...READ_TOOLS, "Edit", "Write"];
export const toolsFor = (phase) => (phase === "act" || phase === "improve" ? WRITE_TOOLS : READ_TOOLS);

/** Claude Code `--output-format json` result -> the engine's executor contract. No explicit VERDICT line means reject. */
export function parseClaudeResult(json, { phase, unitUsd = 1, blocked = [] }) {
  const text = String(json?.result ?? "");
  const reported = Number(json?.total_cost_usd ?? 0);
  const usd = Number.isFinite(reported) && reported >= 0 ? reported : 0; // a cost Claude did not report cleanly is recorded as 0, and the summary says so (below)
  const out = { detail: text.trim().slice(0, 6000), blocked: blocked.length ? blocked : undefined, summary: text.replace(/\s+/g, " ").trim().slice(0, 400) || "(no text)", costUnits: Math.ceil((usd / unitUsd) * 100 - 1e-9) / 100 || 0 }; // whole cents, rounded UP: the ledger takes 2 decimals and an estimate should not undercount
  if (usd !== reported) out.summary = `(cost not reported by claude, recorded as 0) ${out.summary}`.slice(0, 400);
  if (phase === "critique") out.verdict = /VERDICT:\s*ACCEPT\s*$/i.test(text.trim()) ? "accept" : "reject";
  if (json?.is_error) { out.failed = true; out.summary = `Claude Code reported an error: ${out.summary}`.slice(0, 400); } // the cost above is still real: the engine records it, then stops
  return out;
}

/**
 * Hook log entries -> blocked list for the engine. A tool that is not in this phase's allowlist (for example a shell command in a read-only
 * plan phase) is something the agent can simply not do and carry on, so it is recorded as a denial and does not stop the run. An "ask" on a tool
 * the phase DOES allow (for example writing package.json in the act phase) means the work needs a human, and stops the run.
 */
export function classifyBlocked(entries, phase) {
  const allowed = toolsFor(phase);
  return entries.map((e) => (e.decision === "ask" && !allowed.includes(e.tool) ? { ...e, decision: "deny", reason: `${e.reason} [tool ${e.tool} is not available in the ${phase} phase]` } : e));
}
