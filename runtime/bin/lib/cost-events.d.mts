export interface CostEventRecord {
  kind: "CostEvent";
  specVersion: string;
  id: string;
  ts: string;
  factory: string;
  order?: string;
  phase?: string;
  amount: number;
  currency: string;
  status?: "reserved" | "settled" | "released";
  reservationId?: string;
  [key: string]: unknown;
}
export class CostEventError extends Error {
  constructor(problems: string | string[]);
  readonly problems: string[];
}
export function costEventPath(root: string, factoryId: string): string;
export function readCostEvents(root: string, factoryId: string): CostEventRecord[];
export function validateCostEvent(event: object): { ok: boolean; problems: string[] };
export function heldCostUnits(root: string, factoryId: string, orderId: string): number;
export function settledCostUnits(root: string, factoryId: string, orderId: string): number;
export function appendCostEvent(root: string, factoryId: string, event: CostEventRecord): CostEventRecord;
export function reserveCost(input: { root: string; factoryId: string; order: object; phase: string; iteration: number; agent?: string; amount: number; now: () => Date }): CostEventRecord;
export function settleCost(input: { root: string; factoryId: string; order: object; phase: string; iteration: number; agent?: string; reservationId: string; actual: number; now: () => Date; source?: string }): CostEventRecord;
export function releaseCost(input: { root: string; factoryId: string; order: object; phase: string; iteration: number; agent?: string; reservationId: string; now: () => Date }): CostEventRecord;
