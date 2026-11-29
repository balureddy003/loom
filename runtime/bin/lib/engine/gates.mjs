// Gate runner: a gate that has a `command` (argv array) in policy/gates.yaml is run with execa; every other gate is "manual"
// (a human or the inspector checks it). Nothing here invents a pass: no command means manual, never pass.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execa } from "execa";
import { parse as parseYaml } from "yaml";

export function commandGateRunner({ root, factoryId, cwd }) {
  const file = join(resolve(root), "factories", factoryId, "policy", "gates.yaml");
  const gates = existsSync(file) ? (parseYaml(readFileSync(file, "utf8"))?.gates ?? []) : [];
  const argv = (c) => (Array.isArray(c) ? c.map(String) : typeof c === "string" ? c.split(/\s+/).filter(Boolean) : null); // a string is split on spaces; no shell is used
  const run = async ({ gate }) => {
    const g = gates.find((x) => x.id === gate);
    const cmd = argv(g?.command);
    if (!cmd?.length) return { status: "manual", evidence: "no command configured for this gate; check it by hand" };
    const [bin, ...args] = cmd;
    const r = await execa(bin, args, { cwd, reject: false, timeout: 600_000, shell: false });
    const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.trim();
    return { status: r.exitCode === 0 ? "pass" : "fail", evidence: `exit ${r.exitCode ?? r.code ?? "none"}: ${out.slice(-1500)}` };
  };
  run.defaultGates = gates.filter((g) => argv(g.command)?.length).map((g) => g.id); // used when the loop names no gates
  return run;
}
