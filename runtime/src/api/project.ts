// Turn a reader Snapshot into response bodies. Types come from the generated schemas,
// so a drift between a body and its JSON Schema fails typecheck.
import { computeWip, costLevel, isQualityGate, labeled, orderCost, placeOrder, stationLamp, unknown } from "../reader/index.js";
import type { OrderRecord, Snapshot } from "../reader/index.js";
import type { ContextPacksResponse } from "../generated/context-packs.js";
import type { CostResponse } from "../generated/cost.js";
import type { FactoryResponse } from "../generated/factory.js";
import type { FloorResponse } from "../generated/floor.js";
import type { NeedsResponse } from "../generated/needs.js";
import type { OrderResponse } from "../generated/order.js";
import type { OrdersResponse } from "../generated/orders.js";
import type { WipResponse } from "../generated/wip.js";

type Meta = FloorResponse["meta"];
type Summary = OrdersResponse["orders"][number];
type Wip = WipResponse["wip"];

const meta = (s: Snapshot): Meta => ({ apiVersion: "1", factory: s.factoryId, asOf: s.now, warnings: s.warnings });

function summary(o: OrderRecord, s: Snapshot): Summary {
  const p = placeOrder(o, s);
  const ann = o.annotations;
  return {
    id: o.id,
    file: o.file,
    fileStatus: o.fileStatus,
    title: o.title === null ? unknown() : labeled(o.title, "file", o.ledgerAsOf),
    state: o.state === null ? unknown() : labeled(o.state, "file", o.ledgerAsOf),
    station: p.station,
    bin: p.bin,
    waitingFor: "waitingFor" in ann ? labeled(ann.waitingFor ?? null, "annotation", o.ledgerAsOf) : unknown(),
    summary: ann.summary === undefined ? unknown() : labeled(ann.summary, "annotation", o.ledgerAsOf),
    cost: orderCost(o, s.view.costWarnAt),
    dependsOn: o.dependsOn,
    loop: o.loop,
  };
}

function wipBody(s: Snapshot): Wip {
  const w = computeWip(s);
  return {
    total: w.total,
    stations: w.stations.map(({ orderIds: _ids, ...rest }) => rest),
    openPrsPerWorkCenter: w.openPrsPerWorkCenter,
    anyBreach: w.anyBreach,
  };
}

export function factoryBody(s: Snapshot): FactoryResponse {
  const f = s.factory;
  return {
    meta: meta(s),
    id: f?.id || s.factoryId,
    name: f?.name ?? null,
    version: f?.version ?? null,
    summary: f?.summary ?? null,
    productionMode: f?.productionMode ?? null,
    lifecycleState: s.operations?.lifecycleState ? labeled(s.operations.lifecycleState, "file", s.operationsAsOf) : unknown(),
    stations: (f?.stations ?? []).map((x) => ({ id: x.id, name: x.name, workCenter: x.workCenter, loop: x.loop, gates: x.gates })),
    workCenters: (f?.workCenters ?? []).map((w) => ({ id: w.id, kind: w.kind, adapter: w.adapter, capacityPerWeek: w.capacityPerWeek })),
    routing: f?.routing ?? [],
    contextPacks: f?.contextPacks ?? [],
  };
}

export function floorBody(s: Snapshot): FloorResponse {
  const w = computeWip(s);
  const stations = s.factory?.stations ?? [];
  const placed = s.orders.map((o) => ({ o, p: placeOrder(o, s) }));
  return {
    meta: meta(s),
    view: {
      source: s.viewSource,
      asOf: s.viewAsOf,
      estimated: false,
      layout: s.view.layout,
      costWarnAt: s.view.costWarnAt,
      modes: s.view.modes,
      kpis: s.view.kpis,
    },
    stations: stations.map((st, index) => {
      const ws = w.stations.find((x) => x.id === st.id);
      const count = ws?.count ?? 0;
      const limit = ws?.limit ?? unknown<number>();
      const wc = s.factory?.workCenters.find((c) => c.id === st.workCenter);
      const lamp = stationLamp(count, limit.value);
      return {
        id: st.id,
        name: st.name,
        index,
        workCenter: st.workCenter,
        workerKind: wc?.kind === "agent" || wc?.kind === "human" ? wc.kind : null,
        limit,
        count,
        orderIds: ws?.orderIds ?? [],
        over: ws?.over ?? null,
        lamp: lamp === null ? unknown() : labeled(lamp, "derived", s.operationsAsOf),
        qualityGate: isQualityGate(s.view, st),
        gates: st.gates,
      };
    }),
    bins: Object.entries(s.view.bins).map(([id, b]) => {
      const ids = placed.filter((x) => x.p.bin === id).map((x) => x.o.id);
      return { id, label: b.label, states: b.states, count: ids.length, orderIds: ids };
    }),
    unplaced: (() => {
      const ids = placed.filter((x) => x.p.station.value === null && x.p.bin === null).map((x) => x.o.id);
      return { count: ids.length, orderIds: ids };
    })(),
    wip: wipBody(s),
  };
}

export function ordersBody(s: Snapshot): OrdersResponse {
  return { meta: meta(s), orders: s.orders.map((o) => summary(o, s)) };
}

export function orderBody(s: Snapshot, id: string): OrderResponse | null {
  const o = s.orders.find((x) => x.id === id);
  if (!o) return null;
  const ann = o.annotations;
  const gates = o.acceptanceGates.map((text, index) => {
    const g = ann.gates?.find((x) => x.index === index);
    return g
      ? { index, text, status: g.status, evidence: g.evidence ?? null, source: "annotation" as const, asOf: o.ledgerAsOf, estimated: false }
      : { index, text, status: "open" as const, evidence: null, source: "derived" as const, asOf: o.fileAsOf, estimated: false };
  });
  return {
    meta: meta(s),
    order: {
      ...summary(o, s),
      outcome: o.outcome === null ? unknown() : labeled(o.outcome, "file", o.fileAsOf),
      gates,
      needsHuman: ann.needsHuman === undefined ? unknown() : labeled(ann.needsHuman, "annotation", o.ledgerAsOf),
      history: ann.history === undefined ? unknown() : labeled(ann.history, "annotation", o.ledgerAsOf, ann.history.some((h) => h.estimated)),
      billOfContext: o.billOfContext,
      slaNote: o.slaNote,
      buyerSignoff: o.buyerSignoff,
    },
  };
}

export function costBody(s: Snapshot): CostResponse {
  const rows = s.orders.map((o) => ({ id: o.id, title: o.title === null ? unknown<string>() : labeled(o.title, "file", o.ledgerAsOf), cost: orderCost(o, s.view.costWarnAt) }));
  const known = rows.filter((r) => r.cost.actual.value !== null);
  const sum = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);
  const estimated = known.some((r) => r.cost.actual.estimated);
  return {
    meta: meta(s),
    unit: s.operations?.unit ? labeled(s.operations.unit, "file", s.operationsAsOf) : unknown(),
    warnAt: labeled(s.view.costWarnAt, s.viewSource === "file" ? "file" : "derived", s.viewAsOf),
    orders: rows,
    totals: {
      actual: known.length ? labeled(sum(known.map((r) => r.cost.actual.value)), "derived", s.now, estimated) : unknown(),
      ceiling: known.length ? labeled(sum(known.map((r) => r.cost.ceiling.value)), "derived", s.now) : unknown(),
      ordersWithActual: known.length,
      ordersWithoutActual: rows.length - known.length,
    },
  };
}

export const wipBodyFull = (s: Snapshot): WipResponse => ({ meta: meta(s), wip: wipBody(s) });

export function packsBody(s: Snapshot): ContextPacksResponse {
  const now = Date.parse(s.now);
  return {
    meta: meta(s),
    packs: s.packs.map((p) => {
      const reviewed = p.reviewedAt === null ? NaN : Date.parse(p.reviewedAt);
      const stale = Number.isNaN(reviewed) || p.maxAgeDays === null ? unknown<boolean>() : labeled(now - reviewed > p.maxAgeDays * 86_400_000, "derived", s.now);
      const fl = <T>(v: T | null) => (v === null ? unknown<T>() : labeled(v, "file", p.fileAsOf));
      return {
        id: p.id, file: p.file, fileStatus: p.fileStatus, title: p.title, owner: p.owner,
        version: fl(p.version),
        // A score of 0.0 means "not yet scored" in the pack files, so it is reported as unknown.
        quality: fl(p.qualityScore), qualityEvaluatedAt: fl(p.qualityEvaluatedAt), reviewedAt: fl(p.reviewedAt), maxAgeDays: fl(p.maxAgeDays), stale,
      };
    }),
  };
}

export function needsBody(s: Snapshot): NeedsResponse {
  const items: NeedsResponse["items"] = [];
  const w = computeWip(s);
  for (const o of s.orders) {
    const ann = o.annotations;
    for (const n of ann.needsHuman ?? []) {
      items.push({ kind: "needs-human", orderId: o.id, stationId: null, what: n.what, why: n.why, source: "annotation", asOf: o.ledgerAsOf, estimated: false });
    }
    if (typeof ann.waitingFor === "string") {
      items.push({ kind: "waiting-for", orderId: o.id, stationId: null, what: `${o.id} is waiting for ${ann.waitingFor}`, why: ann.summary ?? "recorded in the ledger", source: "annotation", asOf: o.ledgerAsOf, estimated: false });
    }
    const lvl = costLevel(o.actuals?.costUnits ?? null, o.ceiling, s.view.costWarnAt);
    if (lvl === "warn" || lvl === "over") {
      const c = orderCost(o, s.view.costWarnAt);
      items.push({
        kind: lvl === "over" ? "cost-over" : "cost-warning", orderId: o.id, stationId: null,
        what: `${o.id} cost ${c.actual.value} of ${c.ceiling.value}${c.actual.estimated ? " (estimate)" : ""}`,
        why: lvl === "over" ? "above the order ceiling: stop-the-line applies" : `at or above ${Math.round(s.view.costWarnAt * 100)} percent of the ceiling`,
        source: "derived", asOf: o.ledgerAsOf, estimated: c.actual.estimated,
      });
    }
    const st = placeOrder(o, s).station.value;
    const wc = s.factory?.stations.find((x) => x.id === st)?.workCenter;
    if (st !== null && s.factory?.workCenters.find((c) => c.id === wc)?.kind === "human") {
      items.push({ kind: "at-human-station", orderId: o.id, stationId: st, what: `${o.id} is at a station worked by a human`, why: "only a human can move it on", source: "derived", asOf: o.ledgerAsOf, estimated: false });
    }
  }
  for (const st of w.stations.filter((x) => x.over === true)) {
    items.push({ kind: "wip-breach", orderId: null, stationId: st.id, what: `${st.id} holds ${st.count} of ${st.limit.value}`, why: "work in progress is above the limit", source: "derived", asOf: s.operationsAsOf, estimated: false });
  }
  return { meta: meta(s), items };
}
