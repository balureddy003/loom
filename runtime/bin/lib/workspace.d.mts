export const TEMPLATES_DIR: string;
export const WORKSPACE_DIR: string;
export const FACTORY_ID: RegExp;
export class WorkspaceError extends Error {
  code: string;
  problems: string[];
  constructor(problems: string[], code?: string);
}
export const testHooks: { afterOrderFile: (() => void) | null };
export interface OrderRow {
  id: string;
  title: string;
  state: string;
  costUnits: number | null;
  estimated: boolean;
  ceiling: number | null;
  over: boolean;
  fileStatus: "ok" | "missing" | "invalid";
}
export interface OrderDetail {
  id: string;
  title: string;
  state: string;
  file: string;
  fileStatus: "ok" | "missing" | "invalid";
  problems: string[];
  dependsOn: string[];
  loop: string | null;
  costUnits: number | null;
  estimated: boolean;
  outcome: string | null;
  acceptanceGates: string[];
  price: { amount: number; currency: string } | null;
  costCeiling: { amount: number; currency: string } | null;
  billOfContext: { pack: string; version: string }[];
  orderStatus: string | null;
}
export interface NewOrderInput {
  root: string;
  factoryId: string;
  title?: string;
  outcome?: string;
  gates?: string[];
  price?: number | string;
  costCeiling?: number | string;
  currency?: string;
  dependsOn?: string[];
  catalogItem?: string;
  loop?: string;
  context?: string[];
  sla?: number;
  warrantyDays?: number;
  warrantyRemedy?: string;
}
export function initWorkspace(options: { dir: string; template?: string; id?: string; params?: Record<string, string | number | boolean>; templatesDir?: string }): { root: string; factoryId: string; files: string[] };
export function listFactories(root: string): string[];
export function listOrders(options: { root: string; factoryId: string }): { orders: OrderRow[]; warnings: string[] };
export function showOrder(options: { root: string; factoryId: string; id: string }): OrderDetail;
export function createOrder(input: NewOrderInput): { id: string; file: string; path: string; warnings: string[] };
export function editLedger<T>(root: string, factoryId: string, mutate: (doc: unknown, data: unknown, dir: string) => T): T;
export function withFactoryLock<T>(root: string, factoryId: string, fn: () => T): T;
