import type { Outcome, OutcomeAction, OutcomeRole } from "./outcome";

export const PILOT_WORKFLOWS = {
  onboarding: { label: "Customer onboarding", stages: ["Assign", "Submit", "Verify and accept"], checkpoint: null },
  continuity: { label: "Software continuity", stages: ["Approve recovery baseline", "Assign", "Submit", "Verify and accept"],
    checkpoint: "Name the recovery baseline or runbook that the operator should test against." },
} as const;
export type PilotTemplate = keyof typeof PILOT_WORKFLOWS;
export type PilotRole = OutcomeRole | "customer";
export type PilotTemplateRevision = {
  id: string; version: number; base: PilotTemplate; label: string; station: string;
  criteria: string[]; ceiling: number; customerSignOff: boolean; publishedAt: string;
};
export const templateNameKey = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

export function templateOptionLabel(template: PilotTemplateRevision, catalog: PilotTemplateRevision[]): string {
  const duplicate = catalog.some(other => other.id !== template.id && templateNameKey(other.label) === templateNameKey(template.label));
  return `${template.label} · v${template.version}${duplicate ? ` · ${template.id.slice(0, 8)}` : ""}`;
}

export type CustomerDecision = {
  revision: number; packetDigest: string; approved: boolean; note: string; actor: string; at: string;
};
export type Baseline = { revision: number; reference: string; approvedBy: string; at: string };

export type LedgerEntry = { revision: number; units: number; source: string; recordedBy: string; at: string };
export type PilotEvent = { actor: string; message: string; at: string };
export type SignedReceipt = { algorithm: "Ed25519"; publicKey: string; payload: string; signature: string };

export type PilotView = {
  version: number; order: Outcome; role: PilotRole; name: string;
  template?: PilotTemplateRevision; customerDecisions: CustomerDecision[];
  signerFingerprint: string; baselines: Baseline[]; ledger: LedgerEntry[]; history: PilotEvent[]; signedReceipt?: SignedReceipt;
};
export type PilotIntent =
  | { kind: "customer"; revision: number; packetDigest: string; approved: boolean; note: string }
  | { kind: "order"; action: OutcomeAction }
  | { kind: "baseline"; reference: string }
  | { kind: "ledger"; revision: number; amount: number; source: string };
