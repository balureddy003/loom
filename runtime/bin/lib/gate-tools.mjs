// Shared by the engine gate runner and `loom gates prove`: run a gate command, and when the gate names an external tool, require it to be
// installed at the pinned version. A missing or wrong-version tool FAILS. It is never a pass and never "manual". No shell is used.
import { execa } from "execa";

const VERSION = /(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)/;

/** A command may be an argv array or a space-separated string; anything else is no command. */
export function argvOf(command) {
  if (Array.isArray(command)) return command.every((part) => typeof part === "string" && part !== "") ? command : null;
  if (typeof command === "string") { const parts = command.split(/\s+/).filter(Boolean); return parts.length ? parts : null; }
  return null;
}

/** Validate the optional `tool` block of a gate: { name, version, licence, versionCommand }. Returns a list of problems. */
export function toolProblems(gate) {
  if (gate.tool === undefined) return [];
  const t = gate.tool;
  const problems = [];
  if (!t || typeof t !== "object" || Array.isArray(t)) return [`${gate.id}: tool must be an object`];
  for (const key of ["name", "version", "licence"]) if (typeof t[key] !== "string" || t[key].trim() === "") problems.push(`${gate.id}: tool.${key} is required`);
  if (typeof t.version === "string" && !VERSION.test(t.version)) problems.push(`${gate.id}: tool.version must look like 1.2.3`);
  if (!argvOf(t.versionCommand) || !Array.isArray(t.versionCommand)) problems.push(`${gate.id}: tool.versionCommand must be an argv array`);
  return problems;
}

function missing(result) { return result.code === "ENOENT" || (result.failed && result.exitCode === undefined && /ENOENT/.test(String(result.message ?? ""))); }

/** Run the version command and compare with the pin. Returns { ok, tool, evidence }. */
export async function checkTool(gate, { cwd, env = {} } = {}) {
  const t = gate.tool;
  if (!t) return { ok: true, tool: undefined, evidence: "" };
  const pinned = String(t.version).replace(/^v/, "");
  const [bin, ...args] = t.versionCommand;
  const r = await execa(bin, args, { cwd, reject: false, timeout: 60_000, shell: false, env: { ...process.env, ...env } });
  if (missing(r)) return { ok: false, tool: { name: t.name, pinned, actual: null }, evidence: `scanner not installed: ${t.name} (${bin}); pinned ${pinned}` };
  const actual = VERSION.exec(`${r.stdout ?? ""}\n${r.stderr ?? ""}`)?.[1] ?? null;
  if (r.exitCode !== 0 || !actual) return { ok: false, tool: { name: t.name, pinned, actual }, evidence: `cannot read the version of ${t.name}: ${(r.stderr || r.stdout || "").trim().slice(0, 160)}` };
  if (actual !== pinned) return { ok: false, tool: { name: t.name, pinned, actual }, evidence: `${t.name} is ${actual} but ${pinned} is pinned; install the pinned version` };
  return { ok: true, tool: { name: t.name, pinned, actual }, evidence: "" };
}

/** Run a gate's command. Result: { ok, evidence, tool? }. The tool, when pinned, is checked first. */
export async function runGateCommand(gate, { cwd, env = {}, timeout = 600_000 } = {}) {
  const argv = argvOf(gate.command);
  if (!argv) return { ok: false, evidence: `gate ${gate.id} has no command` };
  const checked = await checkTool(gate, { cwd, env });
  if (!checked.ok) return { ok: false, evidence: checked.evidence, tool: checked.tool };
  const [bin, ...args] = argv;
  const r = await execa(bin, args, { cwd, reject: false, timeout, shell: false, env: { ...process.env, ...env } });
  if (missing(r)) return { ok: false, evidence: `command not found: ${bin}`, tool: checked.tool };
  const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.trim();
  return { ok: r.exitCode === 0, evidence: `exit ${r.exitCode ?? r.code ?? "none"}: ${out.slice(-1500)}`, tool: checked.tool };
}
