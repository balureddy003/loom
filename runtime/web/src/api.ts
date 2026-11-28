// Typed GETs against the local API. Only same-origin GET is allowed by the page's CSP (connect-src 'self').
export type Source = "file" | "derived" | "annotation" | "unknown";
export type Lamp = "idle" | "go" | "warn" | "stop";
export type CostLevel = "ok" | "warn" | "over";

export interface Labeled<T> {
  value: T | null;
  source: Source;
  asOf: string | null;
  estimated: boolean;
}
export interface Warning {
  file: string;
  code: string;
  message: string;
}
export interface Meta {
  apiVersion: string;
  factory: string;
  asOf: string;
  warnings: Warning[];
}
export interface Cost {
  ceiling: Labeled<number>;
  actual: Labeled<number>;
  ratio: Labeled<number>;
  level: Labeled<CostLevel>;
}
export interface OrderSummary {
  id: string;
  title: Labeled<string>;
  state: Labeled<string>;
  station: Labeled<string>;
  bin: string | null;
  waitingFor: Labeled<string>;
  summary: Labeled<string>;
  cost: Cost;
  dependsOn: string[];
  loop: string | null;
}
export interface Gate {
  index: number;
  text: string;
  status: "open" | "met" | "failed";
  evidence: string | null;
  source: Source;
}
export interface OrderDetail extends OrderSummary {
  outcome: Labeled<string>;
  gates: Gate[];
  needsHuman: Labeled<unknown[]>;
  history: Labeled<unknown[]>;
  billOfContext: { pack: string; version: string }[];
  slaNote: string | null;
  buyerSignoff: boolean | null;
}
export interface FloorStation {
  id: string;
  name: string;
  index: number;
  workCenter: string | null;
  workerKind: "agent" | "human" | null;
  limit: Labeled<number>;
  count: number;
  orderIds: string[];
  over: boolean | null;
  lamp: Labeled<Lamp>;
  qualityGate: boolean;
  gates: string[];
}
export interface Bin {
  id: string;
  label: string;
  count: number;
  orderIds: string[];
}
export interface WipStation {
  id: string;
  count: number;
  limit: Labeled<number>;
  over: boolean | null;
}
export interface Wip {
  total: { count: number; limit: Labeled<number>; over: boolean | null };
  stations: WipStation[];
  anyBreach: boolean;
}
export interface FloorResponse {
  meta: Meta;
  view: {
    source: "file" | "derived";
    asOf: string | null;
    modes: { now: boolean; replay: boolean | string; sample: boolean; whatIf: boolean };
  };
  stations: FloorStation[];
  bins: Bin[];
  unplaced: { count: number; orderIds: string[] };
  wip: Wip;
}
export interface OrdersResponse {
  meta: Meta;
  orders: OrderSummary[];
}
export interface CostResponse {
  meta: Meta;
  orders: { id: string; title: Labeled<string>; cost: Cost }[];
  totals: Record<string, Labeled<number>>;
}
export interface NeedsResponse {
  meta: Meta;
  items: { kind: string; orderId: string | null; stationId: string | null; what: string; why: string; source: Source }[];
}
export interface FactoryResponse {
  meta: Meta;
  id: string;
  name: string;
  version: string;
  summary: string;
  productionMode: string;
  lifecycleState: Labeled<string>;
  stations: { id: string; name: string; workCenter: string | null; gates: string[] }[];
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { method: "GET", headers: { accept: "application/json" }, credentials: "omit" });
  if (!res.ok) throw new Error("GET " + path + " failed with status " + res.status);
  return (await res.json()) as T;
}

export const loadFloor = (): Promise<FloorResponse> => get<FloorResponse>("/api/v1/floor");
export const loadOrders = (): Promise<OrdersResponse> => get<OrdersResponse>("/api/v1/orders");
export const loadCost = (): Promise<CostResponse> => get<CostResponse>("/api/v1/cost");
export const loadNeeds = (): Promise<NeedsResponse> => get<NeedsResponse>("/api/v1/needs");
export const loadFactory = (): Promise<FactoryResponse> => get<FactoryResponse>("/api/v1/factory");
export const loadOrder = (id: string): Promise<{ order: OrderDetail }> =>
  get<{ order: OrderDetail }>("/api/v1/orders/" + encodeURIComponent(id));
