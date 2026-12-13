export type Prov = "observed" | "inferred" | "declared" | "verified";
export type Profile = "greenfield" | "brownfield" | "heritage";
export type Mode = "assisted" | "supervised" | "policy" | "continuous";
export type Phase = "introduced" | "discovering" | "discovered" | "provisioning" | "provisioned" | "commissioning" | "commissioned";

export interface Fact { id: string; kind: "component" | "dependency" | "contract" | "build" | "test" | "risk" | "doc" | "learned"; text: string; prov: Prov; confidence: number; source: string; verifiedBy?: string }
export interface Unknown { id: string; text: string; resolution?: string }
export interface Repo { id: string; name: string; summary: string; profile: Profile; profileConfirmed: boolean; inScope: boolean; owner: string }
export interface Foundation { id: string; profile: Profile; label: string; outcome: string; hard: boolean; ready: boolean }
export interface Scenario { id: string; label: string; result: "pending" | "running" | "pass" | "fail"; note?: string }

export type CapId = "read-repo" | "create-branch" | "modify-source" | "modify-tests" | "change-deps" | "deploy-dev" | "deploy-staging" | "deploy-prod";
export interface CapDef { id: CapId; label: string; needs: string[]; defaultMode: Mode; defaultOn: boolean; offered: boolean; why?: string }
export interface Grant { cap: CapId; mode: Mode; scope: string; revoked: boolean }

export interface CommissioningRecord {
  id: string; configVersion: number; acceptedBy: string; scenariosPassed: number;
  limitations: string[]; revalidate: string; capabilities: string[];
}

export type WorkStage = "intake" | "planned" | "approved" | "executing" | "verification-failed" | "in-review" | "accepted" | "declined";
export interface Evidence { id: string; label: string; source: "agent-claim" | "independent"; status: "pass" | "fail" | "pending"; detail: string }
export interface Plan {
  impact: string[]; tasks: { text: string; role: string }[]; gates: string[]; options: string[];
  humanDays: [number, number]; agentUnits: [number, number]; ceiling: number; confidence: string; basis: string;
}
export interface Receipt { id: string; acceptedBy: string; digest: string; note: string }
export interface WorkFollowup { id: string; kind: "incident" | "evolution"; title: string; source: string; criteria: string[] }
export interface WorkItem {
  id: string; title: string; outcome: string; criteria: string[]; risk: "low" | "medium" | "high"; stage: WorkStage;
  outcomeOrder?: import("./outcome").Outcome;
  previousEvidence?: Evidence[];
  plan?: Plan; spent: number; reserved: number; loops: number; evidence: Evidence[];
  actual?: { humanDays: number; agentUnits: number; loops: number }; receipt?: Receipt; followups?: WorkFollowup[];
}
export interface AuditEvent { n: number; actor: string; kind: "human" | "agent" | "engine"; text: string }
export type Today = "real" | "partial" | "none";
