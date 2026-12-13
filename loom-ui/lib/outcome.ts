export const OUTCOME_TEMPLATES = {
  software: {
    name: "Software delivery",
    title: "Deliver a tested report export",
    outcome: "A reviewer can export a saved report and verify the payload against the contract.",
    station: "Implement and test",
    artifact: "Patch and verification report",
    criteria: ["Export cases pass", "Sample matches the agreed contract"],
    ceiling: 9,
  },
  onboarding: {
    name: "Customer onboarding",
    title: "Prepare a customer workspace",
    outcome: "The delivery lead can hand over a configured workspace for the first training session.",
    station: "Configure workspace",
    artifact: "Workspace handoff packet",
    criteria: ["Access matches the approved role matrix", "Training materials cover the first-day tasks"],
    ceiling: 9,
  },
  continuity: {
    name: "Software continuity",
    title: "Handover a service to a new owner",
    outcome: "An incoming owner can operate the service and demonstrate the documented recovery steps.",
    station: "Capture and validate handover",
    artifact: "Service passport and recovery evidence",
    criteria: ["Ownership and dependencies are documented", "Incoming owner can follow the recovery checklist"],
    ceiling: 9,
  },
} as const;
export type TemplateId = keyof typeof OUTCOME_TEMPLATES;
export const EXECUTORS = {
  human: { name: "Internal operator", cost: 5, basis: "estimate", source: "Labor estimate" },
  vendor: { name: "Delivery partner", cost: 8, basis: "estimate", source: "Vendor estimate" },
  agent: { name: "Agent", cost: 2, basis: "estimate", source: "Usage estimate" },
} as const;

type Executor = keyof typeof EXECUTORS;
export type OutcomeRole = "coordinator" | "executor" | "reviewer";
export const ACTORS: Record<OutcomeRole, string> = {
  coordinator: "Morgan · coordinator",
  executor: "Alex · executor",
  reviewer: "Sam · reviewer",
};
type Status = "ready" | "assigned" | "review" | "returned" | "stopped" | "accepted";
export type OutcomeDraft = {
  template: TemplateId; title: string; outcome: string; station: string; artifact: string;
  criteria: string[]; ceiling: number;
};
type Decision = { checked: number[]; note: string; reviewer: string; at: string; costReviewed?: boolean };
export type EvidencePacket = { name: string; text: string; sha256: string };
export const MAX_PACKET_BYTES = 32 * 1024;
type Attempt = {
  revision: number; executor: Executor; committed: number; incurred?: number; costSource?: string; evidence?: string; packet?: EvidencePacket;
  decision?: Decision;
};
export type Outcome = Omit<OutcomeDraft, "ceiling"> & {
  transfer?: { key: string; draft: OutcomeDraft; at: string; steps: TransferStep[] };
  id: string; templateVersion: number; status: Status; ceilingUnits: number;
  attempts: Attempt[]; events: { text: string; at: string }[];
  receipt?: { revision: number; reviewer: string; total: number; at: string; packetDigest?: string };
};
export type OutcomeAction =
  | { kind: "assign"; executor: Executor }
  | { kind: "amend"; ceiling: number; reason: string }
  | { kind: "submit"; evidence: string; packet?: EvidencePacket; incurred?: number; costSource?: string }
  | { kind: "review"; revision: number; packetDigest?: string; checked: number[]; note: string; accept: boolean; costReviewed?: boolean };
export type TransferStep = { action: OutcomeAction; role: OutcomeRole; at: string };
const units = (n: number) => Math.round(n * 100);
export const totalUnits = (order: Outcome) => order.attempts.reduce((sum, a) => sum + (a.incurred ?? a.committed), 0);
export const formatUnits = (n: number) => (n / 100).toLocaleString("en", { maximumFractionDigits: 2 });
export const ownerRole = (status: Status): OutcomeRole | undefined =>
  status === "accepted" ? undefined : status === "review" ? "reviewer" : status === "assigned" ? "executor" : "coordinator";
export const STATUS_LABEL: Record<Status, string> = {
  ready: "Ready to assign", assigned: "Awaiting submission", review: "Needs review",
  returned: "Rework requested", stopped: "Budget stop", accepted: "Accepted",
};

export function makeOutcome(id: string, draft: OutcomeDraft, at: string): Outcome {
  const { ceiling, ...rest } = draft;
  return {
    ...rest, criteria: [...draft.criteria], id, templateVersion: 1, status: "ready",
    ceilingUnits: units(ceiling), attempts: [],
    events: [{ text: "Order created with pinned acceptance criteria.", at }],
  };
}

export function transition(order: Outcome, action: OutcomeAction, role: OutcomeRole, at: string, actor = ACTORS[role]): {
  order: Outcome; message: string;
} {
  const reject = (message: string) => ({ order, message });
  const commit = (patch: Partial<Outcome>, message: string) => ({
    order: { ...order, ...patch,
      transfer: order.transfer && { ...order.transfer, steps: [...order.transfer.steps, { action, role, at }] },
      events: [...order.events, { text: message, at }] }, message,
  });
  if (ownerRole(order.status) !== role) return reject("This decision belongs to a different demo role.");
  const latest = order.attempts.at(-1);
  const replaceLatest = (attempt: Attempt) => [...order.attempts.slice(0, -1), attempt];

  switch (action.kind) {
    case "assign": {
      if (!["ready", "returned", "stopped"].includes(order.status)) return reject("This order is already assigned.");
      const executor = EXECUTORS[action.executor];
      const committed = units(executor.cost);
      if (totalUnits(order) + committed > order.ceilingUnits) {
        return commit({ status: "stopped" }, `Assignment blocked before commitment. ${executor.name} requires ${executor.cost} units.`);
      }
      const revision = order.attempts.length + 1;
      return commit({ status: "assigned", attempts: [...order.attempts, { revision, executor: action.executor, committed }] },
        `${executor.name} assigned to revision ${revision}. ${executor.cost} units committed.`);
    }
    case "amend": {
      const ceiling = units(action.ceiling);
      if (order.status !== "stopped" || !Number.isSafeInteger(ceiling) || ceiling <= order.ceilingUnits || !action.reason.trim()) {
        return reject("Enter a higher ceiling and a reason for the amendment.");
      }
      return commit({ status: "ready", ceilingUnits: ceiling },
        `Ceiling increased from ${formatUnits(order.ceilingUnits)} to ${formatUnits(ceiling)} units by ${actor}. ${action.reason.trim()}`);
    }
    case "submit":
      if (order.status !== "assigned" || !latest || !action.evidence.trim()) return reject("Describe the submitted evidence.");
      if (action.packet && (!action.packet.name.trim() || !action.packet.text.trim() ||
        new TextEncoder().encode(action.packet.text).length > MAX_PACKET_BYTES || !/^[a-f0-9]{64}$/.test(action.packet.sha256))) {
        return reject("Choose a non-empty text packet up to 32 KiB.");
      }
      const incurred = action.incurred === undefined ? undefined : units(action.incurred);
      const costSource = action.costSource?.trim();
      if (incurred !== undefined && (!Number.isSafeInteger(incurred) || incurred < 0 || incurred > 100_000_000 || !costSource)) {
        return reject("Enter a recorded cost between 0 and 1,000,000 units and identify its source.");
      }
      if (incurred === undefined && costSource) return reject("Enter the cost amount or clear the cost source.");
      const over = incurred !== undefined && totalUnits(order) - latest.committed + incurred > order.ceilingUnits;
      return commit({ status: "review", attempts: replaceLatest({ ...latest, evidence: action.evidence.trim(), packet: action.packet, incurred, costSource }) },
        `Revision ${latest.revision} submitted for independent review.${over ? " Recorded cost exceeded the ceiling. Any further assignment requires a sufficient ceiling." : ""}`);
    case "review": {
      if (order.status !== "review" || !latest?.evidence || action.revision !== latest.revision || action.packetDigest !== latest.packet?.sha256) return reject("Open the current submission before reviewing.");
      const checked = [...new Set(action.checked)].filter(i => Number.isInteger(i) && i >= 0 && i < order.criteria.length);
      if (checked.length !== action.checked.length) return reject("Review selections must refer to distinct criteria on this order.");
      if (action.costReviewed && latest.incurred === undefined) return reject("A reported cost is needed before its source can be reviewed.");
      const all = checked.length === order.criteria.length;
      const note = action.note.trim();
      if (action.accept && !all) return reject("Confirm every acceptance criterion before accepting.");
      if (!action.accept && (all || !note)) return reject("Leave a failed criterion unchecked and add a rework note.");
      const reviewer = actor;
      const attempts = replaceLatest({ ...latest, decision: { checked, note, reviewer, at, costReviewed: action.costReviewed === true || undefined } });
      if (!action.accept) return commit({ status: "returned", attempts }, `Revision ${latest.revision} returned by ${reviewer}. ${note}`);
      return commit({ status: "accepted", attempts, receipt: { revision: latest.revision, reviewer, total: totalUnits(order), at, packetDigest: latest.packet?.sha256 } },
        `Revision ${latest.revision} accepted by ${reviewer}.`);
    }
  }
}
