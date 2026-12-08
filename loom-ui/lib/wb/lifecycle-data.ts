import { INITIAL_ROUTE, type RouteState } from "./frontier";
import { initialCt, type CtState, type CustomTpl } from "./contracts";
import type { Att } from "./docs-extra";
// Lifecycle slice: estate, requirements, estimation, architecture, verification, release, operations,
// evolution, factory operations, factory evolution, economics, governance.
// RULES ARE REAL (traceability, estimate arithmetic, autonomy caps, release prerequisites, segregation of duty).
// CONTENT IS SCRIPTED (assets, transcripts, incidents, metrics). Nothing here calls a backend.
import type { Action } from "./types";
import type { AutoRow, Level } from "./factory-data";

/* ---------- shared ---------- */
export interface Ctx {
  at: string; by: string; role: string;
  ev: (id: string) => boolean; evAll: boolean; delivered: boolean; planTasks: number;
  docTypes: string[]; docStates: Record<string, string>; devOpen: boolean; fallback: boolean; docsPublished: boolean; runbookPublished: boolean; knowledgeIngested: boolean;
  repoGranted: boolean; approved: AutoRow[];
  /** Per environment: null when the factory gate is open, otherwise why it is closed. */
  gates: Record<Env, string | null>;
}
export interface Notice { text: string; tone?: "blocked" | "ok" }
export interface Out { s: Lc; notice?: Notice; haltAgents?: boolean; staleFactory?: string; kev?: string }
const log = (s: Lc, c: Ctx, text: string): Lc => ({ ...s, log: [{ at: c.at, by: c.by, text }, ...s.log].slice(0, 80) });

/* ---------- estate ---------- */
export type Profile = "Greenfield" | "Brownfield" | "Heritage";
export interface Asset { id: string; name: string; profile: Profile; repo: string; stack: string; note: string }
export const ASSETS: Asset[] = [
  { id: "customer-api", name: "customer-api", profile: "Brownfield", repo: "acme/customer-api", stack: "Node 20 / TypeScript", note: "Actively developed. Customer records API." },
  { id: "customer-web", name: "customer-web", profile: "Brownfield", repo: "acme/customer-web", stack: "React / TypeScript", note: "Consumer of customer-api." },
  { id: "billing-batch", name: "billing-batch", profile: "Heritage", repo: "mainframe-scm/billing-batch", stack: "COBOL on a mainframe", note: "Business-critical nightly billing. Little documentation." },
  { id: "loyalty-service", name: "loyalty-service", profile: "Greenfield", repo: "(not created)", stack: "(not chosen)", note: "Planned. Nothing exists yet." },
];
export interface Baseline { build: string; tests: string; coverage: number; broken: string[]; facts: { t: string; k: "observed" | "inferred" | "unknown" }[] }
export const BASELINES: Record<string, Baseline> = {
  "customer-api": { build: "Passes in 2m10s", tests: "24 unit, 8 integration, 112 regression", coverage: 78, broken: ["Flaky contract test orders-pact (1 run in 20)", "lodash 4.17.15 has a known advisory"],
    facts: [{ t: "Exposes GET /customers and GET /customers/{id}", k: "observed" }, { t: "Reads and writes customers-db", k: "observed" }, { t: "billing-batch calls GET /customers", k: "inferred" }, { t: "Why the default page size is 50", k: "unknown" }] },
  "customer-web": { build: "Passes in 1m40s", tests: "61 unit, e2e suite exists but is not run in CI", coverage: 64, broken: ["End-to-end suite is not run in CI"],
    facts: [{ t: "Consumes GET /customers", k: "observed" }, { t: "Pact contract with customer-api, 6 interactions", k: "observed" }] },
  "billing-batch": { build: "Cannot be assessed", tests: "Cannot be assessed", coverage: 0, broken: [], facts: [{ t: "Nothing is known without a read grant", k: "unknown" }] },
  "loyalty-service": { build: "Nothing to build", tests: "Nothing to test", coverage: 0, broken: [], facts: [{ t: "No baseline: no software exists", k: "unknown" }] },
};
export const HERITAGE_SCENARIOS = 24;
export const PRESERVE_THRESHOLD = 0.8;
export const GREEN_FOUNDATIONS = ["Technology stack decision", "Repository structure", "CI/CD pipeline", "Testing standards", "Security baseline", "Design system", "Documentation conventions"];
export interface EstateState { discovered: string[]; preserved: number; greenDone: string[] }

/* ---------- requirements ---------- */
export type ReqType = "business" | "functional" | "nfr" | "constraint" | "regulatory";
export interface Req { id: string; type: ReqType; text: string; source: string; accept: string[]; status: "draft" | "approved" | "rejected"; origin: "conversation" | "document" | "incident" | "evolution"; size: number; adr?: string; tests: string[]; doc?: string }
export const TRANSCRIPT = [
  "Support: “About a third of our slow-query tickets come from people asking for thousands of customers at once.”",
  "Product: “Cap the page size, but customer-web must not break, and the response time has to stay good.”",
  "Compliance: “Whatever we log must not include personal data from the customer records.”",
  "Engineering: “Please update the API reference and the pagination guide at the same time.”",
];
export const EXTRACTED: Req[] = [
  { id: "R1", type: "business", text: "Reduce support tickets caused by unbounded page sizes.", source: "Stakeholder call, Support (transcript line 1)", accept: ["Slow-query tickets from page size fall over the next quarter (measured after release)"], status: "draft", origin: "conversation", size: 0, tests: [] },
  { id: "R2", type: "functional", text: "GET /customers rejects a limit outside 1 to 100 with a 422 problem response.", source: "Stakeholder call, Product (line 2)", accept: ["limit=0, -1 and 101 return 422", "limit=100 returns 200"], status: "draft", origin: "conversation", size: 3, adr: "adr-1", tests: ["e-unit", "e-integ"] },
  { id: "R3", type: "nfr", text: "p95 latency of GET /customers stays under 300 ms.", source: "Stakeholder call, Product (line 2)", accept: ["p95 under 300 ms at 1.2k requests per minute"], status: "draft", origin: "conversation", size: 2, tests: ["performance"] },
  { id: "R4", type: "constraint", text: "The customer-web contract must keep passing.", source: "Stakeholder call, Product (line 2); pact file", accept: ["Pact verification passes for all 6 interactions"], status: "draft", origin: "document", size: 1, tests: ["e-contract", "e-regress"] },
  { id: "R5", type: "regulatory", text: "Personal data from customer records must not appear in logs.", source: "Stakeholder call, Compliance (line 3)", accept: ["Log sample contains no email or phone values"], status: "draft", origin: "conversation", size: 3, adr: "adr-2", tests: [] },
  { id: "R6", type: "functional", text: "The API reference and pagination guide describe the limit and its range.", source: "Stakeholder call, Engineering (line 4)", accept: ["Both documents published for 1.8.0"], status: "draft", origin: "conversation", size: 1, tests: [], doc: "docs" },
];

/* ---------- estimation ---------- */
export type Mode = "traditional" | "assisted" | "supervised" | "autonomous";
export interface EstParams { mode: Mode; rigor: 1 | 2 | 3; calibrate: boolean; heritage: boolean }
export const HUMAN_RATE = 600; // units per person-day: an ASSUMPTION, not a quote
export const HISTORY = [{ id: "D-101", est: 4, act: 4.6 }, { id: "D-102", est: 6, act: 5.4 }, { id: "D-103", est: 3, act: 4.2 }, { id: "D-104", est: 8, act: 8.8 }, { id: "D-105", est: 5, act: 6.3 }, { id: "D-106", est: 2, act: 2.4 }];
export const MODE_LABEL: Record<Mode, string> = { traditional: "Traditional", assisted: "AI-assisted: agents recommend", supervised: "Supervised agents", autonomous: "Autonomous agents" };
const HUMAN_SHARE: Record<Mode, number> = { traditional: 1, assisted: 0.65, supervised: 0.4, autonomous: 0.25 };
const INTERV: Record<Mode, number> = { traditional: 0, assisted: 14, supervised: 6, autonomous: 3 };
const AGENT_UNITS: Record<Mode, number> = { traditional: 0, assisted: 2, supervised: 4, autonomous: 5 };
export interface EstRow { mode: Mode; effective: Mode; capped: boolean; days: [number, number]; cost: [number, number]; lead: [number, number]; human: number; agentCost: number }
const LEVEL_MODE: Record<string, Mode> = { Assisted: "assisted", Supervised: "supervised", Autonomous: "autonomous" };
const RANK: Mode[] = ["traditional", "assisted", "supervised", "autonomous"];
export function estimate(reqs: Req[], p: EstParams, approved: AutoRow[]): { rows: EstRow[]; assumptions: string[]; ratio: number; spread: number; scope: Req[] } {
  const scope = reqs.filter((r) => r.status === "approved" && r.size > 0);
  const base = scope.reduce((n, r) => n + r.size, 0);
  const trad = base * (1 + 0.15 * p.rigor + 0.3) * (p.heritage ? 1.8 : 1);
  const n = HISTORY.length; const ratio = p.calibrate ? HISTORY.reduce((a, h) => a + h.act / h.est, 0) / n : 1;
  const spread = p.calibrate ? 0.2 : 0.4;
  const codegen = approved.find((a) => a.cap === "Code generation")?.dev ?? "Assisted";
  const cap: Mode = LEVEL_MODE[codegen] ?? "assisted";
  const rows: EstRow[] = (["traditional", "assisted", "supervised", "autonomous"] as Mode[]).map((m) => {
    const effective: Mode = RANK.indexOf(m) > RANK.indexOf(cap) ? cap : m;
    const d = trad * HUMAN_SHARE[effective] * ratio + (effective === "traditional" ? 0 : 0.2 * trad * 0.5);
    const days: [number, number] = [+(d * (1 - spread)).toFixed(1), +(d * (1 + spread)).toFixed(1)];
    const agentCost = effective === "traditional" ? 0 : +(scope.length * AGENT_UNITS[effective] * (1 + 0.2 * p.rigor)).toFixed(0);
    const par = effective === "autonomous" ? 2.2 : effective === "supervised" ? 1.6 : 1;
    return { mode: m, effective, capped: effective !== m, days, cost: [Math.round(days[0] * HUMAN_RATE + agentCost), Math.round(days[1] * HUMAN_RATE + agentCost)], lead: [+(days[0] / par).toFixed(1), +(days[1] / par).toFixed(1)], human: INTERV[effective] * scope.length, agentCost };
  });
  const assumptions = [
    `Scope is the ${scope.length} approved requirements that carry work (${base} person-days of implementation before verification and integration).`,
    `Verification and integration add ${Math.round((0.15 * p.rigor + 0.3) * 100)}% at rigor ${p.rigor}.`,
    p.heritage ? "Heritage factor 1.8x applied because behaviour must be preserved. This factor is an assumption." : "No Heritage system is touched.",
    `Human time is priced at ${HUMAN_RATE} units per person-day. This is an assumption; 1 unit is about 1 USD.`,
    p.calibrate ? `Calibrated against ${n} past deliveries (mean actual/estimate ${ratio.toFixed(2)}). That is a small sample.` : "Not calibrated. Range is plus or minus 40%.",
    `Agent autonomy is capped by what commissioning approved: code generation is ${codegen} in development.`,
  ];
  return { rows, assumptions, ratio, spread, scope };
}
export interface PlanItem { id: string; milestone: string; title: string; agent: string; owner: string; dep: string[]; accept: string }
export function buildDeliveryPlan(reqs: Req[]): PlanItem[] {
  const out: PlanItem[] = []; let n = 0;
  for (const r of reqs.filter((x) => x.status === "approved")) {
    if (r.size === 0) continue; const id = (k: string) => `T${++n}-${k}`;
    const des = r.adr ? id("design") : null;
    if (des) out.push({ id: des, milestone: "M1 Design", title: `Decide and record ${r.adr} for ${r.id}`, agent: "Cartographer", owner: "Solution architect", dep: [], accept: "ADR approved by a different person" });
    const imp = id("build"); out.push({ id: imp, milestone: "M2 Implement", title: `Implement ${r.id}: ${r.text}`, agent: r.doc ? "Documentation agent" : "Builder", owner: "Developer", dep: des ? [des] : [], accept: r.accept[0] });
    out.push({ id: id("verify"), milestone: "M3 Verify", title: `Verify ${r.id} independently`, agent: "Verifier", owner: "QA engineer", dep: [imp], accept: r.accept[r.accept.length - 1] });
  }
  if (out.length) out.push({ id: `T${++n}-release`, milestone: "M4 Release", title: "Assess impact, prepare notes, promote through environments", agent: "Loom (recommends)", owner: "Engineering leader", dep: out.filter((o) => o.milestone === "M3 Verify").map((o) => o.id), accept: "Production approved by an authorised person" });
  return out;
}

/* ---------- architecture ---------- */
export interface AdrOpt { id: string; name: string; pros: string[]; cons: string[]; cost: number; risk: number; reversible: boolean; consumer: string }
export interface Adr { id: string; area?: "ux"; title: string; req: string; state: "open" | "proposed" | "chosen" | "in-review" | "approved" | "rejected"; opts: AdrOpt[]; chosen?: string; chosenBy?: string; decidedBy?: string; why?: string; constraints: string[] }
export const ADRS: Adr[] = [
  { id: "adr-1", title: "Where to enforce the limit range", req: "R2", state: "open", opts: [], constraints: ["billing-batch (inferred consumer) may send limit values above 100", "customer-web contract must keep passing (R4)", "Default page size stays 50"] },
  { id: "adr-2", title: "How to keep personal data out of logs", req: "R5", state: "open", opts: [], constraints: ["Gateway logs are read by the platform team", "customers-db holds email and phone"] },
];
ADRS.push(
  { id: "adr-3", area: "ux", title: "Design system foundation for loyalty-service", req: "", state: "open", opts: [], constraints: ["Acme already has a design system, acme-ds 2.4", "The loyalty app must meet WCAG 2.2 AA", "Brand tokens are owned by the brand team"] },
  { id: "adr-4", area: "ux", title: "Navigation pattern for the loyalty app", req: "", state: "open", opts: [], constraints: ["Mostly used on phones", "Three top-level areas: balance, rewards, history"] },
);
export const ADR_OPTS: Record<string, AdrOpt[]> = {
  "adr-3": [
    { id: "a", name: "Reuse acme-ds as is", pros: ["Already accessible and tested", "Consistent with other Acme apps", "No design system to maintain"], cons: ["Loyalty-specific components must be requested from the owning team"], cost: 1, risk: 1, reversible: true, consumer: "Users see the familiar Acme look." },
    { id: "b", name: "Extend acme-ds with loyalty components", pros: ["Loyalty needs are met", "Still one shared base"], cons: ["The design system team must review additions"], cost: 3, risk: 2, reversible: true, consumer: "Familiar look with loyalty-specific parts." },
    { id: "c", name: "Create a new design system", pros: ["Full freedom"], cons: ["Duplicates work", "Accessibility must be proven from scratch", "Drift from brand"], cost: 5, risk: 4, reversible: false, consumer: "A different look from the rest of Acme." },
  ],
  "adr-4": [
    { id: "a", name: "Bottom tab bar", pros: ["One-thumb use", "Three areas fit"], cons: ["Less room for secondary actions"], cost: 1, risk: 1, reversible: true, consumer: "Standard mobile pattern." },
    { id: "b", name: "Hamburger menu", pros: ["More room on screen"], cons: ["Hides the main areas", "Lower discoverability"], cost: 1, risk: 3, reversible: true, consumer: "Extra tap to reach each area." },
  ],
  "adr-1": [
    { id: "a", name: "Validate in the handler", pros: ["Closest to the data", "Unit-testable", "One place to change"], cons: ["Each service repeats it"], cost: 2, risk: 2, reversible: true, consumer: "Consumers get a clear 422. billing-batch needs a heads-up." },
    { id: "b", name: "Validate at the gateway", pros: ["Protects every consumer path", "No code change in the API"], cons: ["Rule lives outside the repository", "Harder to test locally"], cost: 3, risk: 3, reversible: true, consumer: "Same 422, produced before the service sees it." },
    { id: "c", name: "Clamp silently to 100", pros: ["No consumer breaks"], cons: ["Hides the problem", "Callers get less than they asked for without being told"], cost: 1, risk: 4, reversible: false, consumer: "Silent data truncation for billing-batch." },
  ],
  "adr-2": [
    { id: "a", name: "Mask at log-emit in the service", pros: ["Data never leaves the service unmasked"], cons: ["Every logger call must use the helper"], cost: 3, risk: 2, reversible: true, consumer: "None." },
    { id: "b", name: "Mask in the log pipeline", pros: ["Covers all services"], cons: ["Unmasked data crosses the network first"], cost: 2, risk: 4, reversible: true, consumer: "None." },
  ],
};
export const DESIGN_AREAS = [["System architecture", "customer-platform context"], ["Application architecture", "customer-api layers"], ["Component architecture", "handlers, domain, repository"], ["API design", "adr-1"], ["Data architecture", "customers-db"], ["Event architecture", "none today"], ["Security architecture", "adr-2"], ["Infrastructure architecture", "AWS eu-west-1 runners"], ["UX design", "no UI change in this work"]];

/* ---------- verification ---------- */
export const VTYPES: { id: string; label: string; mirror?: string; scripted: { state: "passed" | "failed" | "needs-review"; note: string } }[] = [
  { id: "unit", label: "Unit testing", mirror: "e-unit", scripted: { state: "passed", note: "24 tests" } },
  { id: "integration", label: "Integration testing", mirror: "e-integ", scripted: { state: "passed", note: "8 tests" } },
  { id: "contract", label: "Contract testing", mirror: "e-contract", scripted: { state: "passed", note: "6 interactions" } },
  { id: "e2e", label: "End-to-end testing", scripted: { state: "needs-review", note: "customer-web e2e is not run in CI, so there is no evidence" } },
  { id: "regression", label: "Regression testing", mirror: "e-regress", scripted: { state: "passed", note: "112 tests" } },
  { id: "performance", label: "Performance testing", scripted: { state: "passed", note: "p95 241 ms against the 300 ms requirement" } },
  { id: "security", label: "Security testing", mirror: "e-sec", scripted: { state: "passed", note: "no new findings" } },
  { id: "a11y", label: "Accessibility testing", scripted: { state: "needs-review", note: "Not applicable: no UI change. Recorded, not assumed." } },
  { id: "static", label: "Static analysis", mirror: "e-quality", scripted: { state: "passed", note: "lint and types clean" } },
  { id: "deps", label: "Dependency scanning", scripted: { state: "failed", note: "lodash 4.17.15 advisory (high). Not caused by this change." } },
  { id: "behaviour", label: "Behavioural compatibility", mirror: "e-behave", scripted: { state: "passed", note: "old and new agree on all contract examples" } },
];
export interface HeritageRow { id: string; scenario: string; old: string; next: string; decision: "pending" | "intended" | "regression" }
export const HERITAGE_COMPARE: Omit<HeritageRow, "decision">[] = [
  { id: "h1", scenario: "Monthly invoice for a standard account", old: "1,204.50", next: "1,204.50" }, { id: "h2", scenario: "Pro-rata credit for a mid-month cancellation", old: "38.71", next: "38.71" },
  { id: "h3", scenario: "Tax on a three-line invoice", old: "96.34", next: "96.35" }, { id: "h4", scenario: "Zero-usage account", old: "0.00", next: "0.00" },
];

/* ---------- release ---------- */
export type Env = "development" | "staging" | "production";
export interface ReleaseState { impact: boolean; notes: "none" | "draft" | "approved"; build: string | null; rollback: boolean; approved: Env[]; deployed: Env[]; rolledBack: boolean; canary: number; started: boolean; fault: boolean; post: Env[]; halted: string | null; gateSim: boolean }
export const gateBlock = (r: ReleaseState, c: Ctx, env: Env): string | null => (env === "production" && r.gateSim ? null : c.gates[env]);
export interface RelCheck { id: string; label: string; ok: boolean; why: string }
export function relChecks(r: ReleaseState, c: Ctx): RelCheck[] {
  return [
    { id: "evidence", label: "All required verification evidence passed", ok: c.evAll, why: c.evAll ? "Passed" : "Run verification in the work item" },
    { id: "delivery", label: "Delivery approved by a person", ok: c.delivered, why: c.delivered ? "Approved" : "Approve delivery in the work item" },
    { id: "impact", label: "Change impact assessed", ok: r.impact, why: r.impact ? "Assessed from the software map" : "Not done" },
    { id: "notes", label: "Release notes approved", ok: r.notes === "approved", why: r.notes === "approved" ? "Approved" : r.notes === "draft" ? "Draft awaiting approval" : "Not written" },
    { id: "build", label: "Build artefact produced", ok: !!r.build, why: r.build ?? "Not built" },
    { id: "docs", label: "Documentation published for this revision", ok: c.docsPublished, why: c.docsPublished ? "Published" : "Publish the API reference and pagination guide in Knowledge" },
    { id: "migration", label: "Database migration validated", ok: true, why: "Not applicable: no schema change in this release" },
    { id: "rollback", label: "Rollback plan recorded", ok: r.rollback, why: r.rollback ? "Recorded" : "Not recorded" },
  ];
}
export const CANARY = [5, 25, 100];
export function canaryMetrics(pct: number, fault: boolean) { return { errorRate: fault && pct >= 25 ? 3.4 : 0.2 + pct * 0.002, p95: 220 + Math.round(pct * 0.2), threshold: 1.0 }; }

/* ---------- operations ---------- */
export interface Hyp { id: string; text: string; status: "source-confirmed" | "inferred" | "ruled-out"; evidence: string }
export interface OpAction { id: string; text: string; impact: "low" | "medium" | "high"; state: "proposed" | "pending-approval" | "done" | "declined" }
export interface Incident { id: string; title: string; state: "open" | "investigating" | "diagnosed" | "resolved"; sev: "S2" | "S3"; hyps: Hyp[]; actions: OpAction[]; rca?: string; fromRelease: boolean; req?: string; halt?: boolean }
export const HISTORIC_INCIDENT: Incident = { id: "INC-2037", title: "Elevated latency after a database failover", state: "resolved", sev: "S3", hyps: [], actions: [], rca: "Connection pool did not recover after failover. Fixed by raising the pool timeout.", fromRelease: false };
export const NEW_INCIDENT: Incident = { id: "INC-2041", title: "422 responses rose from 0.4% to 4.8% after 1.8.0", state: "open", sev: "S2", fromRelease: true, hyps: [], actions: [] };
export const haltIncident = (n: number, pct: number, rate: number, limit: number): Incident => ({
  id: `INC-${2050 + n}`, title: `Release 1.8.0 canary halted at ${pct}%`, state: "investigating", sev: "S2", fromRelease: true, halt: true, actions: [],
  hyps: [{ id: "h1", text: "Cause not yet known. Reset the canary on the Release screen once it is understood.", status: "inferred", evidence: `Error rate ${rate.toFixed(1)}% was above the ${limit.toFixed(1)}% threshold. Traffic returned to 1.7.0.` }],
});
export const DIAGNOSIS: { hyps: Hyp[]; actions: OpAction[] } = {
  hyps: [
    { id: "h1", text: "billing-batch sends limit=500 and now receives 422", status: "inferred", evidence: "Gateway logs show limit=500 from the batch user agent (observed). That billing-batch is the caller is inferred from the user agent." },
    { id: "h2", text: "customer-web sends an invalid limit", status: "ruled-out", evidence: "Contract tests pass and its requests in the logs are all within 1 to 100." },
    { id: "h3", text: "The validation rejects valid values", status: "ruled-out", evidence: "limit=100 and limit=1 return 200 in the production smoke test." },
  ],
  actions: [
    { id: "a1", text: "Ask the billing-batch steward to cap its limit at 100", impact: "low", state: "proposed" },
    { id: "a2", text: "Add a temporary gateway rule that lets billing-batch use up to 500", impact: "medium", state: "proposed" },
    { id: "a3", text: "Roll customer-api back to 1.7.0 in production", impact: "high", state: "proposed" },
  ],
};
export const SLI = [{ n: "Availability", v: "99.95%", slo: "99.9%", ok: true }, { n: "p95 latency", v: "220 ms", slo: "300 ms", ok: true }, { n: "Error rate (5xx)", v: "0.2%", slo: "1%", ok: true }];

/* ---------- evolution ---------- */
export interface Finding { id: string; kind: string; text: string; sev: "high" | "medium" | "low"; effort: "S" | "M" | "L"; value: number; source: string; needsPreserve?: boolean; state: "open" | "promoted" | "dismissed"; note?: string; req?: string }
export const FINDINGS: Finding[] = [
  { id: "f1", kind: "Outdated dependency", text: "lodash 4.17.15 has a known high-severity advisory.", sev: "high", effort: "S", value: 8, source: "Dependency scan (observed)", state: "open" },
  { id: "f2", kind: "Architectural drift", text: "billing-batch reads the customers table directly instead of using the API.", sev: "high", effort: "L", value: 9, source: "Inferred from data store access", needsPreserve: true, state: "open" },
  { id: "f3", kind: "Performance degradation", text: "p95 of GET /customers rose from 220 ms to 241 ms after 1.8.0.", sev: "low", effort: "M", value: 3, source: "Runtime metrics (observed)", state: "open" },
  { id: "f4", kind: "Unused component", text: "The /v0/customers endpoint has had no traffic for 30 days.", sev: "low", effort: "S", value: 4, source: "Gateway logs (observed)", state: "open" },
  { id: "f5", kind: "Technical debt", text: "Flaky contract test orders-pact fails 1 run in 20.", sev: "medium", effort: "S", value: 5, source: "CI history (observed)", state: "open" },
];
export const EFFORT_DAYS = { S: 1, M: 3, L: 8 };

/* ---------- factory operations and evolution ---------- */
export interface Exp { id: string; title: string; area: string; hypothesis: string; touchesAutonomy?: boolean; touchesModel?: boolean; state: "proposed" | "measured" | "approved" | "rolled-back"; metrics: { n: string; before: string; after: string; better: boolean | null }[]; verdict?: "improved" | "mixed" | "regressed"; version?: string }
export const EXPS: Exp[] = [
  { id: "x1", title: "Add repository conventions to the Builder instructions", area: "Agent instructions", hypothesis: "First-pass test success rises", state: "proposed", metrics: [{ n: "First-pass test success", before: "62%", after: "71%", better: true }, { n: "Cost per task", before: "4.1", after: "4.1", better: null }, { n: "Human interventions per task", before: "1.4", after: "1.0", better: true }] },
  { id: "x2", title: "Route test generation to a smaller model", area: "Model selection", hypothesis: "Cost falls with quality still above 0.70", touchesModel: true, state: "proposed", metrics: [{ n: "Cost per task", before: "4.1", after: "2.7", better: true }, { n: "Test-generation score", before: "0.79", after: "0.76", better: false }, { n: "Time per task", before: "9 min", after: "8 min", better: true }] },
  { id: "x3", title: "Always include contract tests in the context package", area: "Context strategy", hypothesis: "Retrieval recall rises", state: "proposed", metrics: [{ n: "Context recall", before: "0.81", after: "0.90", better: true }, { n: "Verification time", before: "6 min", after: "6.7 min", better: false }, { n: "Cost per task", before: "4.1", after: "4.3", better: false }] },
  { id: "x4", title: "Raise security analysis to Autonomous in development", area: "Autonomy", hypothesis: "Fewer human steps", touchesAutonomy: true, state: "proposed", metrics: [] },
];
export function verdict(m: Exp["metrics"]): "improved" | "mixed" | "regressed" { const g = m.filter((x) => x.better === true).length, b = m.filter((x) => x.better === false).length; return b === 0 ? "improved" : g > b ? "mixed" : g === b ? "mixed" : "regressed"; }

/* ---------- economics ---------- */
export type Wf = "traditional" | "assisted" | "autonomous";
export interface Delivered { id: string; wf: Wf; hours: number; model: number; agent: number; infra: number; licence: number; verify: number; rework: number; maint: number; ops: number; lead: number; cycle: number; reworked: boolean; escaped: boolean; interventions: number; success: boolean; verified: boolean }
const D = (id: string, wf: Wf, hours: number, model: number, agent: number, verify: number, rework: number, lead: number, cycle: number, reworked: boolean, escaped: boolean, iv: number, success: boolean, verified = true): Delivered => ({ id, wf, hours, model, agent, infra: wf === "traditional" ? 12 : 18, licence: wf === "traditional" ? 6 : 14, verify, rework, maint: 10, ops: 8, lead, cycle, reworked, escaped, interventions: iv, success, verified });
export const DELIVERED: Delivered[] = [
  D("C-01", "traditional", 40, 0, 0, 60, 90, 11, 8, true, false, 0, true), D("C-02", "traditional", 26, 0, 0, 45, 30, 8, 6, false, false, 0, true), D("C-03", "traditional", 52, 0, 0, 80, 120, 14, 10, true, true, 0, true), D("C-04", "traditional", 30, 0, 0, 50, 0, 9, 7, false, false, 0, true),
  D("A-01", "assisted", 22, 18, 20, 55, 40, 6, 4, false, false, 11, true), D("A-02", "assisted", 28, 22, 26, 60, 70, 7, 5, true, false, 14, true), D("A-03", "assisted", 18, 14, 16, 50, 0, 5, 4, false, false, 9, true), D("A-04", "assisted", 25, 20, 22, 58, 60, 7, 5, true, true, 12, true),
  D("S-01", "autonomous", 10, 34, 40, 62, 50, 3, 2, true, false, 5, true), D("S-02", "autonomous", 8, 30, 36, 60, 0, 2.5, 2, false, false, 3, true), D("S-03", "autonomous", 14, 48, 55, 70, 140, 5, 4, true, true, 7, false, false), D("S-04", "autonomous", 9, 28, 32, 58, 0, 2.5, 2, false, false, 3, true),
];
export const HOURLY = 75;
export const costOf = (d: Delivered) => d.hours * HOURLY + d.model + d.agent + d.infra + d.licence + d.verify + d.rework + d.maint + d.ops;
export interface WfStats { wf: Wf; n: number; perTask: number; perVerified: number; lead: number; cycle: number; reworkRate: number; escapeRate: number; interventions: number; success: number; qap: number }
export function wfStats(wf: Wf): WfStats {
  const xs = DELIVERED.filter((d) => d.wf === wf); const n = xs.length; const sum = (f: (d: Delivered) => number) => xs.reduce((a, d) => a + f(d), 0);
  const verifiedGood = xs.filter((d) => d.verified && !d.escaped).length; const cost = sum(costOf);
  return { wf, n, perTask: cost / n, perVerified: cost / Math.max(1, xs.filter((d) => d.verified).length), lead: sum((d) => d.lead) / n, cycle: sum((d) => d.cycle) / n, reworkRate: xs.filter((d) => d.reworked).length / n, escapeRate: xs.filter((d) => d.escaped).length / n, interventions: sum((d) => d.interventions) / n, success: xs.filter((d) => d.success).length / n, qap: (verifiedGood / cost) * 10000 };
}
export const COST_CATS: { k: string; label: string; f: (d: Delivered) => number }[] = [
  { k: "human", label: "Human engineering time", f: (d) => d.hours * HOURLY }, { k: "model", label: "AI model use", f: (d) => d.model }, { k: "agent", label: "Agent execution", f: (d) => d.agent }, { k: "infra", label: "Infrastructure", f: (d) => d.infra },
  { k: "licence", label: "Tool licences", f: (d) => d.licence }, { k: "verify", label: "Verification", f: (d) => d.verify }, { k: "rework", label: "Rework", f: (d) => d.rework }, { k: "maint", label: "Maintenance", f: (d) => d.maint }, { k: "ops", label: "Operations", f: (d) => d.ops },
];

/* ---------- governance ---------- */
export const LEVELS: Level[] | string[] = ["Prohibited", "Not approved", "Assisted", "Supervised", "Autonomous", "Continuous"];
export const lrank = (l: string) => (LEVELS as string[]).indexOf(l);
export const LOW_RISK = ["Test generation", "Documentation"];
export type GovMatrix = Record<string, { development: string; staging: string; production: string }>;
export const fromApproved = (rows: AutoRow[]): GovMatrix => Object.fromEntries(rows.map((r) => [r.cap, { development: r.dev, staging: r.staging, production: r.prod }]));
export function maxFor(row: AutoRow | undefined, env: Env): string { if (!row) return "Not approved"; const a = env === "development" ? row.dev : env === "staging" ? row.staging : row.prod; if (a === "Prohibited") return a; if (a === "Autonomous" && LOW_RISK.includes(row.cap) && env === "development") return "Continuous"; return a; }

/* ---------- state ---------- */
export interface Rule { id: string; text: string; source: string; conf: number; state: "inferred" | "confirmed" | "disputed"; by?: string }
export const RULES: Rule[] = [
  { id: "br1", text: "Accounts with zero usage in a month are billed 0.00, not the minimum charge.", source: "Paragraph CALC-ZERO and a 2011 change note (inferred)", conf: 0.8, state: "inferred" },
  { id: "br2", text: "A mid-month cancellation is credited pro-rata by calendar days.", source: "Paragraph PRORATE (inferred)", conf: 0.85, state: "inferred" },
  { id: "br3", text: "Tax is computed per invoice line and rounded half up, then summed.", source: "Paragraph TAX-LINE (inferred); one test shows a half-cent difference", conf: 0.6, state: "inferred" },
  { id: "br4", text: "The batch must finish before 05:00 so the treasury file is ready.", source: "Operations interview (human)", conf: 0.9, state: "inferred" },
  { id: "br5", text: "Accounts flagged DISPUTE are skipped and carried to the next run.", source: "Paragraph SKIP-DISPUTE (inferred)", conf: 0.7, state: "inferred" },
];
export interface Hop { id: string; from: string; to: string; what: string; state: "observed" | "inferred" | "unknown" | "verified"; note: string }
export const LINEAGE: Hop[] = [
  { id: "l1", from: "customers-db", to: "billing-batch", what: "Customer and plan records, read directly", state: "observed", note: "Table access seen in the job log" },
  { id: "l2", from: "usage-feed", to: "billing-batch", what: "Monthly usage file", state: "inferred", note: "Inferred from the job control file" },
  { id: "l3", from: "billing-batch", to: "invoice-store", what: "Invoices", state: "observed", note: "Write seen in the job log" },
  { id: "l4", from: "billing-batch", to: "treasury", what: "Settlement file by 05:00", state: "unknown", note: "A file drop with no known owner or contract" },
];
export const ROLLBACK_STEPS = ["Run old and new in parallel for two cycles", "Compare invoices line by line", "Keep the old batch runnable for 90 days", "Define the point after which rollback needs a data repair", "Name who can call a rollback"];
export interface Factory { id: string; name: string; profiles: Profile[]; state: "Designed" | "Commissioning" | "Pilot batch" | "In production" | "Maintenance" | "Decommissioned"; blueprint: string; note: string; reason?: string }
export interface Lc {
  estate: EstateState; reqs: Req[]; extracted: boolean; est: EstParams; plan: PlanItem[] | null; adrs: Adr[]; ver: Record<string, string>; herit: Record<string, HeritageRow["decision"]> | null;
  rel: ReleaseState; incidents: Incident[]; findings: Finding[]; exps: Exp[]; outage: boolean; alerts: string[]; route: RouteState; ct: CtState; tpls: CustomTpl[]; att: Record<string, Att[]>; active: string; gov: GovMatrix | null; rules: Rule[]; lineage: Hop[]; rollback: string[]; a11y: Record<string, "passed" | "failed">; factories: Factory[]; log: { at: string; by: string; text: string }[]; version: string; grant: boolean;
}
export const initialLc = (): Lc => ({
  estate: { discovered: [], preserved: 0, greenDone: [] }, reqs: [], extracted: false, est: { mode: "supervised", rigor: 2, calibrate: false, heritage: false }, plan: null, adrs: ADRS, ver: {}, herit: null,
  rel: { impact: false, notes: "none", build: null, rollback: false, approved: [], deployed: [], rolledBack: false, canary: 0, started: false, fault: false, post: [], halted: null, gateSim: false },
  incidents: [HISTORIC_INCIDENT], findings: FINDINGS, exps: EXPS, outage: false, alerts: [], route: INITIAL_ROUTE, ct: initialCt(), tpls: [], att: {}, active: "fac-cp", gov: null, rules: RULES, lineage: LINEAGE, rollback: [], a11y: {}, factories: [{ id: "fac-cp", name: "customer-platform factory", profiles: ["Brownfield", "Heritage"], state: "Commissioning", blueprint: "v1 Hybrid", note: "The factory you are in." }, { id: "fac-loy", name: "loyalty-service factory", profiles: ["Greenfield"], state: "Designed", blueprint: "none yet", note: "Planned. Nothing is provisioned." }], log: [], version: "factory-config v1.2", grant: false,
});

/* ---------- operations: which Action each op needs ---------- */
export const NEED: Record<string, Action> = {
  "estate.discover": "estate.discover", "estate.capture": "estate.discover", "estate.grant": "estate.discover", "estate.green": "estate.discover",
  "req.extract": "req.edit", "req.status": "req.edit", "req.approve": "req.approve", "est.set": "plan.create", "est.plan": "plan.create",
  "adr.propose": "arch.edit", "adr.choose": "arch.edit", "adr.submit": "arch.edit", "adr.decide": "arch.review",
  "ver.run": "verify.run", "ver.compare": "verify.run", "ver.decide": "verify.run",
  "rel.prepare": "release.prepare", "rel.notes": "delivery.approve", "rel.approve.staging": "delivery.approve", "rel.approve.production": "release.prod", "rel.approve.development": "delivery.approve", "rel.deploy": "release.prepare", "rel.canary": "release.prepare", "rel.fault": "release.prepare", "rel.rollback": "release.prod", "rel.post": "release.prepare", "rel.reset": "release.prepare", "rel.gatesim": "release.prod",
  "ops.investigate": "ops.act", "ops.act": "ops.act", "ops.approve": "ops.approve", "ops.req": "req.edit",
  "evo.promote": "req.edit", "evo.dismiss": "req.edit",
  "fops.outage": "factory.commission", "fops.ack": "factory.commission",
  "fev.run": "factory.commission", "ct.field.add": "arch.edit", "ct.field.remove": "arch.edit", "ct.field.type": "arch.edit", "ct.field.req": "arch.edit", "ct.sla": "arch.edit", "ct.quality.add": "arch.edit", "ct.quality.remove": "arch.edit", "ct.owner": "arch.edit", "ct.qa.add": "arch.edit", "ct.qa.verify": "arch.edit", "ct.discard": "arch.edit", "ct.publish": "arch.review", "ct.check": "verify.run", "tpl.add": "knowledge.edit", "tpl.approve": "knowledge.review", "att.add": "knowledge.edit", "att.diagram": "knowledge.edit", "att.remove": "knowledge.edit", "ct.import": "arch.edit", "tpl.remove": "knowledge.edit", "tpl.import": "knowledge.edit", "fr.adopt": "evolve.approve", "fr.rollback": "evolve.approve", "fr.set": "factory.commission", "fev.approve": "evolve.approve", "fev.rollback": "evolve.approve",
  "gov.set": "policy.edit", "her.rule": "estate.discover", "her.lineage": "estate.discover", "her.rollback": "estate.discover", "ux.a11y": "verify.run", "ux.fix": "arch.edit", "reg.create": "factory.plan", "reg.retire": "factory.accept",
};
