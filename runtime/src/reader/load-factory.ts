import { join } from "node:path";
import { readYaml } from "./fs-util.js";
import type { FactoryDoc, OperationsDoc, Warning } from "./types.js";
import { isRec, num, recList, str, strList } from "./util.js";
import { validators } from "./validate.js";

export interface Loaded<T> {
  doc: T | null;
  asOf: string | null;
}

export function loadFactory(factoryDir: string, warnings: Warning[]): Loaded<FactoryDoc> {
  const file = "factory.yaml";
  const r = readYaml(join(factoryDir, file));
  if (!r.ok) {
    warnings.push({ file, code: r.reason === "missing" ? "factory-missing" : "factory-unreadable", message: r.message });
    return { doc: null, asOf: null };
  }
  if (!isRec(r.value)) {
    warnings.push({ file, code: "factory-invalid", message: "factory.yaml is not a mapping" });
    return { doc: null, asOf: r.asOf };
  }
  for (const m of validators().factory(r.value)) warnings.push({ file, code: "factory-schema", message: m });
  const d = r.value;
  const doc: FactoryDoc = {
    id: str(d.id) ?? "",
    name: str(d.name),
    version: str(d.version),
    summary: str(d.summary),
    productionMode: str(d.productionMode),
    stations: recList(d.stations)
      .filter((s) => typeof s.id === "string")
      .map((s) => ({
        id: String(s.id),
        name: str(s.name) ?? String(s.id),
        workCenter: str(s.workCenter),
        loop: str(s.loop),
        gates: strList(s.gates),
      })),
    workCenters: recList(d.workCenters)
      .filter((w) => typeof w.id === "string")
      .map((w) => ({ id: String(w.id), kind: str(w.kind), adapter: str(w.adapter), capacityPerWeek: num(w.capacityPerWeek) })),
    routing: recList(d.routing)
      .filter((e) => typeof e.from === "string" && typeof e.to === "string")
      .map((e) => ({ from: String(e.from), to: String(e.to), when: str(e.when) })),
    contextPacks: strList(d.contextPacks),
  };
  return { doc, asOf: r.asOf };
}

export function loadOperations(factoryDir: string, warnings: Warning[]): Loaded<OperationsDoc> {
  const file = "operations.yaml";
  const r = readYaml(join(factoryDir, file));
  if (!r.ok) {
    warnings.push({ file, code: r.reason === "missing" ? "operations-missing" : "operations-unreadable", message: r.message });
    return { doc: null, asOf: null };
  }
  if (!isRec(r.value)) {
    warnings.push({ file, code: "operations-invalid", message: "operations.yaml is not a mapping" });
    return { doc: null, asOf: r.asOf };
  }
  const d = r.value;
  const wip = isRec(d.wipLimits) ? d.wipLimits : {};
  const per: Record<string, number> = {};
  if (isRec(wip.perStation)) {
    for (const [k, v] of Object.entries(wip.perStation)) if (num(v) !== null) per[k] = v as number;
  }
  return {
    asOf: r.asOf,
    doc: {
      lifecycleState: isRec(d.lifecycle) ? str(d.lifecycle.state) : null,
      totalInProgressOrders: num(wip.totalInProgressOrders),
      perStation: per,
      openPrsPerWorkCenter: num(wip.openPrsPerWorkCenter),
      unit: isRec(d.economics) ? str(d.economics.unit) : null,
    },
  };
}
