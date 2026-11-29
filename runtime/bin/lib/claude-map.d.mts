export function toHarnessAction(toolName: string, input?: Record<string, unknown>, repoRoot?: string): { action: string; target: string; tree?: boolean } | null;
export function buildPrompt(req: { phase: string; actor?: string; iteration: number; order?: unknown; packs?: { read: string[]; missing: string[] }; history?: { phase: string; summary?: string; detail?: string; verdict?: string }[] }): string;
export const READ_TOOLS: string[];
export const WRITE_TOOLS: string[];
export function toolsFor(phase: string): string[];
export function parseClaudeResult(json: unknown, opts: { phase: string; unitUsd?: number; blocked?: unknown[] }): { summary: string; detail: string; costUnits: number; verdict?: "accept" | "reject"; blocked?: unknown[] };
export function classifyBlocked(entries: { tool?: string; action?: string | null; target?: string; decision: string; reason: string }[], phase: string): { tool?: string; action?: string | null; target?: string; decision: string; reason: string }[];
