// Pure derivations: where an order sits, station lamps, WIP breach and cost level.
// Everything returned here is labelled; nothing is guessed. Unknown is null with source "unknown".
import type { Labeled, OrderRecord, Snapshot, Source } from "./types.js";

export const IN_PROGRESS_STATES = ["in-progress", "in-inspection"];

export function labeled<T>(value: T | null, source: Source, asOf: string | null, estimated = false): Labeled<T> {
  return source === "unknown" ? { value: null, source, asOf: null, estimated } : { value, source, asOf, estimated };
}
export const unknown = <T>(): Labeled<T> => labeled<T>(null, "unknown", null);

export interface Placement {
  station: Labeled<string>;
  bin: string | null;
}

/** Annotation first, then the view's state map, then bins by state. Otherwise unknown. */
export function placeOrder(o: OrderRecord, snap: Pick<Snapshot, "factory" | "view" | "viewAsOf" | "factoryAsOf">): Placement {
  const stations = new Set(snap.factory?.stations.map((s) => s.id) ?? []);
  const ann = o.annotations.station;
  if (ann !== undefined && stations.has(ann)) return { station: labeled(ann, "annotation", o.ledgerAsOf), bin: null };
  const state = o.state;
  if (state !== null) {
    const target = snap.view.stateToStation[state];
    if (target !== undefined && stations.has(target)) return { station: labeled(target, "derived", o.ledgerAsOf), bin: null };
    for (const [binId, b] of Object.entries(snap.view.bins)) {
      if (b.states.includes(state)) return { station: unknown(), bin: binId };
    }
    if (target !== undefined && target in snap.view.bins) return { station: unknown(), bin: target };
  }
  return { station: unknown(), bin: null };
}

export type Lamp = "idle" | "go" | "warn" | "stop";
export function stationLamp(count: number, limit: number | null): Lamp | null {
  if (limit === null) return null;
  if (count > limit) return "stop";
  if (count === limit && count > 0) return "warn";
  return count > 0 ? "go" : "idle";
}
export const isOver = (count: number, limit: number | null): boolean | null => (limit === null ? null : count > limit);

export type CostLevel = "ok" | "warn" | "over";
export function costLevel(actual: number | null, ceiling: number | null, warnAt: number): CostLevel | null {
  if (actual === null || ceiling === null || ceiling <= 0) return null;
  if (actual > ceiling) return "over";
  return actual / ceiling >= warnAt ? "warn" : "ok";
}

export interface OrderCost {
  ceiling: Labeled<number>;
  actual: Labeled<number>;
  ratio: Labeled<number>;
  level: Labeled<CostLevel>;
}
export function orderCost(o: OrderRecord, warnAt: number): OrderCost {
  const ceiling = o.ceiling === null ? unknown<number>() : labeled(o.ceiling, "file", o.fileAsOf);
  const a = o.actuals?.costUnits ?? null;
  const actual = a === null ? unknown<number>() : labeled(a, "file", o.ledgerAsOf, o.actuals?.estimated ?? true);
  const lvl = costLevel(a, o.ceiling, warnAt);
  const est = actual.estimated;
  const ratio = a === null || o.ceiling === null || o.ceiling <= 0 ? unknown<number>() : labeled(a / o.ceiling, "derived", o.ledgerAsOf, est);
  const level = lvl === null ? unknown<CostLevel>() : labeled(lvl, "derived", o.ledgerAsOf, est);
  return { ceiling, actual, ratio, level };
}

export interface WipResult {
  total: { count: number; limit: Labeled<number>; over: boolean | null; states: string[] };
  stations: { id: string; count: number; limit: Labeled<number>; over: boolean | null; orderIds: string[] }[];
  openPrsPerWorkCenter: Labeled<number>;
  anyBreach: boolean;
}

export function computeWip(snap: Snapshot): WipResult {
  const ops = snap.operations;
  const asOf = snap.operationsAsOf;
  const byStation = new Map<string, string[]>();
  for (const o of snap.orders) {
    const p = placeOrder(o, snap);
    if (p.station.value !== null) byStation.set(p.station.value, [...(byStation.get(p.station.value) ?? []), o.id]);
  }
  const stations = (snap.factory?.stations ?? []).map((s) => {
    const ids = byStation.get(s.id) ?? [];
    const lim = ops?.perStation[s.id];
    const limit = lim === undefined ? unknown<number>() : labeled(lim, "file", asOf);
    return { id: s.id, count: ids.length, limit, over: isOver(ids.length, lim ?? null), orderIds: ids };
  });
  const totalCount = snap.orders.filter((o) => o.state !== null && IN_PROGRESS_STATES.includes(o.state)).length;
  const tl = ops?.totalInProgressOrders ?? null;
  const total = {
    count: totalCount,
    limit: tl === null ? unknown<number>() : labeled(tl, "file", asOf),
    over: isOver(totalCount, tl),
    states: IN_PROGRESS_STATES,
  };
  const pr = ops?.openPrsPerWorkCenter ?? null;
  return {
    total,
    stations,
    openPrsPerWorkCenter: pr === null ? unknown<number>() : labeled(pr, "file", asOf),
    anyBreach: total.over === true || stations.some((s) => s.over === true),
  };
}
