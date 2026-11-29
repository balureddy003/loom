// `loom state <id> <to>` and `loom run <id>` (SPIKE). Thin printers over write.mjs and engine/. Parsing is done by commander in loom.mjs.
import { commandExecutor, commandGateRunner, runOrder, stubExecutor } from "./engine/index.mjs";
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
    } else throw new UsageError(`executor "${kind}" does not exist; use stub or command`);
    const target = resolveTarget(o);
    task = runOrder({ ...target, id, executor, gateRunner: commandGateRunner({ ...target, cwd: process.cwd() }) });
    return 0;
  }, out, err);
  if (code !== 0 || !task) return code;
  const f = await task;
  out.write(`${f.orderId}: ${f.outcome}, ${f.steps.length} steps, ${f.totalCostUnits} units (ESTIMATE)\n`);
  for (const g of f.gates) out.write(`  gate ${g.gate}: ${g.status}\n`);
  out.write(`run record: ${f.recordPath}\nstate is now in-inspection unless the run stopped; a human or the inspector accepts.\n`);
  return 0;
}
