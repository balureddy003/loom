import { join } from "node:path";
import { readYaml } from "./fs-util.js";
import type { Annotations, Warning } from "./types.js";
import { isRec, num, str, strList } from "./util.js";
import { validators } from "./validate.js";

export interface LedgerEntry {
  id: string;
  file: string | null;
  title: string | null;
  state: string | null;
  dependsOn: string[];
  loop: string | null;
  slaNote: string | null;
  actuals: { costUnits: number | null; estimated: boolean } | null;
  annotations: Annotations;
}
export interface LedgerResult {
  entries: LedgerEntry[];
  asOf: string | null;
}

const ANNOTATION_KEYS = ["station", "waitingFor", "summary", "gates", "needsHuman", "history"] as const;

export function loadLedger(factoryDir: string, warnings: Warning[]): LedgerResult {
  const file = "orders/ledger.yaml";
  const r = readYaml(join(factoryDir, file));
  if (!r.ok) {
    warnings.push({ file, code: r.reason === "missing" ? "ledger-missing" : "ledger-unreadable", message: r.message });
    return { entries: [], asOf: null };
  }
  if (!isRec(r.value) || !Array.isArray(r.value.orders)) {
    warnings.push({ file, code: "ledger-invalid", message: "ledger has no orders list" });
    return { entries: [], asOf: r.asOf };
  }
  const check = validators();
  const entries: LedgerEntry[] = [];
  const seen = new Set<string>();
  r.value.orders.forEach((raw: unknown, i: number) => {
    if (!isRec(raw) || typeof raw.id !== "string") {
      warnings.push({ file, code: "ledger-entry-invalid", message: `orders[${i}] has no id` });
      return;
    }
    const id = raw.id;
    if (seen.has(id)) {
      warnings.push({ file, code: "ledger-duplicate-id", message: `${id} appears more than once; the first is used` });
      return;
    }
    seen.add(id);
    const errs = check.ledgerEntry(raw);
    const entry: Record<string, unknown> = { ...raw };
    if (errs.length) {
      for (const m of errs) warnings.push({ file, code: "ledger-entry-schema", message: `${id}: ${m}; its annotations are ignored` });
      for (const k of ANNOTATION_KEYS) delete entry[k];
    }
    const ann: Annotations = {};
    if (typeof entry.station === "string") ann.station = entry.station;
    if ("waitingFor" in entry && (entry.waitingFor === null || typeof entry.waitingFor === "string")) ann.waitingFor = entry.waitingFor as string | null;
    if (typeof entry.summary === "string") ann.summary = entry.summary;
    if (Array.isArray(entry.gates)) ann.gates = entry.gates as Annotations["gates"] & object;
    if (Array.isArray(entry.needsHuman)) ann.needsHuman = entry.needsHuman as Annotations["needsHuman"] & object;
    if (Array.isArray(entry.history)) ann.history = entry.history as Annotations["history"] & object;
    const act = isRec(entry.actuals) ? entry.actuals : null;
    entries.push({
      id,
      file: str(entry.file),
      title: str(entry.title),
      state: str(entry.state),
      dependsOn: strList(entry.dependsOn),
      loop: str(entry.loop),
      slaNote: str(entry.slaNote),
      // Missing estimated flag: treated as an estimate. An unlabelled number is not asserted as measured.
      actuals: act ? { costUnits: num(act.costUnits), estimated: act.estimated === false ? false : true } : null,
      annotations: ann,
    });
  });
  return { entries, asOf: r.asOf };
}
