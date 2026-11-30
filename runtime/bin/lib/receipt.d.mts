/* eslint-disable @typescript-eslint/no-explicit-any -- the runtime is plain JS; these declarations keep tests typed where it matters. */
export class ReceiptError extends Error {
  code: string;
  check?: string;
  checks?: Array<{ name: string; ok: boolean; detail?: string }>;
}
export const PAYLOAD_TYPE: string;
export const RECEIPT_PREDICATE: string;
export const CHECKPOINT_PREDICATE: string;
export interface TrustKey { keyid: string; algorithm: string; publicKey: string; owner: string; validFrom: string; validUntil: string; revokedAt?: string; }
export interface Trust { kind: string; specVersion: string; factory: string; keys: TrustKey[]; path?: string; }
export interface ReceiptEnvelope { payloadType: string; payload: string; signatures: Array<{ keyid: string; sig: string }>; }
export interface BuiltReceipt { statement: any; orderRel: string; repository: string; commit: string; artifactDigest: string; }
export function pae(payloadType: string, payload: Buffer): Buffer;
export function generateReceiptKey(): { privateKeyPem: string; publicKey: string; keyid: string };
export function writePrivateKey(input: { out: string; repoRoot?: string; now?: Date }): { path: string; keyid: string; publicKey: string };
export function loadPrivateKey(path: string, opts?: { repoRoot?: string }): { key: unknown; publicKey: string; keyid: string; path: string; pem: string };
export function parseTrust(text: string): Trust;
export function loadTrust(input: { path: string } | string): Trust;
export function usableKeys(trust: Trust, at: string): TrustKey[];
export function signStatement(statement: unknown, keyPem: string): ReceiptEnvelope;
export function verifyEnvelope(envelope: ReceiptEnvelope, trust: Trust): { signer: TrustKey; statement: any; payloadBytes: Buffer };
export function auditState(text: string): { head: string | null; length: number };
export function buildReceiptStatement(args: any): BuiltReceipt;
export function createCheckpoint(args: { fdir: string; head: string | null; length: number; at: string; keyPem: string }): { path: string; digest: string; checkpoint: { path: string; digest: string; at: string } } | null;
export function emitReceipt(args: { fdir: string; statement: any; keyPem?: string | null; label: string }): { signed: boolean; path: string; envelope?: ReceiptEnvelope; statement?: any; warnings: string[] };
export function ensureReceiptDirs(fdir: string, opts?: { checkpoints?: boolean }): void;
export function verifyCheckpointFile(args: { path: string; trust: Trust; expected?: { head?: string | null; length?: number | null } | null }): { statement: any; path: string; at: string };
export function verifyReceipt(args: { receiptPath: string; trustPath: string; repo: string; auditPath?: string | null; checkpointPath?: string | null }): { ok: boolean; warnings: string[]; checks: Array<{ name: string; ok: boolean; detail?: string }>; statement: any; receipt?: any };
export function parseLegacyReceipts(text: string, file?: string): Array<Record<string, unknown>>;
export function listReceipts(target: string): Array<Record<string, unknown>>;
export function describeReceiptFile(path: string): Record<string, unknown>;
export function showReceipt(path: string): Record<string, unknown>;
export function repoRoot(path: string): string;
