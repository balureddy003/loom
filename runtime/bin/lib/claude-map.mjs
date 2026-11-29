// Pure helpers for the Claude Code adapter: map a Claude Code tool call to a harness action, build phase prompts, parse results.
// No I/O here so it can be tested without running Claude Code.

/** Claude Code PreToolUse input -> { action, target } for the harness, or null when the tool has no harness action (then it is denied, never allowed). */
export function toHarnessAction(toolName, input = {}) {
  const t = String(toolName);
  if (["Read", "Grep", "Glob", "NotebookRead", "LS"].includes(t)) return { action: "fs.read", target: String(input.file_path ?? input.path ?? input.pattern ?? ".") };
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

const PHASE_BRIEF = {
  plan: "Plan this order. Read what you need. Write NO files. Reply with: acceptance checks, files you expect to change, a cost estimate in units against the ceiling, and risks. Under 30 lines.",
  act: "Implement this order in the current working tree. Keep to the order's scope. Do not commit or push. Reply with a short summary of what you changed and what you did not do.",
  critique: "You are an independent inspector. Read only; change nothing. Judge the current working tree against the acceptance checks. List numbered findings. End with exactly one last line: VERDICT: ACCEPT or VERDICT: REJECT.",
  improve: "Fix only the numbered findings from the last critique. Do not widen scope. Reply with what you fixed.",
};

export function buildPrompt({ phase, actor, iteration, order, packs }) {
  const checks = (order?.acceptanceGates ?? []).map((g, i) => `${i + 1}. ${g}`).join("\n") || "(none recorded)";
  return [
    `Loom order ${order?.id}: ${order?.title}`,
    `Outcome: ${order?.outcome ?? "unknown"}`,
    `Acceptance checks:\n${checks}`,
    `Cost ceiling: ${order?.costCeiling ? `${order.costCeiling.amount} units` : "unknown"}; spent so far: ${order?.costUnits ?? "not recorded"} units (estimate).`,
    `Context Packs read: ${(packs?.read ?? []).join(", ") || "none"}${packs?.missing?.length ? `; missing: ${packs.missing.join(", ")}` : ""}.`,
    `Phase: ${phase} (role ${actor ?? "agent"}), iteration ${iteration}.`,
    PHASE_BRIEF[phase] ?? `Do the "${phase}" step for this order.`,
  ].join("\n\n");
}

export const READ_TOOLS = ["Read", "Grep", "Glob"];
export const WRITE_TOOLS = [...READ_TOOLS, "Edit", "Write"];
export const toolsFor = (phase) => (phase === "act" || phase === "improve" ? WRITE_TOOLS : READ_TOOLS);

/** Claude Code `--output-format json` result -> the engine's executor contract. No explicit VERDICT line means reject. */
export function parseClaudeResult(json, { phase, unitUsd = 1 }) {
  const text = String(json?.result ?? "");
  const usd = Number(json?.total_cost_usd ?? 0);
  const out = { summary: text.replace(/\s+/g, " ").trim().slice(0, 400) || "(no text)", costUnits: Math.ceil((usd / unitUsd) * 100 - 1e-9) / 100 }; // whole cents, rounded UP: the ledger takes 2 decimals and an estimate should not undercount
  if (phase === "critique") out.verdict = /VERDICT:\s*ACCEPT\s*$/i.test(text.trim()) ? "accept" : "reject";
  if (json?.is_error) throw new Error(`Claude Code reported an error: ${out.summary}`);
  return out;
}
