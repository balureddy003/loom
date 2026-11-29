// Runs ANY agent that is a command line (Claude Code `claude -p`, Aider, OpenHands CLI, a script) via execa (MIT).
// Contract: the phase request is sent as JSON on stdin; the command prints one JSON object on stdout:
//   { "summary": "...", "costUnits": 0.4, "verdict": "accept" | "reject" (critique only), "actions": [{ "action": "fs.write", "target": "docs/a.md" }] (optional, checked by the harness plugin), "blocked": [{ "action", "target", "decision": "deny"|"ask", "reason" }] (optional, tool calls the agent was refused; an "ask" stops the run), "detail": "full text for the next phase" (optional), "failed": true (optional: the phase failed but still cost money; the cost is recorded, then the run stops as a failure) }
//   The request also carries `history`: the earlier steps of this run ({ iteration, phase, summary, detail, verdict, gates }) so a later phase can see what a critique or gate said.
// No shell is used: the command is a file plus an argument list. A non-zero exit or invalid JSON fails the phase.
import { execa } from "execa";

export function commandExecutor({ file, args = [], cwd, timeoutMs = 600_000, env }) {
  const fn = async ({ phase, iteration, order, packs, history }) => {
    const { stdout } = await execa(file, args, { input: JSON.stringify({ phase: phase.name, actor: phase.actor, iteration, order, packs, history }), cwd, timeout: timeoutMs, env, extendEnv: true, shell: false });
    let r;
    try { r = JSON.parse(stdout); } catch { throw new Error(`agent printed something that is not JSON (first 200 chars): ${stdout.slice(0, 200)}`); }
    if (typeof r?.summary !== "string") throw new Error("agent JSON needs a string \"summary\"");
    return { summary: r.summary, costUnits: Number(r.costUnits ?? 0), costSource: "token-estimate", verdict: r.verdict, actions: Array.isArray(r.actions) ? r.actions : undefined, blocked: Array.isArray(r.blocked) ? r.blocked : undefined, detail: typeof r.detail === "string" ? r.detail : undefined, failed: r.failed === true ? true : undefined };
  };
  fn.label = `command:${file}`;
  return fn;
}
