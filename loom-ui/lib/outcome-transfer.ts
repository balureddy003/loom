import { ACTORS, EXECUTORS, MAX_PACKET_BYTES, OUTCOME_TEMPLATES, makeOutcome, transition, type Outcome, type OutcomeAction, type OutcomeDraft, type OutcomeRole, type TransferStep } from "./outcome";

export const TRANSFER_LIMIT = 400 * 1024;
export const HANDOFF_AUTHENTICATION = "unsigned";

export function serializeHandoff(transfer: NonNullable<Outcome["transfer"]>): string {
  return JSON.stringify({ version: 1, authentication: HANDOFF_AUTHENTICATION, ...transfer });
}
const object = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === "string" && x.length <= max;
const amount = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1_000_000;
const date = (x: unknown): x is string => {
  if (!str(x, 24) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)) return false;
  const timestamp = Date.parse(x);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === x;
};
const invalid = () => new Error("This file is not a valid Loom handoff, or its history is incomplete.");

export async function readAction(x: unknown): Promise<OutcomeAction> {
  if (!object(x)) throw invalid();
  switch (x.kind) {
    case "assign":
      if (str(x.executor, 20) && Object.hasOwn(EXECUTORS, x.executor)) return { kind: x.kind, executor: x.executor as keyof typeof EXECUTORS };
      break;
    case "amend":
      if (amount(x.ceiling) && str(x.reason, 4000)) return { kind: x.kind, ceiling: x.ceiling, reason: x.reason };
      break;
    case "submit": {
      if (!str(x.evidence, 10000) || (x.incurred !== undefined && !amount(x.incurred)) ||
          (x.costSource !== undefined && !str(x.costSource, 4000))) break;
      let packet;
      if (x.packet !== undefined) {
        const p = x.packet;
        if (!object(p) || !str(p.name, 255) || !str(p.text, MAX_PACKET_BYTES) || !str(p.sha256, 64)) break;
        const bytes = new TextEncoder().encode(p.text);
        if (bytes.byteLength > MAX_PACKET_BYTES) break;
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
        if (sha256 !== p.sha256) throw new Error("Handoff not imported: the packet checksum does not match its contents. Ask for a fresh export.");
        packet = { name: p.name, text: p.text, sha256 };
      }
      return { kind: x.kind, evidence: x.evidence, packet, incurred: x.incurred, costSource: x.costSource };
    }
    case "review":
      if (Number.isInteger(x.revision) && Array.isArray(x.checked) && x.checked.length <= 50 && x.checked.every(Number.isInteger) &&
          str(x.note, 4000) && typeof x.accept === "boolean" && (x.costReviewed === undefined || typeof x.costReviewed === "boolean") && (x.packetDigest === undefined || str(x.packetDigest, 64))) {
        return { kind: x.kind, revision: x.revision as number, checked: x.checked, note: x.note, accept: x.accept, costReviewed: x.costReviewed, packetDigest: x.packetDigest };
      }
  }
  throw invalid();
}

export async function readHandoff(text: string): Promise<Outcome> {
  if (new TextEncoder().encode(text).byteLength > TRANSFER_LIMIT) throw invalid();
  const x: unknown = JSON.parse(text);
  if (!object(x) || x.version !== 1 ||
      (x.authentication !== undefined && x.authentication !== HANDOFF_AUTHENTICATION) || !str(x.key, 36) || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x.key) ||
      !date(x.at) || !object(x.draft) || !Array.isArray(x.steps) || x.steps.length > 150) throw invalid();
  const d = x.draft;
  if (!str(d.template, 30) || !Object.hasOwn(OUTCOME_TEMPLATES, d.template) ||
      !str(d.title, 500) || !d.title.trim() || !str(d.outcome, 5000) || !d.outcome.trim() || !str(d.station, 500) || !d.station.trim() || !str(d.artifact, 500) || !d.artifact.trim() ||
      !amount(d.ceiling) || d.ceiling < .01 || !Array.isArray(d.criteria) || !d.criteria.length ||
      d.criteria.length > 50 || !d.criteria.every(c => str(c, 2000) && c.trim())) throw invalid();
  const draft: OutcomeDraft = { template: d.template as OutcomeDraft["template"], title: d.title, outcome: d.outcome, station: d.station, artifact: d.artifact, ceiling: d.ceiling, criteria: d.criteria };
  let order = { ...makeOutcome(x.key, draft, x.at), transfer: { key: x.key, draft, at: x.at, steps: [] as TransferStep[] } } as Outcome;
  for (const step of x.steps) {
    if (!object(step) || !date(step.at) || !str(step.role, 20) || !Object.hasOwn(ACTORS, step.role)) throw invalid();
    const next = transition(order, await readAction(step.action), step.role as OutcomeRole, step.at).order;
    if (order === next) throw invalid();
    order = next;
  }
  return order;
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => object(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
    : item);
}

function agreement(draft: OutcomeDraft) {
  const { template, title, outcome, station, artifact, criteria, ceiling } = draft;
  return { template, title, outcome, station, artifact, criteria, ceiling };
}

export function canReplaceHandoff(current: Outcome, incoming: Outcome): boolean {
  const old = current.transfer, next = incoming.transfer;
  return !!old && !!next && old.key === next.key && old.at === next.at &&
    canonical(agreement(old.draft)) === canonical(agreement(next.draft)) && old.steps.length <= next.steps.length &&
    old.steps.every((step, i) => canonical(step) === canonical(next.steps[i]));
}
