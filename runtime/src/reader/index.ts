// The reader: the only code that reads the factory files. Pure functions of a root path
// (a folder that contains factories/<id>/). No writes, no network, never throws for one bad file.
import { join } from "node:path";
import { listDirs } from "./fs-util.js";
import { loadFactory, loadOperations } from "./load-factory.js";
import { loadLedger } from "./load-ledger.js";
import { loadOrders } from "./load-orders.js";
import { loadPacks } from "./load-packs.js";
import type { Snapshot, Warning } from "./types.js";
import { loadView } from "./view.js";

export { apiAjv, apiSchemas } from "./validate.js";
export * from "./derive.js";
export { isQualityGate } from "./view.js";
export type * from "./types.js";

export function listFactories(root: string): string[] {
  return listDirs(join(root, "factories"));
}

export function readSnapshot(root: string, factoryId: string, now: Date = new Date()): Snapshot {
  const dir = join(root, "factories", factoryId);
  const warnings: Warning[] = [];
  const f = loadFactory(dir, warnings);
  const ops = loadOperations(dir, warnings);
  const v = loadView(dir, warnings);
  const ledger = loadLedger(dir, warnings);
  // An annotated station that the factory does not have is ignored, with a warning.
  const stationIds = new Set(f.doc?.stations.map((s) => s.id) ?? []);
  for (const e of ledger.entries) {
    if (e.annotations.station !== undefined && !stationIds.has(e.annotations.station)) {
      warnings.push({ file: "orders/ledger.yaml", code: "annotation-unknown-station", message: `${e.id} names station ${e.annotations.station}, which the factory does not have; ignored` });
      delete e.annotations.station;
    }
  }
  const orders = loadOrders(dir, ledger.entries, ledger.asOf, warnings);
  const packs = loadPacks(dir, f.doc?.contextPacks ?? [], warnings);
  return {
    factoryId, now: now.toISOString(),
    factory: f.doc, factoryAsOf: f.asOf, operations: ops.doc, operationsAsOf: ops.asOf,
    view: v.view, viewSource: v.source, viewAsOf: v.asOf, orders, packs, warnings,
  };
}
