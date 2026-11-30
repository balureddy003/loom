export interface Phase { name: string; actor?: string; contextPacks?: string[] }
export interface PhaseInput { phase: Phase; iteration: number; order: unknown; packs: { read: string[]; missing: string[] }; history: { iteration: number; phase: string; summary?: string; detail?: string; verdict?: string; gates?: unknown }[] }
export interface PhaseResult { summary: string; costUnits?: number; costSource?: string; verdict?: "accept" | "reject"; detail?: string; blocked?: unknown[]; actions?: { action: string; target: string }[] }
export type Executor = ((i: PhaseInput) => Promise<PhaseResult>) & { label?: string };
export interface GateResult { status: "pass" | "fail" | "manual"; evidence: string }
export type GateRunner = (i: { gate: string; order: unknown }) => Promise<GateResult>;
export type Plugin = (hooks: import("hookable").Hookable, ctx: { root: string; factoryId: string; id: string; now: () => Date }) => void;
export interface RunRecord { orderId: string; factoryId: string; loop: string; outcome: string; final: string; steps: { iteration: number; phase: string; costUnits: number; summary: string; verdict?: string }[]; gates: { gate: string; status: string; evidence: string }[]; failedGates: string[]; manualGates: string[]; blocked: unknown[]; totalCostUnits: number; protectedFiles: { root: string; checked: number; changed: string[] }; recordPath?: string; estimated: true; error?: string; needsHuman?: unknown[]; needsHumanState?: boolean; exceptionCard?: string; budget?: { ceiling: number; spent: number; held: number; estimate: number; left: number } }
export const DEFAULT_LOOP: unknown;
export const plugins: { harnessPlugin: (compiled: import("../harness.mjs").CompiledHarness, repoRoot?: string) => Plugin; createCostPlugin: (opts?: { estimateUnits?: number }) => Plugin; costPlugin: Plugin; statePlugin: Plugin; needsHumanPlugin: Plugin; exceptionCardPlugin: Plugin; runRecordPlugin: Plugin; DEFAULT_PLUGINS: Plugin[] };
export function runOrder(input: { root: string; factoryId: string; id: string; executor: Executor; gateRunner?: GateRunner; plugins?: Plugin[]; now?: () => Date; protectedPaths?: string[]; protectedRoot?: string; journal?: import("../journal.mjs").JournalStore }): Promise<RunRecord>;
export function resumeOrder(input: { root: string; factoryId: string; id: string; executor: Executor; gateRunner?: GateRunner; plugins?: Plugin[]; now?: () => Date; protectedPaths?: string[]; protectedRoot?: string; journal?: import("../journal.mjs").JournalStore }): Promise<RunRecord>;
export function stubExecutor(opts?: { acceptOn?: number; unitsPerPhase?: number }): Executor;
export function commandExecutor(opts: { file: string; args?: string[]; cwd?: string; timeoutMs?: number; env?: Record<string, string> }): Executor;
export function commandGateRunner(opts: { root: string; factoryId: string; cwd?: string }): GateRunner;
export { check, compileHarness, loadHarness } from "../harness.mjs";
