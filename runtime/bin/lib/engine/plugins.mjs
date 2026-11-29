// Extension points. The engine calls hooks (hookable, MIT); a plugin is a function (hooks, ctx) that registers handlers.
// Hooks: run:before, phase:before, phase:after, run:after. Handlers get one mutable event object; set event.stop = "<reason>" to stop the line.
// Cost recording, the audit record, and any future telemetry (OpenTelemetry, a ledger sync, Slack) are plugins, not engine code.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { check } from "../harness.mjs";
import { recordCost, setOrderState } from "../write.mjs";

/** Records each phase's cost through the write library (ledger actuals, estimate label, audit line) and stops the line over ceiling. */
export const costPlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("phase:after", (event) => {
    const units = Number(event.result.costUnits ?? 0);
    if (!(units > 0)) return;
    const c = recordCost({ root, factoryId, id, units, source: event.result.costSource ?? "token-estimate", note: `${event.phase.name} iteration ${event.iteration}`, now });
    if (c.over) event.stop = "over-ceiling";
  });
};

/** Moves the order in at the start and to in-inspection (or stopped) at the end. The engine never accepts an order. */
export const statePlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("run:before", () => setOrderState({ root, factoryId, id, to: "in-progress", now }));
  hooks.hook("run:after", (run) => setOrderState({ root, factoryId, id, to: run.final === "stopped" || run.final === "failed" ? "stopped" : "in-inspection", now }));
};

/** Writes audit/runs/<id>-<time>.json, never overwriting. */
export const runRecordPlugin = (hooks, { root, factoryId, id }) => {
  hooks.hook("run:after", (run) => {
    const dir = join(resolve(root), "factories", factoryId, "audit", "runs");
    mkdirSync(dir, { recursive: true });
    run.recordPath = join(dir, `${id}-${run.startedAt.replace(/[:.]/g, "-")}.json`);
    writeFileSync(run.recordPath, `${JSON.stringify({ ...run, recordPath: undefined }, null, 2)}\n`, { flag: "wx" });
  });
};

/**
 * Checks the actions an executor REPORTS (result.actions = [{action, target}]) against the harness policy (Cedar, see ../harness.mjs).
 * deny stops the line (order becomes stopped); ask is recorded on the step and the order is left for a human; allow passes.
 * Honest limit: this checks what the agent says it did. Real enforcement needs the agent itself to call `loom harness check` before acting
 * (for example from a Claude Code PreToolUse hook) or to run in a sandbox.
 */
export const harnessPlugin = (compiled, repoRoot) => (hooks) => {
  hooks.hook("phase:after", (event) => {
    event.policy = [];
    for (const a of event.result.actions ?? []) {
      const d = check(compiled, { action: a?.action, target: String(a?.target ?? ""), repoRoot });
      event.policy.push({ action: a?.action, target: String(a?.target ?? "").slice(0, 200), ...d });
      if (d.decision === "deny" && !event.stop) event.stop = "policy-deny";
    }
  });
};

export const DEFAULT_PLUGINS = [statePlugin, costPlugin, runRecordPlugin];
