export const EVIDENCE_BASIS = {
  enforced: "Enforced",
  estimate: "Estimate",
  scripted: "Scripted",
} as const;

export type EvidenceBasis = keyof typeof EVIDENCE_BASIS;

export function isEvidenceBasis(value: unknown): value is EvidenceBasis {
  return typeof value === "string" && Object.hasOwn(EVIDENCE_BASIS, value);
}

export type EvidenceDisclosure = { basis: EvidenceBasis; detail: string };
