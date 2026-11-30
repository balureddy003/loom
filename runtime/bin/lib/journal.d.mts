export interface JournalPosition {
  order: string;
  iteration: number;
  step: string;
}

export interface JournalRecord extends JournalPosition {
  kind: "x-StepIntent" | "x-StepResult";
  idempotencyKey: string;
  factory?: string;
  runId?: string;
  inputDigest?: string;
  at?: string;
  result?: unknown;
  resultStep?: Record<string, unknown>;
  stop?: string | null;
  verdict?: string;
  [key: string]: unknown;
}

export interface JournalStore {
  readonly dir: string;
  readonly stepsPath: string;
  readonly snapshotPath: string;
  readSnapshot(): Record<string, unknown> | null;
  writeSnapshot(record: Record<string, unknown>): void;
  append(record: Record<string, unknown>): Record<string, unknown>;
  readSteps(): JournalRecord[];
  resultFor(idempotencyKey: string): JournalRecord | null;
  pendingFor(position: JournalPosition): JournalRecord | null;
  recordFor(position: JournalPosition): JournalRecord | null;
}

export function fileJournalStore(input: { root: string; factoryId: string; orderId: string }): JournalStore;
export function sealSnapshot(record: Record<string, unknown>): Record<string, unknown>;
export class JournalError extends Error {
  problems: string[];
}
