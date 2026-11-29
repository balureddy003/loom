// `loom state <id> <to>` and `loom run <id>` (SPIKE). Thin printers over write.mjs and engine/. Parsing is done by commander in loom.mjs.
import { commandExecutor, commandGateRunner, plugins, runOrder, stubExecutor } from "./engine/index.mjs";
import { check, HarnessError, loadHarness } from "./harness.mjs";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ADAPTER = resolve(dirname(fileURLToPath(import.meta.url)), "..", "adapters", "claude-code.mjs");
import { setOrderState } from "./write.mjs";
import { guard, resolveTarget, UsageError } from "./workspace-cli.mjs";

export function stateCmd(id, to, o, out = process.stdout, err = process.stderr) {
  return guard(() => {
    const r = setOrderState({ ...resolveTarget(o), id, to, override: o.overrideReason ? { reason: o.overrideReason } : undefined });
    out.write(`${r.id}: ${r.from} -> ${r.state}${r.overridden ? " (override recorded)" : ""}\n`);
    for (const w of r.warnings) out.write(`warning: ${w}\n`);
    return 0;
  }, out, err);
}

export async function runCmd(id, o, out = process.stdout, err = process.stderr) {
  let task;
  const code = guard(() => {
    const kind = o.executor ?? "stub";
    let executor;
    if (kind === "stub") executor = stubExecutor({ acceptOn: o.acceptOn ? Number(o.acceptOn) : 2 });
    else if (kind === "command") {
      const [file, ...cmdArgs] = (o.agentCmd ?? "").split(/\s+/).filter(Boolean);
      if (!file) throw new UsageError('--executor command needs --agent-cmd "<program> [args]" (JSON in on stdin, JSON out; see docs/engine-foundation.md)');
      executor = commandExecutor({ file, args: cmdArgs });
    } else if (kind === "claude-code") {
      executor = null; // built below once the factory is known
    } else throw new UsageError(`executor "${kind}" does not exist; use stub, command or claude-code`);
    const target = resolveTarget(o);
    if (kind === "claude-code") {
      const policy = typeof o.harness === "string" ? o.harness : join(target.root, "factories", target.factoryId, "policy", "harness.yaml");
      if (!existsSync(policy)) throw new UsageError(`claude-code needs a harness policy and found none at ${policy}; the adapter never runs without one`);
      executor = commandExecutor({ file: process.execPath, args: [ADAPTER], env: { LOOM_HARNESS_POLICY: resolve(policy) }, timeoutMs: 20 * 60 * 1000 });
      o.harness = o.harness || true;
    }
    let pluginList = plugins.DEFAULT_PLUGINS;
    if (o.harness) {
      const file = o.harness === true ? join(target.root, "factories", target.factoryId, "policy", "harness.yaml") : o.harness;
      if (!existsSync(file)) throw new UsageError(`no harness policy at ${file}`);
      pluginList = [...pluginList, plugins.harnessPlugin(loadHarness(file), process.cwd())];
    }
    task = runOrder({ ...target, id, executor, plugins: pluginList, gateRunner: commandGateRunner({ ...target, cwd: process.cwd() }) });
    return 0;
  }, out, err);
  if (code !== 0 || !task) return code;
  const f = await task;
  out.write(`${f.orderId}: ${f.outcome}, ${f.steps.length} steps, ${f.totalCostUnits} units (ESTIMATE)\n`);
  for (const g of f.gates) out.write(`  gate ${g.gate}: ${g.status}\n`);
  for (const n of f.needsHuman ?? []) out.write(`  needs a human: ${n.action} ${n.target} (${n.reason})\n`);
  out.write(`run record: ${f.recordPath}\nstate is now in-inspection unless the run stopped; a human or the inspector accepts.\n`);
  return 0;
}

/** loom harness check <action> <target> --policy <file>. Exit 0 allow, 1 deny, 3 ask. Prints one JSON line. For hooks and scripts. */
export function harnessCheckCmd(action, target, o, out = process.stdout, err = process.stderr) {
  try {
    const file = o.policy ?? "factories/loom-core/policy/harness.yaml";
    if (!existsSync(file)) { err.write(`loom: no harness policy at ${file}\n`); return 2; }
    const d = check(loadHarness(file), { action, target, repoRoot: process.cwd() });
    out.write(`${JSON.stringify({ action, target, ...d })}\n`);
    return d.decision === "allow" ? 0 : d.decision === "ask" ? 3 : 1;
  } catch (e) {
    if (!(e instanceof HarnessError)) throw e;
    for (const p of e.problems) err.write(`loom: ${p}\n`);
    return 2;
  }
}
