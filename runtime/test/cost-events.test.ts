import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { initWorkspace, createOrder, showOrder } from "../bin/lib/workspace.mjs";
import { appendCostEvent, costEventPath, heldCostUnits, readCostEvents, releaseCost, reserveCost, settleCost, settledCostUnits } from "../bin/lib/cost-events.mjs";
import { verifyAuditFile } from "../bin/lib/audit-log.mjs";

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "cost-events-"));
  initWorkspace({ dir, id: "cf" });
  const root = join(dir, ".loom");
  const o = createOrder({ root, factoryId: "cf", title: "x", outcome: "y", gates: ["g"], price: 10, costCeiling: 10 });
  const id = o.id as string;
  const order = showOrder({ root, factoryId: "cf", id });
  return { root, id, order };
}

const now = () => new Date("2026-11-29T12:00:00Z");
const base = (order: object, over: Record<string, unknown> = {}) => ({
  kind: "CostEvent" as const,
  specVersion: "0.1.0",
  id: "01JCOST0000000000000000001",
  ts: "2026-11-29T12:00:00Z",
  factory: "cf",
  order: String((order as { id?: unknown }).id),
  category: "inference",
  amount: 2,
  currency: "XXX",
  source: "estimated",
  phase: "act",
  ...over,
});

describe("cost-event store", () => {
  it("reserves, holds, settles and verifies the chained file", async () => {
    const { root, id, order } = setup();
    const hold = reserveCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, amount: 2, now });
    expect(heldCostUnits(root, "cf", id)).toBe(2);
    const settle = settleCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, reservationId: hold.id, actual: 1.35, now, source: "provider-invoice" });
    expect(settle.status).toBe("settled");
    expect(settle.reservationId).toBe(hold.id);
    expect(settle.source).toBe("metered");
    expect(heldCostUnits(root, "cf", id)).toBe(0);
    expect(settledCostUnits(root, "cf", id)).toBe(1.35);
    expect(verifyAuditFile(costEventPath(root, "cf")).ok).toBe(true);
    const rows = readCostEvents(root, "cf");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("releases a hold without spend", async () => {
    const { root, id, order } = setup();
    const hold = reserveCost({ root, factoryId: "cf", order, phase: "plan", iteration: 1, amount: 2, now });
    const release = releaseCost({ root, factoryId: "cf", order, phase: "plan", iteration: 1, reservationId: hold.id, now });
    expect(release.amount).toBe(0);
    expect(release.status).toBe("released");
    expect(heldCostUnits(root, "cf", id)).toBe(0);
    expect(settledCostUnits(root, "cf", id)).toBe(0);
  });

  it("refuses a duplicate settlement and a settlement without a reservation", async () => {
    const { root, order } = setup();
    const hold = reserveCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, amount: 2, now });
    settleCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, reservationId: hold.id, actual: 1, now });
    expect(() => settleCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, reservationId: hold.id, actual: 1, now })).toThrow(/already closed/);
    expect(() => settleCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, reservationId: "missing", actual: 1, now })).toThrow(/not found/);
  });

  it("rejects an invalid reserved/released shape before writing", () => {
    const { root, order } = setup();
    expect(() => appendCostEvent(root, "cf", base(order, { amount: 2, status: "reserved", reservationId: "x" }))).toThrow(/cannot have a reservationId/);
    expect(() => appendCostEvent(root, "cf", base(order, { amount: 1, status: "released", reservationId: "x" }))).toThrow(/amount 0/);
    expect(() => appendCostEvent(root, "cf", base(order, { amount: 0, status: "reserved" }))).toThrow(/greater than 0/);
    expect(readCostEvents(root, "cf")).toHaveLength(0);
  });

  it("keeps holds per order and survives reading the file", () => {
    const { root, id, order } = setup();
    reserveCost({ root, factoryId: "cf", order, phase: "act", iteration: 1, amount: 2, now });
    expect(heldCostUnits(root, "cf", id)).toBe(2);
    expect(heldCostUnits(root, "cf", "ord_other")).toBe(0);
    expect(readFileSync(costEventPath(root, "cf"), "utf8").trim().split("\n")).toHaveLength(1);
  });
});
