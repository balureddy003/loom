export interface GateToolInfo { name: string; pinned: string; actual: string | null }
export interface GateCommandResult { ok: boolean; evidence: string; tool?: GateToolInfo }
export function argvOf(command: unknown): string[] | null;
export function toolProblems(gate: { id: string; tool?: unknown }): string[];
export function checkTool(gate: { id: string; tool?: unknown }, options?: { cwd?: string; env?: Record<string, string> }): Promise<{ ok: boolean; tool?: GateToolInfo; evidence: string }>;
export function runGateCommand(gate: { id: string; command?: unknown; tool?: unknown }, options?: { cwd?: string; env?: Record<string, string>; timeout?: number }): Promise<GateCommandResult>;
