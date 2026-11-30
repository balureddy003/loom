export interface WrittenPath {
  /** Absolute path. Undo: `git restore -- <path>` for "modified"; for "created" the file is new, so delete it (`git clean -f -- <path>`). */
  path: string;
  change: "created" | "modified";
}
export const COST_SOURCES: string[];
export const PACK_SOURCE_TYPES: string[];
export const SENSITIVITIES: string[];
export const MAX_COST_UNITS: number;
export const TRANSITIONS: Record<string, string[]>;
type Now = () => Date;
export function createOrderAudited(input: import("./workspace.mjs").NewOrderInput & { now?: Now }): { id: string; file: string; path: string; paths: WrittenPath[] };
export function createPack(input: { root: string; factoryId: string; id?: unknown; title?: unknown; owner?: unknown; source?: unknown; now?: Now; templatesDir?: string }): { id: string; file: string; path: string; paths: WrittenPath[] };
export function recordCost(input: { root: string; factoryId: string; id?: unknown; units?: unknown; source?: unknown; note?: unknown; now?: Now; via?: string }): { id: string; costUnits: number; estimated: boolean; source: string; ceiling: number | null; over: boolean; paths: WrittenPath[] };
export function setOrderState(input: { root: string; factoryId: string; id?: unknown; to?: unknown; override?: unknown; now?: Now; via?: string; needsHuman?: boolean; exceptionCard?: string }): { id: string; from: string; state: string; overridden: boolean; overrideIgnored: boolean; warnings: string[]; paths: WrittenPath[] };
export function assertReceiptWritable(input: { root: string; factoryId: string; receiptKey?: string | null }): void;
export function recordAcceptance(input: { root: string; factoryId: string; id?: unknown; by?: unknown; now?: Now; receiptKey?: string | null; model?: string | null }): { receipt: Record<string, unknown>; path: string; warnings: string[]; signed: boolean; receiptFile: string | null; statementFile: string | null; receiptId: string | null; signedKeyid: string | null };
