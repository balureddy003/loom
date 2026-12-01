// Gate runner: a gate that has a `command` (argv array) in policy/gates.yaml is run with execa; every other gate is "manual"
// (a human or the inspector checks it). Nothing here invents a pass: no command means manual, never pass.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { argvOf, runGateCommand } from "../gate-tools.mjs";

export function commandGateRunner({ root, factoryId, cwd }) {
  const file = join(resolve(root), "factories", factoryId, "policy", "gates.yaml");
  const gates = existsSync(file) ? (parseYaml(readFileSync(file, "utf8"))?.gates ?? []) : [];
  const run = async ({ gate }) => {
    const g = gates.find((x) => x.id === gate);
    if (!argvOf(g?.command)?.length) return { status: "manual", evidence: "no command configured for this gate; check it by hand" };
    // A pinned tool that is missing or at another version is a fail, never a pass and never manual (see gate-tools.mjs).
    const r = await runGateCommand(g, { cwd });
    return { status: r.ok ? "pass" : "fail", evidence: r.evidence, ...(r.tool ? { tool: r.tool } : {}) };
  };
  run.defaultGates = gates.filter((g) => argvOf(g.command)?.length).map((g) => g.id); // used when the loop names no gates
  return run;
}
