// Internal model of what the reader found. Pure data; no behaviour.

export type Source = "file" | "derived" | "annotation" | "unknown";

export interface Provenance {
  source: Source;
  asOf: string | null;
  estimated: boolean;
}
export type Labeled<T> = Provenance & { value: T | null };

export interface Warning {
  file: string;
  code: string;
  message: string;
}

export interface Station {
  id: string;
  name: string;
  workCenter: string | null;
  loop: string | null;
  gates: string[];
}
export interface WorkCenter {
  id: string;
  kind: string | null;
  adapter: string | null;
  capacityPerWeek: number | null;
}
export interface FactoryDoc {
  id: string;
  name: string | null;
  version: string | null;
  summary: string | null;
  productionMode: string | null;
  stations: Station[];
  workCenters: WorkCenter[];
  routing: { from: string; to: string; when: string | null }[];
  contextPacks: string[];
}

export interface OperationsDoc {
  lifecycleState: string | null;
  totalInProgressOrders: number | null;
  perStation: Record<string, number>;
  openPrsPerWorkCenter: number | null;
  unit: string | null;
}

export interface BinDef {
  label: string;
  states: string[];
}
export interface ViewDoc {
  layout: "line";
  bins: Record<string, BinDef>;
  stateToStation: Record<string, string>;
  costWarnAt: number;
  qualityGate: string[] | null; // null: derive from gates
  modes: { now: boolean; replay: boolean | string; sample: boolean; whatIf: boolean };
  kpis: string[];
}

export interface Gate {
  index: number;
  status: "open" | "met" | "failed";
  evidence?: string;
}
export interface NeedsItem {
  what: string;
  why: string;
}
export interface HistoryItem {
  at: string;
  station: string;
  event: string;
  costUnits: number | null;
  estimated: boolean;
  flash?: boolean;
  hold?: boolean;
}
/** Optional ledger annotations. A key is present only when the ledger holds it. */
export interface Annotations {
  station?: string;
  waitingFor?: string | null;
  summary?: string;
  gates?: Gate[];
  needsHuman?: NeedsItem[];
  history?: HistoryItem[];
}

export interface OrderRecord {
  id: string;
  file: string | null;
  fileStatus: "ok" | "missing" | "invalid";
  title: string | null;
  state: string | null;
  dependsOn: string[];
  loop: string | null;
  slaNote: string | null;
  actuals: { costUnits: number | null; estimated: boolean } | null;
  annotations: Annotations;
  inLedger: boolean;
  ledgerAsOf: string | null;
  fileAsOf: string | null;
  outcome: string | null;
  acceptanceGates: string[];
  buyerSignoff: boolean | null;
  billOfContext: { pack: string; version: string }[];
  ceiling: number | null;
}

export interface PackRecord {
  id: string;
  file: string | null;
  fileStatus: "ok" | "missing" | "invalid";
  title: string | null;
  owner: string | null;
  version: string | null;
  qualityScore: number | null;
  qualityEvaluatedAt: string | null;
  reviewedAt: string | null;
  maxAgeDays: number | null;
  fileAsOf: string | null;
}

export interface Snapshot {
  factoryId: string;
  now: string;
  factory: FactoryDoc | null;
  factoryAsOf: string | null;
  operations: OperationsDoc | null;
  operationsAsOf: string | null;
  view: ViewDoc;
  viewSource: "file" | "derived";
  viewAsOf: string | null;
  orders: OrderRecord[];
  packs: PackRecord[];
  warnings: Warning[];
}
