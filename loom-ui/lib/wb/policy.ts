import type { Action, LayoutDef, RoleId } from "./types";

/**
 * MOCK POLICY SERVICE. In production this lives on the server and the browser only receives decisions.
 * The store calls decide() before every state change, so hiding a button is never the only guard.
 */
export interface RoleDef { label: string; blurb: string; allow: Action[]; template: LayoutDef }

const READ: Action[] = ["ask", "explore"];

export const ROLES: Record<RoleId, RoleDef> = {
  owner: { label: "Factory owner", blurb: "Sets up, commissions and accepts the factory, and drives work in it.", allow: [...READ, "factory.switch", "context.confirm", "plan.create", "plan.approve", "execute", "agent.control", "code.review", "verify.run", "delivery.approve", "remember", "extension.manage", "factory.assess", "factory.plan", "factory.provision", "factory.commission", "factory.accept", "knowledge.ingest", "knowledge.edit", "knowledge.review", "knowledge.restricted", "estate.discover", "req.edit", "req.approve", "arch.edit", "release.prepare", "ops.act", "policy.edit"],
    template: { id: "t-owner", name: "Factory owner", level: "team", defaultView: "f-overview", rightTabs: ["context", "evidence", "decisions", "risks", "permissions"] } },
  cto: { label: "CTO / Engineering leader", blurb: "Outcomes, spend and risk. Approves delivery, does not drive agents.", allow: [...READ, "factory.switch", "delivery.approve", "remember", "factory.accept", "knowledge.review", "knowledge.restricted", "release.prod", "ops.approve", "evolve.approve", "arch.review", "req.approve", "policy.edit", "req.edit"],
    template: { id: "t-cto", name: "Leader overview", level: "team", defaultView: "economics", rightTabs: ["context", "evidence", "risks", "permissions", "decisions"] } },
  pm: { label: "Product manager", blurb: "Frames intent and reads the plan. Cannot run agents.", allow: [...READ, "plan.create", "remember", "knowledge.edit", "req.edit", "req.approve"],
    template: { id: "t-pm", name: "Product framing", level: "team", defaultView: "plan", rightTabs: ["context", "evidence", "decisions", "permissions"] } },
  ea: { label: "Enterprise architect", blurb: "Owns the map and decisions across systems.", allow: [...READ, "context.confirm", "plan.create", "remember", "knowledge.edit", "knowledge.review", "knowledge.restricted", "estate.discover", "arch.edit", "arch.review", "req.edit"],
    template: { id: "t-ea", name: "Architecture first", level: "team", defaultView: "map", rightTabs: ["context", "evidence", "decisions", "risks", "permissions"] } },
  sa: { label: "Solution architect", blurb: "Shapes the plan and approves it. Can approve delivery.", allow: [...READ, "context.confirm", "plan.create", "plan.approve", "delivery.approve", "remember", "code.review", "factory.assess", "factory.plan", "knowledge.edit", "knowledge.review", "knowledge.restricted", "estate.discover", "arch.edit", "arch.review", "req.edit", "release.prepare"],
    template: { id: "t-sa", name: "Design and review", level: "team", defaultView: "plan", rightTabs: ["context", "evidence", "risks", "decisions", "permissions"] } },
  dev: { label: "Developer", blurb: "Takes a change from intent to a reviewable delivery.", allow: [...READ, "context.confirm", "plan.create", "plan.approve", "execute", "agent.control", "code.review", "verify.run", "delivery.approve", "remember", "knowledge.edit", "req.edit", "arch.edit", "release.prepare", "estate.discover", "ops.act"],
    template: { id: "t-dev", name: "Developer flow", level: "team", defaultView: "conversation", rightTabs: ["context", "evidence", "artefacts", "decisions", "permissions"] } },
  qa: { label: "QA engineer", blurb: "Runs and reads verification. Cannot change code or approve delivery.", allow: [...READ, "code.review", "verify.run", "remember"],
    template: { id: "t-qa", name: "Verification first", level: "team", defaultView: "verify", rightTabs: ["evidence", "context", "risks", "permissions"] } },
  sec: { label: "Security engineer", blurb: "Reads evidence and risk. Can run verification.", allow: [...READ, "code.review", "verify.run", "remember", "knowledge.restricted", "knowledge.review"],
    template: { id: "t-sec", name: "Risk and evidence", level: "team", defaultView: "verify", rightTabs: ["evidence", "risks", "permissions", "context"] } },
  plat: { label: "Platform engineer", blurb: "Manages extensions and factory configuration.", allow: [...READ, "extension.manage", "layout.org", "agent.control", "remember", "factory.assess", "factory.plan", "factory.provision", "factory.commission", "knowledge.ingest", "estate.discover", "release.prepare", "ops.act"],
    template: { id: "t-plat", name: "Platform operations", level: "team", defaultView: "extensions", rightTabs: ["context", "permissions", "evidence", "artefacts"] } },
};

export const ACTION_LABEL: Record<Action, string> = {
  ask: "ask Loom", explore: "explore the map", "context.confirm": "confirm a fact", "plan.create": "create a plan", "plan.approve": "approve a plan",
  execute: "start execution", "agent.control": "control agents", "code.review": "review code", "verify.run": "run verification",
  "delivery.approve": "approve delivery", remember: "record a decision", "extension.manage": "manage extensions", "layout.org": "change organisation layout",
  "factory.switch": "switch the active factory", "factory.assess": "run the factory assessment", "factory.plan": "choose and version the factory blueprint", "knowledge.ingest": "connect and ingest knowledge sources", "knowledge.edit": "draft or edit documents", "knowledge.review": "review, approve and publish knowledge", "knowledge.restricted": "read restricted knowledge", "factory.provision": "provision factory infrastructure", "factory.commission": "run commissioning", "factory.accept": "accept the factory for use", "estate.discover": "discover software estates and capture behaviour", "req.edit": "draft and change requirements", "req.approve": "approve requirements", "arch.edit": "propose and choose architecture options", "arch.review": "review and approve architecture decisions", "release.prepare": "prepare and run releases to non-production environments", "release.prod": "authorise production release and rollback", "ops.act": "investigate incidents and run low-impact actions", "ops.approve": "approve medium and high-impact operational actions", "evolve.approve": "approve factory changes", "policy.edit": "change autonomy policy",
};

export interface Verdict { allow: boolean; reason: string }
export function decide(role: RoleId, action: Action): Verdict {
  const r = ROLES[role];
  if (r.allow.includes(action)) return { allow: true, reason: `${r.label} may ${ACTION_LABEL[action]}.` };
  return { allow: false, reason: `Policy: ${r.label} may not ${ACTION_LABEL[action]}. Ask someone with that permission.` };
}

/** Organisation locks. Personalisation is resolved first and then clamped by these. */
export const ORG_LOCKS = { requiredTabs: ["evidence", "permissions"], rightOpen: true, approvedExtensions: ["api-management", "observability", "kubernetes"] };

export const ORG_LAYOUT: LayoutDef = { id: "org", name: "Acme organisation", level: "organisation", rightOpen: true, rightTabs: ["context", "evidence", "decisions", "risks", "permissions", "artefacts"] };
export const FACTORY_LAYOUT: LayoutDef = { id: "fac", name: "customer-platform factory", level: "factory", defaultView: "conversation", pinned: ["map", "plan"] };

export interface ResolvedLayout { rightOpen: boolean; rightTabs: string[]; defaultView: string; pinned: string[]; clamped: string[] }

export function resolveLayout(layers: LayoutDef[]): ResolvedLayout {
  const out: ResolvedLayout = { rightOpen: true, rightTabs: [], defaultView: "conversation", pinned: [], clamped: [] };
  for (const l of layers) {
    if (l.rightOpen !== undefined) out.rightOpen = l.rightOpen;
    if (l.rightTabs) out.rightTabs = l.rightTabs;
    if (l.defaultView) out.defaultView = l.defaultView;
    if (l.pinned) out.pinned = l.pinned;
  }
  if (!out.rightOpen && ORG_LOCKS.rightOpen) { out.rightOpen = true; out.clamped.push("Context panel cannot be closed: organisation policy."); }
  for (const t of ORG_LOCKS.requiredTabs) if (!out.rightTabs.includes(t)) { out.rightTabs = [...out.rightTabs, t]; out.clamped.push(`“${t}” tab restored: required by organisation policy.`); }
  return out;
}
