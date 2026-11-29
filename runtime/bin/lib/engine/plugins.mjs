// Extension points. The engine calls hooks (hookable, MIT); a plugin is a function (hooks, ctx) that registers handlers.
// Hooks: run:before, phase:before, phase:after, run:after. Handlers get one mutable event object; set event.stop = "<reason>" to stop the line.
// Cost recording, the audit record, and any future telemetry (OpenTelemetry, a ledger sync, Slack) are plugins, not engine code.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { check } from "../harness.mjs";
import { sealRecord } from "../audit-log.mjs";
import { recordCost, setOrderState } from "../write.mjs";

/** Records each phase's cost through the write library (ledger actuals, estimate label, audit line) and stops the line over ceiling. */
export const costPlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("phase:after", (event) => {
    const units = Number(event.result.costUnits ?? 0);
    if (!(units > 0)) return;
    const c = recordCost({ root, factoryId, id, units, via: "engine", source: event.result.costSource ?? "token-estimate", note: `${event.phase.name} iteration ${event.iteration}`, now });
    if (c.over) event.stop = "over-ceiling";
  });
};

/** Moves the order in at the start; at the end to in-inspection ONLY when the run was accepted (gates passed, or the critique accepted when no gates exist), otherwise to stopped so a human restarts it. The engine never accepts an order. */
export const statePlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("run:before", () => setOrderState({ root, factoryId, id, to: "in-progress", now, via: "engine" }));
  hooks.hook("run:after", (run) => setOrderState({ root, factoryId, id, via: "engine", to: run.final === "accepted" ? "in-inspection" : "stopped", now }));
};

/** Writes audit/runs/<id>-<time>.json, never overwriting. */
export const runRecordPlugin = (hooks, { root, factoryId, id }) => {
  hooks.hook("run:after", (run) => {
    const dir = join(resolve(root), "factories", factoryId, "audit", "runs");
    mkdirSync(dir, { recursive: true });
    run.recordPath = join(dir, `${id}-${run.startedAt.replace(/[:.]/g, "-")}.json`);
    const record = sealRecord({ ...run, recordPath: undefined });
    writeFileSync(run.recordPath, `${JSON.stringify(record, null, 2)}\n`, { flag: "wx" });
  });
};

/**
 * Checks the actions an executor REPORTS (result.actions = [{action, target}]) against the harness policy (Cedar, see ../harness.mjs).
 * deny stops the line (order becomes stopped); ask is recorded on the step and the order is left for a human; allow passes.
 * Honest limit: this checks what the agent says it did. Real enforcement needs the agent itself to call `loom harness check` before acting
 * (for example from a Claude Code PreToolUse hook) or to run in a sandbox.
 */
export const harnessPlugin = (compiled, repoRoot, protect = []) => (hooks) => {
  hooks.hook("phase:after", (event) => {
    event.policy ??= [];
    for (const a of event.result.actions ?? []) {
      const d = check(compiled, { action: a?.action, target: String(a?.target ?? ""), repoRoot, protect });
      event.policy.push({ action: a?.action, target: String(a?.target ?? "").slice(0, 200), ...d });
      if (d.decision === "deny" && !event.stop) event.stop = "policy-deny";
    }
  });
};

/**
 * A tool call the agent was blocked on with decision "ask" means a human has to decide. A headless run cannot ask, and retrying only burns
 * iterations, so the run stops and says what was blocked. Denials are recorded and shown but do not stop the run by themselves.
 */
export const needsHumanPlugin = (hooks) => {
  hooks.hook("phase:after", (event) => {
    if (!event.stop && (event.policy ?? []).some((p) => p.decision === "ask")) event.stop = "needs-human";
  });
};

export const DEFAULT_PLUGINS = [statePlugin, costPlugin, needsHumanPlugin, runRecordPlugin];
