export interface ContextPackRow {
  id: string;
  version: string;
  file: string;
  due: string | null;
  dueSource: "reviewBy" | "derived" | "unknown";
  lines: number;
}
export interface ContextCheckReport {
  ok: boolean;
  factory: string;
  contextRoot: string;
  checkedAt: string;
  packs: ContextPackRow[];
  problems: string[];
  warnings: string[];
}
export interface ContextLintReport {
  ok: boolean;
  changed: string[];
  problems: string[];
  warnings: string[];
}
export interface AblationLine { line: number; status: string; text: string }
export interface AblationReport {
  ok: boolean;
  measured: boolean;
  status: "MEASURED" | "UNMEASURED";
  reason?: string;
  cases?: number;
  packs: Array<{ id: string; lines: AblationLine[] }>;
  summary?: { effect: number; inert: number; error: number };
}
export function checkContext(input?: { root?: string; factory?: string; contextRoot?: string | null; now?: Date | string; requireIndex?: boolean }): ContextCheckReport;
export function lintContext(input?: { root?: string; factory?: string; contextRoot?: string | null; base?: string; diffFile?: string | null }): ContextLintReport;
export function ablateContext(input?: { root?: string; factory?: string; contextRoot?: string | null; casesPath?: string | null; baselinePath?: string | null; packIds?: string[] | null }): Promise<AblationReport>;