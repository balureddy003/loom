// Cost events are the append-only, chained history of holds and actual spend. The ledger keeps the actuals; this file makes the
// reservation and its settlement auditable. A CostEvent line is the spec object plus the item 4 chain metadata (prevHash/hash).
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { appendAuditRecord } from "./audit-log.mjs";

export class CostEventError extends Error {
  constructor(problems) {
    const list = Array.isArray(problems) ? problems : [String(problems)];
    super(list.join("; "));
    this.name = "CostEventError";
    this.problems = list;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;
const finiteNumber = (v) => typeof v === "number" && Number.isFinite(v);

/** The chained CostEvent file for one factory. */
export function costEventPath(root, factoryId) {
  return join(resolve(root), "factories", factoryId, "audit", "cost-events.ndjson");
}

/** Read every line of the cost-event chain, or [] when it does not exist yet. Malformed lines are an error, not silently skipped. */
export function readCostEvents(root, factoryId) {
  const path = costEventPath(root, factoryId);
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  const rows = [];
  String(text).split("\n").forEach((line, i) => {
    if (line.trim() === "") return;
    try { rows.push(JSON.parse(line)); } catch (e) { throw new CostEventError([`${path}:${i + 1}: not valid JSON (${e.message})`]); }
  });
  return rows;
}

const statusOf = (event) => event.status ?? "settled";
const terminal = (event) => statusOf(event) === "settled" || statusOf(event) === "released";

/** Reserved amounts whose reservation has no settlement/release. Only these reduce headroom. */
export function heldCostUnits(root, factoryId, orderId) {
  const rows = readCostEvents(root, factoryId).filter((e) => e?.order === orderId);
  const closed = new Set(rows.filter((e) => terminal(e) && typeof e.reservationId === "string").map((e) => e.reservationId));
  return round2(rows.filter((e) => statusOf(e) === "reserved" && !closed.has(e.id)).reduce((sum, e) => sum + Number(e.amount ?? 0), 0));
}

/** Settled amounts in the event file. The ledger remains the source of truth for actuals; this is for inspection and tests. */
export function settledCostUnits(root, factoryId, orderId) {
  return round2(readCostEvents(root, factoryId).filter((e) => e?.order === orderId && statusOf(e) === "settled").reduce((sum, e) => sum + Number(e.amount ?? 0), 0));
}

function validateBase(event) {
  const problems = [];
  for (const key of ["kind", "specVersion", "id", "ts", "factory", "category", "amount", "currency"]) {
    if (event[key] === undefined) problems.push(`cost event is missing ${key}`);
  }
  if (event.kind !== "CostEvent") problems.push("kind must be CostEvent");
  if (!finiteNumber(event.amount) || event.amount < 0) problems.push("amount must be a number of at least 0");
  if (typeof event.currency !== "string" || !/^[A-Z]{3}$/.test(event.currency)) problems.push("currency must be three uppercase letters");
  const status = statusOf(event);
  if (!["reserved", "settled", "released"].includes(status)) problems.push("status must be reserved, settled or released");
  if (status === "reserved" && !(event.amount > 0)) problems.push("a reservation amount must be greater than 0");
  if (status === "reserved" && event.reservationId !== undefined) problems.push("a reserved event cannot have a reservationId");
  if (status !== "reserved" && (typeof event.reservationId !== "string" || !event.reservationId)) problems.push(`a ${status} event needs a reservationId`);
  if (status === "released" && event.amount !== 0) problems.push("a released event must have amount 0");
  if (status !== "reserved" && event.amount !== undefined && !finiteNumber(event.amount)) problems.push("amount must be a number");
  if (problems.length) throw new CostEventError(problems);
}

/** Pure shape check for the deterministic eval. Returns problems instead of appending or throwing. */
export function validateCostEvent(event) {
  try { validateBase(event); return { ok: true, problems: [] }; }
  catch (error) { return { ok: false, problems: error.problems ?? [error.message] }; }
}

/** Append one validated CostEvent through the item 4 chain (which also redacts sensitive fields). */
export function appendCostEvent(root, factoryId, event) {
  validateBase(event);
  const rows = readCostEvents(root, factoryId);
  if (rows.some((e) => e?.id === event.id)) throw new CostEventError([`cost event id ${event.id} already exists`]);
  if (statusOf(event) !== "reserved") {
    const hold = rows.find((e) => e?.id === event.reservationId);
    if (!hold || statusOf(hold) !== "reserved" || typeof hold.reservationId === "string") throw new CostEventError([`reservation ${event.reservationId} was not found`]);
    if (rows.some((e) => terminal(e) && e.reservationId === event.reservationId)) throw new CostEventError([`reservation ${event.reservationId} is already closed`]);
  }
  mkdirSync(dirname(costEventPath(root, factoryId)), { recursive: true });
  return appendAuditRecord(costEventPath(root, factoryId), event);
}

function baseEvent({ factoryId, order, phase, iteration, agent, amount, status, reservationId, now, source = "estimated" }) {
  const event = {
    kind: "CostEvent",
    specVersion: "0.1.0",
    id: randomUUID(),
    ts: now().toISOString(),
    factory: factoryId,
    order: order.id,
    station: order.station ?? "build",
    loop: order.loop ?? "default",
    iteration,
    agent: agent ?? "engine",
    category: "inference",
    phase,
    amount: round2(amount),
    currency: order.costCeiling?.currency ?? order.price?.currency ?? "XXX",
    source,
    status,
  };
  if (reservationId) event.reservationId = reservationId;
  return event;
}

/** Reserve an estimate before an agent call. Returns the event whose id is the reservationId. */
export function reserveCost({ root, factoryId, order, phase, iteration, agent, amount, now }) {
  const event = baseEvent({ root, factoryId, order, phase, iteration, agent, amount, status: "reserved", now });
  return appendCostEvent(root, factoryId, event);
}

/** Close a reservation with the actual amount. The ledger update is the caller's separate, single call to recordCost. */
export function settleCost({ root, factoryId, order, phase, iteration, agent, reservationId, actual, now, source = "estimated" }) {
  if (!finiteNumber(actual) || actual < 0) throw new CostEventError(["actual cost must be a number of at least 0"]);
  const schemaSource = source === "provider-invoice" ? "metered" : "estimated";
  const event = baseEvent({ root, factoryId, order, phase, iteration, agent, amount: actual, status: "settled", reservationId, now, source: schemaSource });
  return appendCostEvent(root, factoryId, event);
}

/** Close a reservation without spend (for example a phase that never reached the agent). */
export function releaseCost({ root, factoryId, order, phase, iteration, agent, reservationId, now }) {
  const event = baseEvent({ root, factoryId, order, phase, iteration, agent, amount: 0, status: "released", reservationId, now });
  return appendCostEvent(root, factoryId, event);
}
