import { join } from "node:path";
import { listFiles, readYaml } from "./fs-util.js";
import type { LedgerEntry } from "./load-ledger.js";
import type { OrderRecord, Warning } from "./types.js";
import { isRec, num, recList, str, strList } from "./util.js";
import { validators } from "./validate.js";

interface OrderFile {
  status: "ok" | "invalid";
  id: string | null;
  asOf: string | null;
  outcome: string | null;
  gates: string[];
  buyerSignoff: boolean | null;
  bill: { pack: string; version: string }[];
  ceiling: number | null;
}

function readOrderFile(factoryDir: string, name: string, warnings: Warning[]): OrderFile | "missing" {
  const rel = `orders/${name}`;
  const r = readYaml(join(factoryDir, rel));
  if (!r.ok) {
    if (r.reason === "missing") return "missing";
    warnings.push({ file: rel, code: "order-unreadable", message: r.message });
    return { status: "invalid", id: null, asOf: null, outcome: null, gates: [], buyerSignoff: null, bill: [], ceiling: null };
  }
  const bad: OrderFile = { status: "invalid", id: null, asOf: r.asOf, outcome: null, gates: [], buyerSignoff: null, bill: [], ceiling: null };
  if (!isRec(r.value)) {
    warnings.push({ file: rel, code: "order-invalid", message: "not a mapping" });
    return bad;
  }
  const errs = validators().order(r.value);
  if (errs.length) {
    for (const m of errs) warnings.push({ file: rel, code: "order-schema", message: m });
    return { ...bad, id: str(r.value.id) };
  }
  const d = r.value;
  const acc = isRec(d.acceptanceTest) ? d.acceptanceTest : {};
  return {
    status: "ok",
    id: str(d.id),
    asOf: r.asOf,
    outcome: str(d.outcome),
    gates: strList(acc.gates),
    buyerSignoff: typeof acc.buyerSignoff === "boolean" ? acc.buyerSignoff : null,
    bill: recList(d.billOfContext).map((b) => ({ pack: String(b.pack), version: String(b.version) })),
    ceiling: isRec(d.costCeiling) ? num(d.costCeiling.amount) : null,
  };
}

/** Merge ledger entries with order files. Ledger order is kept; unlisted order files are appended. */
export function loadOrders(factoryDir: string, entries: LedgerEntry[], ledgerAsOf: string | null, warnings: Warning[]): OrderRecord[] {
  const out: OrderRecord[] = [];
  const claimed = new Set<string>();
  for (const e of entries) {
    const of = e.file ? readOrderFile(factoryDir, e.file, warnings) : "missing";
    if (e.file) claimed.add(e.file);
    if (of === "missing") warnings.push({ file: e.file ? `orders/${e.file}` : "orders/ledger.yaml", code: "order-file-missing", message: `${e.id} has no readable order file` });
    const f = of === "missing" ? null : of;
    if (f?.id && f.id !== e.id) warnings.push({ file: `orders/${e.file}`, code: "order-id-mismatch", message: `ledger says ${e.id}, file says ${f.id}` });
    const gateCount = f?.gates.length ?? 0;
    for (const g of e.annotations.gates ?? []) {
      if (f && f.status === "ok" && g.index >= gateCount) {
        warnings.push({ file: "orders/ledger.yaml", code: "gate-index-out-of-range", message: `${e.id} gate index ${g.index} is out of range (${gateCount} gates)` });
      }
    }
    out.push({
      id: e.id,
      file: e.file,
      fileStatus: f === null ? "missing" : f.status,
      title: e.title,
      state: e.state,
      dependsOn: e.dependsOn,
      loop: e.loop,
      slaNote: e.slaNote,
      actuals: e.actuals,
      annotations: e.annotations,
      inLedger: true,
      ledgerAsOf,
      fileAsOf: f?.asOf ?? null,
      outcome: f?.outcome ?? null,
      acceptanceGates: f?.gates ?? [],
      buyerSignoff: f?.buyerSignoff ?? null,
      billOfContext: f?.bill ?? [],
      ceiling: f?.ceiling ?? null,
    });
  }
  const known = new Set(out.map((o) => o.id));
  for (const name of listFiles(join(factoryDir, "orders"), ".yaml")) {
    if (name === "ledger.yaml" || claimed.has(name)) continue;
    const f = readOrderFile(factoryDir, name, warnings);
    if (f === "missing") continue;
    const id = f.id ?? name.replace(/\.yaml$/, "");
    warnings.push({ file: `orders/${name}`, code: "order-not-in-ledger", message: `${id} is not listed in the ledger, so its state and title are unknown` });
    if (known.has(id)) continue;
    known.add(id);
    out.push({
      id, file: name, fileStatus: f.status, title: null, state: null, dependsOn: [], loop: null, slaNote: null, actuals: null,
      annotations: {}, inLedger: false, ledgerAsOf: null, fileAsOf: f.asOf, outcome: f.outcome, acceptanceGates: f.gates,
      buyerSignoff: f.buyerSignoff, billOfContext: f.bill, ceiling: f.ceiling,
    });
  }
  return out;
}
