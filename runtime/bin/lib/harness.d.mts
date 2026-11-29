export interface CompiledHarness { staticPolicies: Record<string, string>; rules: { effect: string; action: string; match: string; reason?: string }[] }
export interface HarnessDecision { decision: "allow" | "deny" | "ask"; reason: string; rule: number | null }
export class HarnessError extends Error { problems: string[] }
export function compileHarness(doc: unknown): CompiledHarness;
export function loadHarness(file: string): CompiledHarness;
export function check(compiled: CompiledHarness, input: { action: string; target: string; repoRoot?: string; protect?: string[]; tree?: boolean }): HarnessDecision;
export function protectedPaths(policyFile: string, repoRoot: string): string[];
