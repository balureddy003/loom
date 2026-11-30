export interface GateDefinition {
  id: string;
  [key: string]: unknown;
}

export interface GateCheckResult {
  ok: boolean;
  evidence: string;
}

export type GateSpec =
  | { kind: "command"; command: string[] }
  | { kind: "check"; check: (root: string, env?: Record<string, string>) => GateCheckResult }
  | { kind: "tree"; check: (root: string, env?: Record<string, string>) => GateCheckResult }
  | { kind: "json"; check: (input: Record<string, unknown>, env?: Record<string, string>) => GateCheckResult };

export interface GateFixtureVerdict { ok: boolean; evidence: string }

export interface GateProofResult {
  id: string;
  kind: string;
  baseline: string;
  bad: string;
  heldOut: string;
  evidence?: string;
  path?: string;
}

export interface GateProof {
  ok: boolean;
  gates: GateProofResult[];
  failures: string[];
  heldOut: string | null;
}

export interface GateFinding {
  kind: string;
  path: string;
  line: number;
  message: string;
}

export interface GateLintVerdict {
  ok: boolean;
  findings: GateFinding[];
}

export const GATE_CHECKS: Record<string, GateSpec>;
export function loadGateDefinitions(options: { root: string; factoryId?: string }): GateDefinition[];
export function checkFrontmatter(root: string): GateCheckResult;
export function checkLinks(root: string): GateCheckResult;
export function checkDocsLint(root: string): GateCheckResult;
export function checkWipLimit(root: string): GateCheckResult;
export function lintGateDiff(diff: string, options?: { protectedPaths?: readonly string[] }): GateLintVerdict;
export function proveGates(options?: {
  root?: string;
  factoryId?: string;
  ref?: string;
  heldOut?: string | null;
  keep?: boolean;
  fixtureRoot?: string | null;
  checks?: Record<string, GateSpec>;
}): Promise<GateProof>;
export function formatProof(proof: GateProof): string;
export function evaluateGateFixture(input: { gateId: string; fixture: string; checks?: Record<string, GateSpec> }): Promise<GateFixtureVerdict>;
