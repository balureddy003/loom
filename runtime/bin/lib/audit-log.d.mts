export class AuditLogError extends Error {
  readonly code: string;
  constructor(message: string, code?: string);
}
export function canonicalJson(value: unknown): string;
export function digestValue(value: unknown): string;
export function shortRef(hash: string): string;
export function redactSecrets(value: unknown): unknown;
export function sealRecord<T extends Record<string, unknown>>(record: T): T & { hash: string };
export function appendAuditRecord(path: string, entry: Record<string, unknown>): Record<string, unknown>;
export interface AuditVerifyResult {
  ok: boolean;
  file: string;
  lines?: number;
  legacy?: number;
  warnings?: string[];
  line?: number;
  reason?: string;
}
export function verifyAuditText(text: string, file?: string): AuditVerifyResult;
export function verifyAuditJson(text: string, file?: string): AuditVerifyResult;
export function verifyAuditFile(path: string): AuditVerifyResult;
export function findAuditFiles(target: string): string[];
export function verifyAudit(target: string): { ok: boolean; files: AuditVerifyResult[]; error: AuditVerifyResult | null };
