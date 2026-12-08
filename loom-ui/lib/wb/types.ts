// Workbench types. Five state slices, kept apart on purpose:
//   Workspace (what is on screen) · Prefs (how this person likes it) · Domain (the work and its facts)
//   Runtime (agent execution) · Policy (who may do what; the only authority).

export type RoleId = "owner" | "cto" | "pm" | "ea" | "sa" | "dev" | "qa" | "sec" | "plat";

export type Action =
  | "ask" | "explore" | "context.confirm" | "plan.create" | "plan.approve" | "execute"
  | "agent.control" | "code.review" | "verify.run" | "delivery.approve" | "remember"
  | "extension.manage" | "layout.org"
  | "factory.assess" | "factory.plan" | "factory.provision" | "factory.commission" | "factory.accept"
  | "knowledge.ingest" | "knowledge.edit" | "knowledge.review" | "knowledge.restricted"
  | "estate.discover" | "req.edit" | "req.approve" | "arch.edit" | "arch.review" | "release.prepare" | "release.prod" | "ops.act" | "ops.approve" | "evolve.approve" | "policy.edit" | "factory.switch";

export type ViewId = string; // core views plus any view an extension contributes

export type EvState = "not-evaluated" | "running" | "passed" | "failed" | "blocked" | "needs-review" | "approved";

export type FactState = "observed" | "inferred" | "confirmed";
export interface Fact { source: string; updated: string; confidence: number; state: FactState; note?: string }

export type NodeKind = "capability" | "app" | "service" | "api" | "event" | "module" | "datastore" | "test" | "decision" | "runtime";
export interface MapNode { id: string; kind: NodeKind; label: string; sub: string; x: number; y: number; fact: Fact; external?: boolean }
export interface MapEdge { from: string; to: string; label: string; fact: Fact }

export interface LayoutDef {
  id: string; name: string; level: "organisation" | "factory" | "team" | "individual";
  rightOpen?: boolean; rightTabs?: string[]; defaultView?: ViewId; pinned?: string[]; navMore?: boolean;
}

export type TaskState = "queued" | "running" | "claimed" | "verified" | "failed" | "blocked" | "cancelled";
export interface PlanTask { id: string; title: string; agent: string; estimate: string; state: TaskState }
export interface Plan {
  problem: string;
  requirements: { id: string; text: string; on: boolean }[];
  assumptions: { id: string; text: string; confirmed: boolean; factRef?: string }[];
  solution: string;
  architectureImpact: string[];
  dependencies: string[];
  tasks: PlanTask[];
  risks: { id: string; text: string; level: "low" | "medium" | "high"; mitigation: string }[];
  estimate: { low: number; high: number; ceiling: number; confidence: string };
  acceptance: { id: string; text: string; on: boolean }[];
  verification: string[];
}

export type EventKind = "activity" | "claim" | "verified" | "blocker" | "approval" | "human" | "coordination";
export interface TimelineEvent { id: number; at: string; agent: string; kind: EventKind; text: string; task?: string; evidence?: string }
export interface PendingApproval { id: string; agent: string; action: string; why: string; risk: string }

export interface Evidence {
  id: string; label: string; group: string; state: EvState; required: boolean;
  source: "system" | "human" | "agent"; summary: string; log: string[];
}

export interface DiffLine { t: "ctx" | "add" | "del"; text: string }
export interface DiffFile { path: string; added: number; removed: number; note: string; lines: DiffLine[] }

export interface Decision { id: string; title: string; why: string; by: string; at: string; recorded: boolean }

export interface Message {
  id: number; from: "user" | "loom" | "agent" | "system"; who: string; text: string; tone?: "error" | "blocked" | "ok";
  links?: { label: string; view?: ViewId; send?: string }[]; steps?: { label: string; done: boolean }[];
}

export interface AgentDef {
  id: string; name: string; role: string; objective: string; tools: string[]; reads: string[];
  denied: string[]; autonomy: string;
}

export interface ExtensionManifest {
  id: string; name: string; version: string; publisher: string; blurb: string;
  capabilities: string[]; permissions: string[]; regions: ("centre" | "right" | "bar")[];
  config: { key: string; label: string; value: string }[];
  contributes: { views?: { id: string; label: string; component: string }[]; panels?: { id: string; label: string; component: string }[]; commands?: { id: string; label: string; run: string }[]; agents?: string[] };
  orgApproved: boolean; // set by organisation policy, not by the extension
}
