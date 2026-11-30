// Engine entry point: wires loop contract + machine + executor + plugins. Small on purpose; behaviour lives in plugins and executors.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHooks } from "hookable";
import { parse as parseYaml } from "yaml";
import { showOrder, WorkspaceError } from "../workspace.mjs";
import { DEFAULT_PROTECTED_PATHS, diffProtected, protectedPathList, protectedRootFor, snapshotProtected } from "../protected-snapshot.mjs";
import { runLoop } from "./machine.mjs";
import { DEFAULT_PLUGINS } from "./plugins.mjs";

export { stubExecutor } from "./executors/stub.mjs";
export { commandExecutor } from "./executors/command.mjs";
export { commandGateRunner } from "./gates.mjs";
export * as plugins from "./plugins.mjs";
export { check, compileHarness, loadHarness } from "../harness.mjs";

export function runStateMessage(id, state) {
  if (state === "accepted") return `${id} is accepted; accepted is final, so it cannot run again. Create a new order for new work.`;
  if (state === "in-inspection") return `${id} is in inspection; only a ready or returned order can run. Accept or return it first.`;
  if (state === "draft") return `${id} is draft; only a ready or returned order can run. Move it with: loom state ${id} ready`;
  if (state === "stopped") return `${id} is stopped; only a ready or returned order can run. Move it with: loom state ${id} ready`;
  return `${id} is ${state}; only a ready or returned order can run.`;
}

export function assertRunnable(order) {
  if (order.state !== "ready" && order.state !== "returned") throw new WorkspaceError([runStateMessage(order.id, order.state)], "bad-state");
}

/** Read the order and refuse it before use when its own file is missing or does not match the OutcomeOrder schema. */
function checkedOrder({ root, factoryId, id }) {
  const order = showOrder({ root, factoryId, id });
  if (order.fileStatus !== "ok") {
    throw new WorkspaceError([`${id} cannot run: order file ${order.file} is ${order.fileStatus}`, ...(order.problems ?? [])], "invalid-order");
  }
  return order;
}

export const DEFAULT_LOOP = {
  id: "default",
  phases: [{ name: "plan", actor: "planner" }, { name: "act", actor: "builder" }, { name: "critique", actor: "inspector" }, { name: "improve", actor: "builder" }],
  exit: { gates: [] }, // gates then come from policy/gates.yaml (every gate with a command)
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
 * plugins: array of (hooks, ctx) => void; default is cost + state + needs-human + exception card + run record. Pass your own list to add or replace.
 */
export async function runOrder({ root, factoryId, id, executor, gateRunner, plugins = DEFAULT_PLUGINS, now = () => new Date(), protectedPaths = DEFAULT_PROTECTED_PATHS, protectedRoot }) {
  if (typeof executor !== "function") throw new WorkspaceError(["runOrder needs an executor"]);
  const order = checkedOrder({ root, factoryId, id });
  assertRunnable(order);
  const watchRoot = protectedRoot ?? protectedRootFor(root);
  const watchPaths = protectedPathList(protectedPaths);
  const protectedBefore = snapshotProtected(watchRoot, watchPaths);
  const loop = loadLoop(root, factoryId, order.loop);
  const hooks = createHooks();
  for (const p of plugins) p(hooks, { root, factoryId, id, now });

  // Exit gates: the loop's own list, else every gate in policy/gates.yaml that has a command. The engine runs them itself RIGHT AFTER every act and improve
  // phase (the critic has no shell and cannot run tests, so it must not be the one to ask for them), and the critique then sees the result. A failing gate
  // sends its evidence to the next improve phase and the critique is skipped for that round. The order is accepted only when the critique accepts AND the
  // latest gates did not fail.
  const gateNames = loop.exit?.gates?.length ? loop.exit.gates : (gateRunner?.defaultGates ?? []);
  const phases = [];
  for (const p of loop.phases) {
    phases.push(p);
    if (gateNames.length && (p.name === "act" || p.name === "improve")) phases.push({ name: "gates", actor: "engine" });
  }
  if (gateNames.length && !phases.some((p) => p.name === "gates")) {
    const at = phases.map((p) => p.name).indexOf("critique"); // a loop with no act or improve phase: gates before its first critique, else at the end
    phases.splice(at >= 0 ? at : phases.length, 0, { name: "gates", actor: "engine" });
  }

  const run = { orderId: id, factoryId, loop: loop.id, executor: executor.label ?? "custom", startedAt: now().toISOString(), estimated: true, gateNames, protectedFiles: { root: watchRoot, checked: watchPaths.length, changed: [] } };
  await hooks.callHook("run:before", run);
  const hasCritique = phases.some((p) => p.name === "critique");
  let gatesFailed = false; // the latest gates phase failed
  let lastFailureSignature = null; // no-progress compares one gates failure with the next
  const maxWallMinutes = Number(loop.budget?.maxWallMinutes ?? 0);
  const wallExceeded = () => Number.isFinite(maxWallMinutes) && maxWallMinutes > 0 && now().getTime() - new Date(run.startedAt).getTime() > maxWallMinutes * 60000;
  const normalizeEvidence = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
  const result = await runLoop({
    phases,
    maxIterations: loop.budget?.maxIterations ?? 3,
    runPhase: async ({ phase, iteration, steps }) => {
      const packs = readPacks(root, factoryId, phase.contextPacks);
      const event = { phase, iteration, packs, stop: null, skipAgent: phase.name === "critique" && gatesFailed };
      if (wallExceeded()) event.stop = "wall-clock"; // check BEFORE phase:before so the cost plugin cannot reserve a call we will not make
      await hooks.callHook("phase:before", event);
      let gates;
      if (event.stop) {
        // A plugin (cost reservation, wall clock, policy) can stop the line before the agent is invoked. The phase is still recorded,
        // at zero cost, so the run/exception card shows what was refused and where.
        event.result = { summary: `skipped before the agent call: ${event.stop}`, detail: event.stop === "budget-reservation" ? "The next reservation would exceed the order ceiling; no agent was called." : `Stopped: ${event.stop}`, costUnits: 0 };
      } else if (phase.name === "gates") {
        gates = [];
        for (const gate of gateNames) gates.push({ gate, ...(gateRunner ? await gateRunner({ gate, order }) : { status: "manual", evidence: "no gate runner configured; check by hand" }) });
        const failed = gates.filter((g) => g.status === "fail");
        gatesFailed = failed.length > 0;
        if (failed.length) {
          const signature = failed.map((g) => `${g.gate}:${normalizeEvidence(g.evidence)}`).sort().join("\n");
          if (lastFailureSignature !== null && signature === lastFailureSignature) event.stop = "no-progress";
          else lastFailureSignature = signature;
        }
        event.result = { summary: failed.length ? `failed: ${failed.map((g) => g.gate).join(", ")}` : `passed: ${gates.map((g) => `${g.gate} (${g.status})`).join(", ")}`, detail: failed.map((g) => `Gate "${g.gate}" FAILED:\n${g.evidence}`).join("\n\n") || (gates.map((g) => `Gate "${g.gate}": ${g.status}. ${String(g.evidence ?? "").slice(0, 300)}`).join("\n")), costUnits: 0, verdict: failed.length ? "reject" : "accept" };
      } else if (phase.name === "critique" && gatesFailed) {
        event.result = { summary: "skipped: the automated checks failed, fix them first", costUnits: 0, verdict: "reject" };
      } else {
        event.result = await executor({ phase, iteration, order: checkedOrder({ root, factoryId, id }), packs, history: steps.map((x) => ({ iteration: x.iteration, phase: x.phase, summary: x.summary, detail: x.detail, verdict: x.verdict, gates: x.gates })) });
      }
      event.policy = [...(event.result.blocked ?? [])];
      await hooks.callHook("phase:after", event);
      // A plugin appended after needsHumanPlugin can still report an ask; the engine owns the rule so order of plugins cannot lose it.
      if (!event.stop && (event.policy ?? []).some((p) => p.decision === "ask")) event.stop = "needs-human";
      if (event.result.failed && !event.stop) event.stop = "phase-failed"; // after the hooks, so the cost of a failed phase is recorded first
      if (!event.stop && wallExceeded()) event.stop = "wall-clock"; // a long call can also cross the limit
      // Who decides: the critique (when the loop has one; only if the latest gates did not fail), else the gates themselves.
      const decides = hasCritique ? phase.name === "critique" : phase.name === "gates";
      return {
        verdict: decides && !(phase.name === "critique" && gatesFailed) ? event.result.verdict : undefined,
        stop: event.stop,
        step: { iteration, phase: phase.name, actor: phase.actor, summary: event.result.summary, detail: String(event.result.detail ?? event.result.summary ?? "").slice(0, 4000), costUnits: Number(event.result.costUnits ?? 0), verdict: event.result.verdict, gates, packs, policy: event.policy },
      };
    },
  });
  const failedGates = [...result.steps].reverse().find((x) => x.gates)?.gates?.filter((g) => g.status === "fail") ?? [];
  run.final = result.final;
  const lastGates = [...result.steps].reverse().find((x) => x.gates)?.gates ?? [];
  // "gates-passed" only when at least one gate really ran and passed; gates with no command are "manual" and prove nothing.
  // With no passing gate and no critique phase nothing checked the work at all: "accepted-unverified".
  const accepted = lastGates.some((g) => g.status === "pass") ? "gates-passed" : hasCritique ? "critique-accepted" : "accepted-unverified";
  run.outcome = result.final === "stopped" ? (result.stop === "phase-failed" ? "phase-failed" : result.stop === "over-ceiling" ? "stopped-over-ceiling" : `stopped-${result.stop}`) : ({ accepted, exhausted: "stopped-iteration-limit", failed: "error" }[result.final] ?? result.final);
  // phase-failed stays an error (exit 1), not a designed needs-human stop; everything else that stopped does.
  run.needsHumanState = (result.final === "stopped" && result.stop !== "phase-failed") || result.final === "exhausted";
  run.needsHuman = result.steps.flatMap((st) => (st.policy ?? []).filter((p) => p.decision === "ask"));
  run.blocked = result.steps.flatMap((st) => (st.policy ?? []).filter((p) => p.decision === "deny"));
  run.steps = result.steps;
  run.error = result.error ?? (run.outcome === "phase-failed" ? [...result.steps].reverse()[0]?.summary : undefined);
  run.gates = [...result.steps].reverse().find((x) => x.gates)?.gates ?? [];
  run.failedGates = failedGates.map((g) => g.gate);
  run.manualGates = run.gates.filter((g) => g.status === "manual").map((g) => g.gate);
  run.totalCostUnits = Math.round(run.steps.reduce((a, s) => a + s.costUnits, 0) * 100) / 100;
  const protectedAfter = snapshotProtected(watchRoot, watchPaths);
  const protectedChanged = diffProtected(protectedBefore, protectedAfter);
  run.protectedFiles = { root: watchRoot, checked: watchPaths.length, changed: protectedChanged };
  if (protectedChanged.length) {
    run.final = "failed";
    run.outcome = "protected-files-changed";
    run.error = `protected file changed during the run: ${protectedChanged.join(", ")}`;
  }
  run.finishedAt = now().toISOString();
  await hooks.callHook("run:after", run);
  return run;
}
