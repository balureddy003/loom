export interface EvalCase {
  id: string;
  kind: "cedar" | "gate" | "loop" | "cost-event" | "context";
  [key: string]: unknown;
}

export interface EvalResult {
  case: string;
  kind: string;
  repeat: number;
  result: Record<string, unknown>;
  pass: boolean;
}

export interface EvalSummary { type: "summary"; ok: boolean; cases: number; failed: number; baseline: string }
export interface EvalBaselineLine { type: "baseline"; path: string; cases: number }

export interface EvalRunResult {
  ok: boolean;
  cases: number;
  baseline: string;
  failures: string[];
  lines: Array<EvalResult | EvalSummary | EvalBaselineLine>;
}

export class EvalError extends Error {}
export function redact(value: unknown): unknown;
export function runEval(input?: { root?: string; casesPath?: string | null; baselinePath?: string | null; repeat?: number; updateBaseline?: boolean; policy?: string | null; contextRoot?: string | null; onlyKinds?: string[] | null }): Promise<EvalRunResult>;
