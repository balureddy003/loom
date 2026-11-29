export function toHarnessAction(toolName: string, input?: Record<string, unknown>): { action: string; target: string } | null;
export function buildPrompt(req: { phase: string; actor?: string; iteration: number; order?: unknown; packs?: { read: string[]; missing: string[] } }): string;
export const READ_TOOLS: string[];
export const WRITE_TOOLS: string[];
export function toolsFor(phase: string): string[];
export function parseClaudeResult(json: unknown, opts: { phase: string; unitUsd?: number }): { summary: string; costUnits: number; verdict?: "accept" | "reject" };
