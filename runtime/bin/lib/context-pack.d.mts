export const PACK_ID: RegExp;
export const VERSION: RegExp;
export class ContextError extends Error {
  code: string;
  problems: string[];
  constructor(problems: string[], code?: string);
}
export interface PackText { data: Record<string, unknown>; body: string; frontmatter: string }
export interface PackFile extends PackText { file: string }
export interface ContextIndexEntry {
  id: string;
  path: string;
  version: string;
  summary: string;
  reviewBy?: string;
  expiresAt?: string;
  file: string;
}
export interface ContextIndex {
  exists: boolean;
  file: string;
  data: Record<string, unknown> | null;
  entries: ContextIndexEntry[];
}
export function parsePackText(text: string, label?: string): PackText;
export function readPackFile(file: string): PackFile;
export function entryPath(contextRoot: string, entry: { id?: string; path?: string }): string;
export function readContextIndex(contextRoot: string, options?: { require?: boolean }): ContextIndex;
export function packSummary(pack: PackFile, entry?: ContextIndexEntry | null): Record<string, unknown>;