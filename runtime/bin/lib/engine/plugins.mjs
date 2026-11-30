// Cost recording, the audit record, and any future telemetry (OpenTelemetry, a ledger sync, Slack) are plugins, not engine code.
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { digestValue, sealRecord } from "../audit-log.mjs";
import { heldCostUnits, reserveCost, settleCost } from "../cost-events.mjs";
import { showOrder } from "../workspace.mjs";
import { check } from "../harness.mjs";
import { recordCost, setOrderState } from "../write.mjs";

const round2 = (n) => Math.round(n * 100) / 100;

function estimateFromEnv() {
  const raw = process.env.LOOM_ESTIMATE_UNITS_PER_PHASE ?? process.env.LOOM_MAX_USD_PER_PHASE ?? "2";
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`LOOM_ESTIMATE_UNITS_PER_PHASE must be a positive number (got ${raw})`);
  return round2(n);
}

/**
 * Reserves an estimated cost before each agent phase, then settles the hold with the actual and records the ledger actual once.
 * A reservation that would exceed spent + held + estimate stops the phase BEFORE the executor runs. Gates are not agent calls.
 * Pass estimateUnits in tests or when a factory has a different per-phase budget; the environment stays the default.
 */
export function createCostPlugin({ estimateUnits } = {}) {
  return (hooks, { root, factoryId, id, now }) => {
    let run = null;
    const holds = new Map();
    const key = (event) => `${event.iteration}:${event.phase.name}`;
    const estimate = () => (estimateUnits === undefined ? estimateFromEnv() : estimateUnits);

    hooks.hook("run:before", (r) => { run = r; });
    hooks.hook("phase:before", (event) => {
      if (!run && event.run) run = event.run; // a resumed run skips run:before (the order is already in-progress)
      if (event.stop || event.skipAgent || event.phase.name === "gates") return;
      const order = showOrder({ root, factoryId, id });
      const ceiling = typeof order.costCeiling?.amount === "number" ? order.costCeiling.amount : null;
      const spent = Number(order.costUnits ?? 0);
      const held = heldCostUnits(root, factoryId, id);
      const want = estimate();
      if (ceiling !== null && spent + held + want > ceiling + 1e-9) {
        event.stop = "budget-reservation";
        if (run) run.budget = { ceiling, spent: round2(spent), held, estimate: want, left: round2(Math.max(0, ceiling - spent - held)) };
        return;
      }
      const reservation = reserveCost({ root, factoryId, order, phase: event.phase.name, iteration: event.iteration, agent: run?.executor ?? "engine", amount: want, now });
      holds.set(key(event), reservation);
      event.reservation = reservation;
    });
    hooks.hook("phase:after", (event) => {
      const reservation = holds.get(key(event)) ?? event.reservation;
      if (!reservation) return;
      holds.delete(key(event));
      const order = showOrder({ root, factoryId, id });
      const raw = Number(event.result?.costUnits ?? 0);
      const actual = round2(Number.isFinite(raw) && raw > 0 ? raw : 0);
      settleCost({ root, factoryId, order, phase: event.phase.name, iteration: event.iteration, agent: run?.executor ?? "engine", reservationId: reservation.id, actual, now, source: event.result?.costSource });
      if (actual > 0) {
        const c = recordCost({ root, factoryId, id, units: actual, via: "engine", source: event.result?.costSource ?? "token-estimate", note: `${event.phase.name} iteration ${event.iteration}`, now });
        if (c.over) event.stop = "over-ceiling";
      }
    });
  };
}

/** Default cost plugin: estimate from the environment (LOOM_ESTIMATE_UNITS_PER_PHASE, else LOOM_MAX_USD_PER_PHASE, else 2). */
export const costPlugin = createCostPlugin();

/** Moves the order in at the start; at the end to in-inspection ONLY when the run was accepted (gates passed, or the critique accepted when no gates exist), otherwise to stopped so a human restarts it. The engine never accepts an order. */
export const statePlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("run:before", () => setOrderState({ root, factoryId, id, to: "in-progress", now, via: "engine" }));
  hooks.hook("run:after", (run) => setOrderState({ root, factoryId, id, via: "engine", to: run.final === "accepted" ? "in-inspection" : "stopped", needsHuman: run.needsHumanState === true, exceptionCard: run.exceptionCard, now }));
};

const recordName = (run) => `${run.orderId}-${run.startedAt.replace(/[:.]/g, "-")}.json`;
const recordRelative = (run) => join("audit", "runs", recordName(run));

/** Writes audit/runs/<id>-<time>.json, never overwriting. */
export const runRecordPlugin = (hooks, { root, factoryId }) => {
  hooks.hook("run:after", (run) => {
    const dir = join(resolve(root), "factories", factoryId, "audit", "runs");
    mkdirSync(dir, { recursive: true });
    run.recordPath = join(dir, recordName(run));
    const record = sealRecord({ ...run, recordPath: undefined });
    writeFileSync(run.recordPath, `${JSON.stringify(record, null, 2)}\n`, { flag: "wx" });
  });
};

const CARD_RULE = (outcome) => (outcome.startsWith("stopped-") ? outcome.slice("stopped-".length) : "stop");

const NEXT_ACTION = {
  "budget-reservation": "Raise the ceiling or reduce the estimate before rerunning; the agent was not called.",
  "over-ceiling": "Inspect the phase that overran the estimate, then raise the ceiling, re-scope, or fix the check.",
  "no-progress": "Fix the failing assertion before rerunning; the same evidence has appeared twice.",
  "wall-clock": "Re-scope the order or raise the wall-clock budget, then move it to ready.",
  "iteration-limit": "Review the remaining failures and improve the executor or the gate before rerunning.",
  "needs-human": "Decide the blocked action or change the harness policy, then move the order to ready.",
  "policy-deny": "Change the harness policy or do the blocked action yourself, then move the order to ready.",
  "resume-unsafe": "A previous agent call has no recorded result. Inspect the workspace and the journal, then decide whether a full rerun is safe; do not resume blindly.",
  stop: "Read the run record, fix the cause, then move the order to ready.",
};

/**
 * Writes a redacted x-ExceptionCard next to the order for a designed stop. The card references the run record and carries its
 * own hash; it is not an OutcomeOrder, and the spec validator skips x- kinds. Runs before statePlugin and runRecordPlugin so
 * the state audit line and the run record both carry the card path.
 */
export const exceptionCardPlugin = (hooks, { root, factoryId, id, now }) => {
  hooks.hook("run:after", (run) => {
    if (!run.outcome.startsWith("stopped")) return;
    const order = showOrder({ root, factoryId, id });
    const failed = run.gates?.filter((g) => g.status === "fail") ?? [];
    const stamp = run.startedAt.replace(/[:.]/g, "-");
    const suffix = randomBytes(3).toString("hex");
    const fileName = `${id}.exception-${stamp}-${suffix}.yaml`;
    const path = join(resolve(root), "factories", factoryId, "orders", fileName);
    mkdirSync(dirname(path), { recursive: true });
    const rule = CARD_RULE(run.outcome);
    const ceiling = typeof order.costCeiling?.amount === "number" ? order.costCeiling.amount : null;
    const budgetLeft = typeof run.budget?.left === "number" ? run.budget.left : ceiling === null ? null : round2(ceiling - Number(order.costUnits ?? 0));
    const evidence = digestValue({ outcome: run.outcome, failedGates: run.failedGates ?? [], gates: failed.map((g) => ({ gate: g.gate, status: g.status, evidence: g.evidence })), error: run.error ?? null });
    const card = sealRecord({
      kind: "x-ExceptionCard",
      specVersion: "0.1.0",
      id: `exc_${randomBytes(8).toString("hex")}`,
      order: id,
      factory: factoryId,
      runId: `${id}-${stamp}`,
      createdAt: run.finishedAt ?? now().toISOString(),
      attempt: Math.max(1, ...(run.steps ?? []).map((s) => s.iteration)),
      rule,
      failingGate: failed[0]?.gate ?? null,
      costUnits: round2(Number(order.costUnits ?? 0)),
      budgetLeft,
      suggestedNextAction: NEXT_ACTION[rule] ?? NEXT_ACTION.stop,
      runRecord: recordRelative(run),
      evidence: `sha256:${evidence}`,
      status: "needs-human",
    });
    writeFileSync(path, stringifyYaml(card), { flag: "wx" });
    run.exceptionCard = join("orders", fileName);
    run.needsHumanState = true;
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

// The card is written before the state change so the state audit line can name it; the run record is last so it includes both.
export const DEFAULT_PLUGINS = [costPlugin, needsHumanPlugin, exceptionCardPlugin, statePlugin, runRecordPlugin];
