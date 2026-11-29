// `loom state <id> <to>` and `loom run <id>` (SPIKE). Thin printers over write.mjs and engine.mjs.
import { commandExecutor, commandGateRunner, runOrder, stubExecutor } from "./engine/index.mjs";
import { setOrderState } from "./write.mjs";
import { guard, parse, resolveTarget, UsageError } from "./workspace-cli.mjs";

export async function runEngineCommand(command, args, out = process.stdout, err = process.stderr) {
  let task;
  const code = guard(() => {
    const common = { root: "value", factory: "value" };
    if (command === "state") {
      const { positional, flags } = parse(args, { ...common, "override-reason": "value" });
      if (positional.length !== 2) throw new UsageError("state needs <order id> and <new state>");
      const r = setOrderState({ ...resolveTarget(flags), id: positional[0], to: positional[1], override: flags["override-reason"] ? { reason: flags["override-reason"] } : undefined });
      out.write(`${r.id}: ${r.from} -> ${r.state}${r.overridden ? " (override recorded)" : ""}\n`);
      for (const w of r.warnings) out.write(`warning: ${w}\n`);
      return 0;
    }
    const { positional, flags } = parse(args, { ...common, executor: "value", "agent-cmd": "value", "accept-on": "value", json: "bool" });
    if (positional.length !== 1) throw new UsageError("run needs one <order id>");
    const kind = flags.executor ?? "stub";
    let executor;
    if (kind === "stub") executor = stubExecutor({ acceptOn: flags["accept-on"] ? Number(flags["accept-on"]) : 2 });
    else if (kind === "command") {
      const [file, ...cmdArgs] = (flags["agent-cmd"] ?? "").split(/\s+/).filter(Boolean);
      if (!file) throw new UsageError("--executor command needs --agent-cmd \"<program> [args]\" (JSON in on stdin, JSON out; see runtime/README.md)");
      executor = commandExecutor({ file, args: cmdArgs });
    } else throw new UsageError(`executor "${kind}" does not exist; use stub or command`);
    const target = resolveTarget(flags);
    task = runOrder({ ...target, id: positional[0], executor, gateRunner: commandGateRunner({ ...target, cwd: process.cwd() }) });
    return 0;
  }, out, err);
  if (code !== 0 || !task) return code;
  const f = JSON.parse(JSON.stringify(await task.catch((e) => { throw e; })));
  out.write(`${f.orderId}: ${f.outcome}, ${f.steps.length} steps, ${f.totalCostUnits} units (ESTIMATE)\n`);
  for (const g of f.gates) out.write(`  gate ${g.gate}: ${g.status}\n`);
  out.write(`run record: ${f.recordPath}\nstate is now in-inspection unless the run stopped; a human or the inspector accepts.\n`);
  return 0;
}
