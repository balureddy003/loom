// The loop as an XState machine (xstate, MIT). Phases come from the loop contract; what a phase DOES is injected (runPhase),
// so the machine knows nothing about agents, files or cost. Add behaviour with hooks (plugins.mjs), not by editing this file.
import { assign, createActor, fromPromise, setup, toPromise } from "xstate";

export function loopMachine({ phases, maxIterations, runPhase }) {
  return setup({
    actors: { runPhase: fromPromise(({ input }) => runPhase(input)) },
    guards: {
      stopped: ({ context }) => Boolean(context.stop),
      accepted: ({ context }) => context.accepted,
      hasNextPhase: ({ context }) => context.phaseIdx + 1 < phases.length,
      hasNextIteration: ({ context }) => context.iteration < maxIterations,
    },
  }).createMachine({
    id: "loop",
    initial: "running",
    context: { iteration: 1, phaseIdx: 0, accepted: false, stop: null, error: null, steps: [] },
    states: {
      running: {
        invoke: {
          src: "runPhase",
          input: ({ context }) => ({ phase: phases[context.phaseIdx], iteration: context.iteration, steps: context.steps }),
          onDone: {
            target: "next",
            actions: assign(({ context, event }) => ({
              steps: [...context.steps, event.output.step],
              accepted: context.accepted || event.output.verdict === "accept",
              stop: event.output.stop ?? null,
            })),
          },
          onError: { target: "failed", actions: assign({ error: ({ event }) => String(event.error?.message ?? event.error) }) },
        },
      },
      next: {
        always: [
          { guard: "stopped", target: "stopped" },
          { guard: "accepted", target: "accepted" },
          { guard: "hasNextPhase", target: "running", actions: assign({ phaseIdx: ({ context }) => context.phaseIdx + 1 }) },
          { guard: "hasNextIteration", target: "running", actions: assign({ phaseIdx: 0, iteration: ({ context }) => context.iteration + 1 }) },
          { target: "exhausted" },
        ],
      },
      accepted: { type: "final" },
      exhausted: { type: "final" },
      stopped: { type: "final" },
      failed: { type: "final" },
    },
  });
}

export async function runLoop({ onSnapshot, ...opts }) {
  const actor = createActor(loopMachine(opts));
  if (onSnapshot) actor.subscribe(() => onSnapshot(actor.getPersistedSnapshot()));
  actor.start();
  await toPromise(actor);
  const snap = actor.getSnapshot();
  return { final: String(snap.value), ...snap.context, snapshot: actor.getPersistedSnapshot() };
}
