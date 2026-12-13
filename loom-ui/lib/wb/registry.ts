import type { ComponentType } from "react";
import { isEvidenceBasis, type EvidenceDisclosure } from "../evidence-basis";

export interface ExtProps { selection: string | null; config: Record<string, string> }
type Registration = EvidenceDisclosure & { component: ComponentType<ExtProps> };
const registry = new Map<string, Registration>();

// Core views and extensions use the same contract and declare the basis of their primary data.
export function registerComponent(id: string, registration: Registration) {
  if (!registration || !isEvidenceBasis(registration.basis) || !registration.detail?.trim()) {
    throw new Error(`Declare an evidence basis and explanation for ${id}.`);
  }
  if (registry.has(id)) throw new Error(`Component ${id} is already registered.`);
  registry.set(id, registration);
}

export function getComponent(id: string) {
  return registry.get(id);
}
