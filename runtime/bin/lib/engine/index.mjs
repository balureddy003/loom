// Engine entry point: wires loop contract + machine + executor + plugins. Small on purpose; behaviour lives in plugins and executors.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHooks } from "hookable";
import { parse as parseYaml } from "yaml";
import { showOrder, WorkspaceError } from "../workspace.mjs";
import { runLoop } from "./machine.mjs";
import { DEFAULT_PLUGINS } from "./plugins.mjs";

export { stubExecutor } from "./executors/stub.mjs";
export { commandExecutor } from "./executors/command.mjs";
export { commandGateRunner } from "./gates.mjs";
export * as plugins from "./plugins.mjs";
export { check, compileHarness, loadHarness } from "../harness.mjs";

export const DEFAULT_LOOP = {
  id: "default",
  phases: [{ name: "plan", actor: "planner" }, { name: "act", actor: "builder" }, { name: "critique", actor: "inspector" }, { name: "improve", actor: "builder" }],
  exit: { gates: [] },
  budget: { maxIterations: 3 },
};

function loadLoop(root, factoryId, name) {
  if (!name) return DEFAULT_LOOP;
  const file = join(resolve(root), "factories", factoryId, "loops", `${name}.yaml`);
  if (!existsSync(file)) return { ...DEFAULT_LOOP, id: `${name} (file not found, default loop used)` };
  const d = parseYaml(readFileSync(file, "utf8"));
  return { id: d.id ?? name, phases: d.phases ?? DEFAULT_LOOP.phases, exit: d.exit ?? DEFAULT_LOOP.exit, budget: d.budget ?? DEFAULT_LOOP.budget };
}

function readPacks(root, factoryId, names = []) {
  const read = [], missing = [];
  for (const n of names) (existsSync(join(resolve(root), "factories", factoryId, "context", `${n}.md`)) ? read : missing).push(n);
  return { read, missing };
}

/**
 * executor({ phase, iteration, order, packs }) -> { summary, costUnits?, costSource?, verdict? }
 * gateRunner({ gate, order }) -> { status: "pass"|"fail"|"manual", evidence }
 * plugins: array of (hooks, ctx) => void; default is state + cost + run record. Pass your own list to add or replace.
 */
export async function runOrder({ root, factoryId, id, executor, gateRunner, plugins = DEFAULT_PLUGINS, now = () => new Date() }) {
  if (typeof executor !== "function") throw new WorkspaceError(["runOrder needs an executor"]);
  const order = showOrder({ root, factoryId, id });
  if (order.state !== "ready" && order.state !== "returned") throw new WorkspaceError([`${id} is ${order.state}; only a ready or returned order can run`], "bad-state");
  const loop = loadLoop(root, factoryId, order.loop);
  const hooks = createHooks();
  for (const p of plugins) p(hooks, { root, factoryId, id, now });

  const run = { orderId: id, factoryId, loop: loop.id, executor: executor.label ?? "custom", startedAt: now().toISOString(), estimated: true };
  await hooks.callHook("run:before", run);
  const result = await runLoop({
    phases: loop.phases,
    maxIterations: loop.budget?.maxIterations ?? 3,
    runPhase: async ({ phase, iteration }) => {
      const packs = readPacks(root, factoryId, phase.contextPacks);
      const event = { phase, iteration, packs, stop: null };
      await hooks.callHook("phase:before", event);
      event.result = await executor({ phase, iteration, order: showOrder({ root, factoryId, id }), packs });
      await hooks.callHook("phase:after", event);
      return { verdict: event.result.verdict, stop: event.stop, step: { iteration, phase: phase.name, actor: phase.actor, summary: event.result.summary, costUnits: Number(event.result.costUnits ?? 0), verdict: event.result.verdict, packs, policy: event.policy } };
    },
  });
  run.final = result.final === "accepted" || result.final === "exhausted" ? result.final : result.final;
  run.outcome = result.final === "stopped" ? (result.stop === "over-ceiling" ? "stopped-over-ceiling" : `stopped-${result.stop}`) : ({ accepted: "critique-accepted", exhausted: "max-iterations", failed: "error" }[result.final] ?? result.final);
  run.needsHuman = result.steps.flatMap((st) => (st.policy ?? []).filter((p) => p.decision === "ask"));
  run.steps = result.steps;
  run.error = result.error ?? undefined;
  run.gates = [];
  if (result.final === "accepted" || result.final === "exhausted") {
    for (const gate of loop.exit?.gates ?? []) run.gates.push({ gate, ...(gateRunner ? await gateRunner({ gate, order }) : { status: "manual", evidence: "no gate runner configured; check by hand" }) });
    if (run.gates.some((g) => g.status === "fail")) run.outcome = "gate-failed";
  }
  run.totalCostUnits = Math.round(run.steps.reduce((a, s) => a + s.costUnits, 0) * 100) / 100;
  run.finishedAt = now().toISOString();
  await hooks.callHook("run:after", run);
  return run;
}
