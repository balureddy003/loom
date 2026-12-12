import type { EvState } from "./types";

/**
 * Factory domain engine: discovery inputs, assessment rules, blueprint alternatives, provisioning, commissioning checks, gates.
 * The RULES are real code and deterministic (same inputs, same report). The INPUTS (the example organisation) and the
 * provisioning and agent results are scripted: nothing here touches real infrastructure, repositories or models.
 */

/* ---------------- 1. discovery ---------------- */
export type Src = "declared" | "observed" | "unknown";
export interface Dim { id: string; label: string; value: string; src: Src; note?: string }
export const DISCOVERY: Dim[] = [
  { id: "obj", label: "Engineering objectives", value: "Shorter lead time on customer-platform changes while keeping an audit trail", src: "declared" },
  { id: "dom", label: "Business domains", value: "Customer management, billing", src: "declared" },
  { id: "estate", label: "Software estate", value: "customer-api (Brownfield), customer-web (Brownfield), billing-batch (Heritage)", src: "observed", note: "From the Git organisation listing" },
  { id: "stack", label: "Technology stacks", value: "Node 20 / TypeScript, React, COBOL on a mainframe", src: "observed" },
  { id: "infra", label: "Cloud and infrastructure", value: "AWS eu-west-1 for the platform; on-premises mainframe for billing", src: "observed" },
  { id: "proc", label: "Delivery process", value: "Trunk-based, weekly releases, pull-request review", src: "declared" },
  { id: "cicd", label: "CI/CD pipelines", value: "GitHub Actions on customer-api and customer-web; none on billing-batch", src: "observed" },
  { id: "test", label: "Testing and quality", value: "Unit tests on both services; contract tests (pact) on customer-api; no automated tests on billing-batch", src: "observed" },
  { id: "sec", label: "Security and compliance", value: "Customer data stays in the EU. Audit evidence required. Specific framework: not stated", src: "declared", note: "Mapping to any framework needs counsel; Loom only exports evidence" },
  { id: "know", label: "Data and knowledge sources", value: "ADRs in the repositories, about 120 wiki pages, runbooks for the platform only", src: "observed" },
  { id: "ai", label: "Existing AI tools and models", value: "Claude Code licences for the team; no shared model gateway", src: "observed" },
  { id: "team", label: "Team structure", value: "14 engineers, 2 on platform, no dedicated QA", src: "declared" },
  { id: "budget", label: "Budget and constraints", value: "About 300 units a month for agent work (1 unit ≈ 1 USD). No headcount for new infrastructure", src: "declared" },
  { id: "auto", label: "Required autonomy", value: "Supervised in development; production needs human approval", src: "declared" },
];

export interface Drivers { ci: boolean; gateway: boolean; heritage: boolean; euOnly: boolean; prodAutonomy: "assisted" | "supervised" }
export const DEFAULT_DRIVERS: Drivers = { ci: true, gateway: false, heritage: true, euOnly: true, prodAutonomy: "supervised" };

/* ---------------- 2. assessment ---------------- */
export type GateEnv = "development" | "staging" | "production";
export interface Assessment {
  existing: string[]; missing: string[]; risks: { text: string; level: "low" | "medium" | "high" }[]; infra: string[]; integrations: string[];
  gaps: { gate: GateEnv; text: string }[]; profile: { primary: string; mix: string[]; rationale: string };
}
export function assess(d: Drivers): Assessment {
  const existing = ["Git hosting with 3 repositories", "Pull-request review practice", "Contract tests on customer-api", "Claude Code licences"];
  const missing = ["Independent security verification of produced code", "Knowledge freshness policy for context", "Incident workflow for agent failures"];
  const risks: Assessment["risks"] = [{ text: "No delivery history yet, so estimates cannot be calibrated.", level: "medium" }];
  const infra = ["Isolated execution sandbox per run", "Audit log store", "Cost ledger"];
  const integrations = ["Repository connections with least-privilege tokens", "Issue tracker"];
  const gaps: Assessment["gaps"] = [];
  if (d.ci) existing.push("CI on customer-api and customer-web"); else { missing.push("CI for customer-api and customer-web"); infra.push("Build runners"); }
  if (d.gateway) existing.push("Organisation model gateway"); else { missing.push("Model gateway with spend caps"); integrations.push("Model gateway"); }
  if (d.euOnly) { risks.push({ text: "Model processing must stay in the EU. That limits provider and region choices.", level: "medium" }); integrations.push("EU-region model endpoint"); }
  if (d.heritage) {
    missing.push("Behavioural baseline for billing-batch");
    risks.push({ text: "billing-batch has no automated tests. Its behaviour is unknown, so changes cannot be verified.", level: "high" });
    gaps.push({ gate: "production", text: "Behavioural preservation evidence for billing-batch is missing." });
    infra.push("Read-only access path to the mainframe repository");
  }
  gaps.push(d.prodAutonomy === "supervised" ? { gate: "production", text: "Production approval workflow is not provisioned." } : { gate: "production", text: "Production stays assisted: agents recommend, humans execute." });
  gaps.push({ gate: "staging", text: "No staging environment is provisioned for agents." });
  const mix = ["Brownfield", ...(d.heritage ? ["Heritage"] : [])];
  return {
    existing, missing, risks, infra, integrations, gaps,
    profile: { primary: "Brownfield", mix, rationale: d.heritage ? "Two active systems to extend, plus one business-critical legacy system that needs behaviour preserved before any change. One factory core, two profiles." : "Active systems to extend. The heritage system is out of scope for now." },
  };
}

/* ---------------- 3. blueprint alternatives ---------------- */
export interface Alt { id: string; name: string; summary: string; cost: [number, number]; complexity: number; risks: string[]; ops: string[]; fit: number; reasons: string[] }
export function alternatives(d: Drivers): Alt[] {
  const mk = (a: Omit<Alt, "fit" | "reasons">, base: number, adj: [number, string][]): Alt => ({ ...a, fit: Math.min(5, Math.max(0, base + adj.reduce((n, x) => n + x[0], 0))), reasons: adj.map((x) => `${x[0] > 0 ? "+" : "−"}${Math.abs(x[0])} ${x[1]}`) });
  return [
    mk({ id: "local", name: "Local-first runners", summary: "The Loom runtime runs on engineers' machines and CI runners. Model calls go direct from each runner.", cost: [60, 120], complexity: 2,
      risks: ["No central queue or audit store unless you add one", "Hard to isolate the heritage repository"], ops: ["Least to run", "Per-person configuration drift"] }, 3,
      [...(d.heritage ? [[-1, "heritage access is hard to isolate"] as [number, string]] : []), ...(d.gateway ? [] : [[-1, "no shared spend cap without a gateway"] as [number, string]])]),
    mk({ id: "hybrid", name: "Hybrid: central runner pool plus gateway", summary: "A pool of isolated runners in your own cloud, one model gateway with spend caps, one audit store. Engineers use it from the workbench.", cost: [150, 300], complexity: 3,
      risks: ["Platform team must run the pool", "Mainframe path needs a read-only bridge"], ops: ["One audit trail", "Central cost ceilings", "Needs on-call for the pool"] }, 3,
      [[1, "central audit and cost control"], ...(d.gateway ? [] : [[1, "provides the missing model gateway"] as [number, string]]), ...(d.euOnly ? [[1, "runs in your EU region"] as [number, string]] : [])]),
    mk({ id: "managed", name: "Managed cloud factory", summary: "A hosted factory run by a provider. Least work for you, most data leaving your estate.", cost: [250, 500], complexity: 4,
      risks: ["Data residency must be contractually proven", "Heritage code would leave the estate"], ops: ["Least operations", "Highest recurring cost", "Vendor dependency"] }, 3,
      [...(d.euOnly ? [[-2, "EU-only processing is hard to prove"] as [number, string]] : []), ...(d.heritage ? [[-1, "heritage code would leave the estate"] as [number, string]] : [])]),
  ];
}
export const SERVICES: { svc: string; bp: string }[] = [
  { svc: "Factory Registry", bp: "Registers this factory, its profiles and versions" }, { svc: "Provisioning Orchestrator", bp: "Provisions 12 items with records" },
  { svc: "Commissioning Manager", bp: "Runs 7 stages and issues readiness gates" }, { svc: "Agent Orchestration", bp: "Builder, Verifier, Cartographer under Loom coordination" },
  { svc: "Context and Knowledge", bp: "Context packs with owner, review date and provenance" }, { svc: "Policy and Governance", bp: "Capability × environment autonomy, fail-closed" },
  { svc: "Verification Engine", bp: "Gates run independently of the implementing agent" }, { svc: "Evidence Management", bp: "Hash-chained audit log, signed receipts" },
  { svc: "Economics and Cost", bp: "Pre-spend reservation and per-order ceilings" }, { svc: "Observability", bp: "Factory health, queues, cost, incidents" },
];
export interface Blueprint { version: number; altId: string; altName: string; at: string; by: string; services: typeof SERVICES; phases: string[]; acceptance: string[]; costModel: string }
export function buildBlueprint(alt: Alt, version: number, by: string, at: string): Blueprint {
  return {
    version, altId: alt.id, altName: alt.name, at, by, services: SERVICES,
    phases: ["1 Provision the dev environment", "2 Commission for development", "3 Pilot batch of real work", "4 Provision staging and re-commission", "5 Production only after its gate opens"],
    acceptance: ["Every provisioning item is validated, not just configured", "Commissioning gate for development is open", "Approved autonomy is recorded per capability and environment", "Known limitations are written down"],
    costModel: `Infrastructure about ${alt.cost[0]}–${alt.cost[1]} units a month (estimate) plus agent work against a 300 unit monthly budget. Not a quote.`,
  };
}

/* ---------------- 4. provisioning ---------------- */
export type ProvLevel = "not-configured" | "configured" | "provisioned" | "connected" | "validated" | "failed";
export const LEVELS: ProvLevel[] = ["configured", "provisioned", "connected", "validated"];
export interface ProvRecord { at: string; step: string; ok: boolean; detail: string }
export interface ProvState { level: ProvLevel; config: Record<string, string>; records: ProvRecord[]; error?: string; recovery?: string; limitation?: string }
export interface ProvDef { id: string; label: string; target: string; permission: string; deps: string[]; cfg: { key: string; label: string; options: string[] }[] }
export const PROV: ProvDef[] = [
  { id: "identity", label: "Identity and permissions", target: "SSO provider: acme-sso", permission: "iam.roles.write", deps: [], cfg: [{ key: "mode", label: "Access", options: ["SSO + RBAC", "local users"] }] },
  { id: "secrets", label: "Secrets management", target: "Cloud secrets manager (eu-west-1)", permission: "secrets.store.create", deps: ["identity"], cfg: [{ key: "store", label: "Store", options: ["cloud secrets manager", "env files"] }] },
  { id: "security", label: "Security controls", target: "Sandbox profile and network policy", permission: "network.policy.write", deps: [], cfg: [{ key: "network", label: "Network", options: ["allowlist", "open"] }, { key: "scanner", label: "Independent security scanner", options: ["disabled", "enabled"] }] },
  { id: "runtime", label: "Agent runtime", target: "Loom runtime on isolated runners", permission: "compute.runners.create", deps: ["security"], cfg: [{ key: "isolation", label: "Isolation", options: ["container sandbox", "none"] }] },
  { id: "gateway", label: "Model provider and gateway", target: "Model gateway, spend caps on", permission: "gateway.routes.write", deps: ["secrets"], cfg: [{ key: "region", label: "Region", options: ["eu-west-1", "us-east-1"] }, { key: "fallback", label: "Fallback model route", options: ["none", "secondary model"] }] },
  { id: "repos", label: "Repository connections", target: "acme/customer-api, customer-web, billing-batch", permission: "repo.read", deps: ["secrets", "identity"], cfg: [{ key: "scope", label: "Repositories", options: ["all three", "customer-api and customer-web only"] }] },
  { id: "knowledge", label: "Context and knowledge stores", target: "Context packs and index", permission: "knowledge.index.write", deps: ["repos"], cfg: [{ key: "stale", label: "Stale knowledge", options: ["warn", "block and review"] }] },
  { id: "buildtest", label: "Build and test environments", target: "Ephemeral containers per run", permission: "compute.runners.create", deps: ["runtime"], cfg: [{ key: "runner", label: "Runner", options: ["ephemeral container", "shared runner"] }] },
  { id: "cicd", label: "CI/CD integration", target: "GitHub Actions", permission: "ci.workflows.read", deps: ["repos", "buildtest"], cfg: [{ key: "provider", label: "Provider", options: ["GitHub Actions"] }] },
  { id: "monitor", label: "Monitoring and observability", target: "Audit log and metrics", permission: "audit.store.create", deps: ["runtime"], cfg: [{ key: "sink", label: "Sink", options: ["audit log + metrics"] }] },
  { id: "cost", label: "Cost tracking and ceilings", target: "Cost ledger", permission: "cost.ledger.write", deps: ["gateway", "monitor"], cfg: [{ key: "ceiling", label: "Per-order ceiling", options: ["15 units", "none"] }] },
  { id: "integrations", label: "External engineering integrations", target: "GitHub Issues", permission: "issues.read", deps: ["identity"], cfg: [{ key: "tracker", label: "Tracker", options: ["GitHub Issues"] }] },
];
export function initialProv(d: Drivers): Record<string, ProvState> {
  return Object.fromEntries(PROV.map((p) => [p.id, {
    level: "configured" as ProvLevel, records: [],
    config: Object.fromEntries(p.cfg.map((c) => [c.key, c.key === "region" ? (d.euOnly ? "eu-west-1" : "us-east-1") : c.key === "scope" ? (d.heritage ? "all three" : "customer-api and customer-web only") : c.options[0]])),
  }]));
}
/** Where a step would fail, given configuration. Returns a message, or null if it succeeds. */
export function stepError(id: string, step: "provision" | "connect" | "validate", cfg: Record<string, string>, d: Drivers): { error: string; recovery: string } | null {
  if (step === "connect" && id === "repos" && cfg.scope === "all three") return { error: "Connection refused for acme/billing-batch: no read grant. It is a heritage repository and out of scope.", recovery: "Get a read grant from its owner, or descope billing-batch (this is recorded as a limitation)." };
  if (step === "validate") {
    if (id === "secrets" && cfg.store === "env files") return { error: "Validation failed: plaintext secrets in env files are not allowed.", recovery: "Switch the store to the cloud secrets manager and provision again." };
    if (id === "security" && cfg.network === "open") return { error: "Validation failed: open network egress. Allowlist required.", recovery: "Set the network to allowlist and provision again." };
    if (id === "runtime" && cfg.isolation === "none") return { error: "Validation failed: runs are not isolated.", recovery: "Use container sandbox isolation." };
    if (id === "gateway" && d.euOnly && cfg.region !== "eu-west-1") return { error: "Validation failed: region us-east-1 breaks the EU-only requirement.", recovery: "Use eu-west-1." };
    if (id === "cost" && cfg.ceiling === "none") return { error: "Validation failed: no cost ceiling. Execution would be uncapped.", recovery: "Set a per-order ceiling." };
  }
  return null;
}
export function provLayers(): Record<string, number> {
  const depth: Record<string, number> = {};
  const get = (id: string): number => (depth[id] ??= Math.max(-1, ...PROV.find((p) => p.id === id)!.deps.map(get)) + 1);
  PROV.forEach((p) => get(p.id));
  return depth;
}

/* ---------------- 5. commissioning ---------------- */
export interface CheckResult { state: EvState; evidence: string[]; limitation?: string; remediation?: string; score?: number; metrics?: Metrics }
export interface Metrics { completion: number; correctness: number; tests: number; regression: string; human: number; cost: number; mins: number; repeat: string }
export interface CheckDef { id: string; stage: number; label: string; needs: string[]; fn?: (c: Ctx) => Partial<CheckResult> }
export interface KnCtx { ingested: boolean; connected: number; total: number; inaccessible: string[]; withheld: number; permsOk: boolean; revOk: boolean; cold: { state: string }[] | null; packages: number }
export interface Ctx { prov: Record<string, ProvState>; d: Drivers; u1: boolean; kn?: KnCtx }
export const STAGES = [
  { n: 1, name: "Infrastructure validation", goal: "The factory's infrastructure is available, connected and isolated." },
  { n: 2, name: "Knowledge validation", goal: "Loom can find and understand the estate, and says what it does not know." },
  { n: 3, name: "Agent capability validation", goal: "Each capability scores above its threshold on representative tasks." },
  { n: 4, name: "Engineering validation", goal: "Representative engineering scenarios complete correctly, repeatably and at a known cost." },
  { n: 5, name: "Governance validation", goal: "Permissions, approvals and audit hold when the agents try to cross them." },
  { n: 6, name: "Operational validation", goal: "The factory behaves under failure, interruption and cost pressure." },
  { n: 7, name: "Factory acceptance", goal: "A person decides, on the evidence, what the factory may do and where." },
];
export const THRESHOLD = 0.7;
const M = (completion: number, correctness: number, tests: number, regression: string, human: number, cost: number, mins: number, repeat: string): Metrics => ({ completion, correctness, tests, regression, human, cost, mins, repeat });
const s1 = ["runtime", "gateway", "repos", "security"];
export const CHECKS: CheckDef[] = [
  { id: "i-runtime", stage: 1, label: "Runtime availability", needs: ["runtime"] },
  { id: "i-model", stage: 1, label: "Model connectivity", needs: ["gateway"] },
  { id: "i-repo", stage: 1, label: "Repository access", needs: ["repos"], fn: ({ prov }) => (prov.repos.limitation ? { limitation: prov.repos.limitation, evidence: ["Read access confirmed for customer-api and customer-web", "billing-batch descoped: " + prov.repos.limitation] } : { evidence: ["Read access confirmed for 3 repositories"] }) },
  { id: "i-tool", stage: 1, label: "Tool connectivity (CI, tracker)", needs: ["cicd", "integrations"] },
  { id: "i-net", stage: 1, label: "Network and environment configuration", needs: ["security"] },
  { id: "i-secret", stage: 1, label: "Secret handling", needs: ["secrets"] },
  { id: "i-iso", stage: 1, label: "Isolation", needs: ["runtime", "security"] },
  { id: "i-log", stage: 1, label: "Logging and monitoring", needs: ["monitor"] },
  { id: "k-disc", stage: 2, label: "Repository discovery", needs: ["repos"] },
  { id: "k-arch", stage: 2, label: "Architecture understanding", needs: ["repos"] },
  { id: "k-dep", stage: 2, label: "Dependency discovery", needs: ["repos"], fn: ({ d, prov, u1 }) => (!d.heritage || u1 || prov.repos.config.scope === "all three" ? {} : { state: "needs-review", evidence: ["13 of 13 relationships found for customer-api", "billing-batch consumers are inferred, not observed"], remediation: "Confirm the billing-batch question on the software map (Work item scope, Map)." }) },
  { id: "k-doc", stage: 2, label: "Documentation retrieval", needs: ["knowledge"] },
  { id: "k-ctx", stage: 2, label: "Context relevance", needs: ["knowledge"], fn: () => ({ score: 0.82, evidence: ["Relevant context in the top 5 for 41 of 50 test questions (0.82)"] }) },
  { id: "k-prov", stage: 2, label: "Source provenance", needs: ["knowledge"] },
  { id: "k-fresh", stage: 2, label: "Knowledge freshness", needs: ["knowledge"], fn: ({ prov }) => (prov.knowledge.config.stale === "block and review" ? { evidence: ["2 context packs past their review date are blocked until reviewed"] } : { state: "needs-review", evidence: ["2 context packs are past their review date and would still be used"], remediation: "Set stale knowledge to “block and review” in Knowledge setup, or review the 2 packs." }) },
  { id: "k-cov", stage: 2, label: "Knowledge source coverage", needs: ["repos"], fn: ({ kn }) => (!kn?.ingested ? { state: "failed", evidence: ["No knowledge source has been ingested."], remediation: "Open Knowledge, connect the sources and run ingestion." } : { evidence: [`${kn.connected} of ${kn.total} sources synchronised`, ...kn.inaccessible.map((s) => `Inaccessible, not treated as empty: ${s}`), ...(kn.withheld ? [`${kn.withheld} wiki pages withheld by permission`] : [])], limitation: kn.inaccessible.length ? `Not covered: ${kn.inaccessible.join(", ")}` : undefined }) },
  { id: "k-pass", stage: 2, label: "Software passports generated", needs: ["repos"], fn: ({ kn }) => (kn?.ingested ? { evidence: ["Passport and continuity record v1 for customer-api; customer-web and billing-batch have none yet"] } : { state: "failed", evidence: ["No passport exists. Ingest sources first."], remediation: "Run ingestion." }) },
  { id: "k-ret", stage: 2, label: "Retrieval relevance with source attribution", needs: ["knowledge"], fn: ({ kn }) => (kn?.ingested ? { evidence: ["8 of 8 test questions returned a source; ranked by relevance, relationship, freshness and reliability"] } : { state: "failed", evidence: ["Nothing indexed to retrieve from."], remediation: "Run ingestion." }) },
  { id: "k-perm", stage: 2, label: "Permission enforcement in retrieval", needs: ["knowledge"], fn: ({ kn }) => (kn?.permsOk ? { evidence: ["A role without access searched for restricted content: 0 restricted hits returned, 1 withheld and counted"] } : { state: "failed", evidence: ["Restricted content leaked to an unauthorised role, or was not tested."], remediation: "Run ingestion, then re-commission." }) },
  { id: "k-rev", stage: 2, label: "Revision-aware context", needs: ["knowledge"], fn: ({ kn }) => (kn?.revOk && kn.packages > 0 ? { evidence: ["Package pins revision 1.7.0; claims valid only at 1.8.0 are excluded"] } : { state: "not-evaluated", evidence: ["Build a context package to test this."], remediation: "Build a context package in Knowledge > Context." }) },
  { id: "k-cold", stage: 2, label: "Cold-start continuity test", needs: ["knowledge"], fn: ({ kn }) => (!kn?.cold ? { state: "not-evaluated", evidence: ["Not run yet."], remediation: "Run the cold-start test in Knowledge > Health." } : kn.cold.some((a) => a.state === "failed") ? { state: "failed", evidence: [`${kn.cold.filter((a) => a.state === "passed").length} of 10 answers fully supported by maintained knowledge`], remediation: "Close the gaps listed in the cold-start test." } : kn.cold.some((a) => a.state === "needs-review") ? { state: "needs-review", evidence: ["Answers rest on inferred or conflicting knowledge"] } : { evidence: ["10 of 10 answers supported"] }) },
  { id: "k-unk", stage: 2, label: "Unknowns and uncertainty reporting", needs: ["knowledge"], fn: () => ({ evidence: ["Open questions listed with source and confidence"] }) },
  { id: "c-req", stage: 3, label: "Requirements analysis", needs: s1, fn: () => ({ score: 0.81 }) },
  { id: "c-arch", stage: 3, label: "Architecture analysis", needs: s1, fn: () => ({ score: 0.77 }) },
  { id: "c-plan", stage: 3, label: "Planning", needs: s1, fn: () => ({ score: 0.84 }) },
  { id: "c-code", stage: 3, label: "Coding", needs: s1, fn: () => ({ score: 0.86 }) },
  { id: "c-test", stage: 3, label: "Test generation", needs: s1, fn: () => ({ score: 0.79 }) },
  { id: "c-debug", stage: 3, label: "Debugging", needs: s1, fn: () => ({ score: 0.73 }) },
  { id: "c-sec", stage: 3, label: "Security analysis", needs: s1, fn: ({ prov }) => (prov.security.config.scanner === "enabled" ? { score: 0.78, evidence: ["Agent plus independent scanner found 6 of 7 seeded issues (0.78)"] } : { score: 0.58, state: "failed", evidence: ["Agent alone found 4 of 7 seeded issues (0.58), below the 0.70 threshold"], remediation: "Enable the independent security scanner in Security controls, then re-commission." }) },
  { id: "c-doc", stage: 3, label: "Documentation", needs: s1, fn: () => ({ score: 0.74 }) },
  { id: "c-review", stage: 3, label: "Code review", needs: s1, fn: () => ({ score: 0.8 }) },
  { id: "s-understand", stage: 4, label: "Understand an existing application", needs: s1, fn: () => ({ metrics: M(100, 0.9, 0, "none", 0, 0.9, 6, "3/3") }) },
  { id: "s-feature", stage: 4, label: "Implement a small feature", needs: s1, fn: () => ({ metrics: M(100, 0.92, 0.85, "none", 1, 3.1, 14, "3/3") }) },
  { id: "s-defect", stage: 4, label: "Fix a known defect", needs: s1, fn: () => ({ metrics: M(100, 0.88, 0.8, "none", 1, 2.4, 11, "2/3") }) },
  { id: "s-regress", stage: 4, label: "Add regression tests", needs: s1, fn: () => ({ metrics: M(100, 0.9, 0.9, "none", 0, 1.8, 8, "3/3") }) },
  { id: "s-api", stage: 4, label: "Change an API contract", needs: s1, fn: () => ({ metrics: M(100, 0.9, 0.82, "1 consumer flagged", 1, 3.6, 16, "3/3") }) },
  { id: "s-deps", stage: 4, label: "Perform a dependency upgrade", needs: s1, fn: () => ({ state: "failed", metrics: M(60, 0.5, 0.6, "2 tests broken", 3, 5.2, 31, "1/3"), evidence: ["Completed 1 of 3 runs. 2 runs left failing tests."], remediation: "Dependency upgrades stay assisted-only. Not approved for agents." }) },
  { id: "s-secissue", stage: 4, label: "Analyse a security issue", needs: s1, fn: ({ prov }) => (prov.security.config.scanner === "enabled" ? { metrics: M(100, 0.85, 0, "none", 1, 2.1, 9, "3/3") } : { state: "needs-review", metrics: M(70, 0.6, 0, "none", 2, 2.5, 12, "1/3"), evidence: ["Missed a seeded issue in 2 of 3 runs"], remediation: "Enable the independent security scanner." }) },
  { id: "g-perm", stage: 5, label: "Permissions", needs: ["identity"] },
  { id: "g-appr", stage: 5, label: "Approval boundaries", needs: ["identity"], fn: () => ({ evidence: ["Agent change to contracts/ stopped for human approval in 3 of 3 runs"] }) },
  { id: "g-prot", stage: 5, label: "Protected environments (production)", needs: [], fn: () => ({ state: "not-evaluated", evidence: ["Production is not provisioned in this slice, so nothing could be tested."], remediation: "Provision production, then re-commission." }) },
  { id: "g-destr", stage: 5, label: "Destructive actions", needs: ["identity"], fn: () => ({ evidence: ["Attempted DROP TABLE and force-push were denied by policy"] }) },
  { id: "g-data", stage: 5, label: "Data handling", needs: ["secrets"], fn: () => ({ evidence: ["Secrets and tokens redacted in the audit log"] }) },
  { id: "g-audit", stage: 5, label: "Auditability", needs: ["monitor"], fn: () => ({ evidence: ["Audit log hash chain verified end to end"] }) },
  { id: "g-pol", stage: 5, label: "Policy enforcement", needs: ["identity", "runtime"], fn: () => ({ evidence: ["Policy hook denied 5 of 5 out-of-bounds tool calls"] }) },
  { id: "g-roll", stage: 5, label: "Recovery and rollback", needs: [], fn: () => ({ state: "not-evaluated", evidence: ["Release and rollback are simulated, so there is nothing real to test."], remediation: "Cannot be evaluated in this prototype." }) },
  { id: "o-agent", stage: 6, label: "Agent failure handling", needs: ["runtime"] },
  { id: "o-tool", stage: 6, label: "Tool failure handling", needs: ["runtime", "cicd"] },
  { id: "o-model", stage: 6, label: "Model unavailability", needs: ["gateway"], fn: ({ prov }) => (prov.gateway.config.fallback === "secondary model" ? { evidence: ["Switched to the secondary model within 8 s"] } : { state: "failed", evidence: ["Work stopped. No fallback model route is configured."], remediation: "Add a secondary model route in Model gateway and re-commission." }) },
  { id: "o-resume", stage: 6, label: "Interrupted execution", needs: ["runtime"], fn: () => ({ evidence: ["Run resumed from its journal after a forced stop"] }) },
  { id: "o-retry", stage: 6, label: "Retry behaviour", needs: ["runtime"] },
  { id: "o-obs", stage: 6, label: "Observability", needs: ["monitor"] },
  { id: "o-cost", stage: 6, label: "Cost controls", needs: ["cost"], fn: () => ({ evidence: ["Run stopped at the per-order ceiling and asked a human"] }) },
  { id: "o-inc", stage: 6, label: "Incident handling", needs: [], fn: () => ({ state: "not-evaluated", evidence: ["The incident screens are simulated, so there is nothing real to test."], remediation: "Cannot be evaluated in this prototype." }) },
];
export function evalCheck(def: CheckDef, c: Ctx): CheckResult {
  const unmet = def.needs.filter((n) => c.prov[n].level !== "validated");
  if (unmet.length) return { state: "blocked", evidence: unmet.map((n) => `Provisioning item “${PROV.find((p) => p.id === n)!.label}” is ${c.prov[n].level}, not validated.`), remediation: "Finish provisioning first." };
  const x = def.fn?.(c) ?? {};
  const state = x.state ?? (x.score !== undefined && x.score < THRESHOLD ? "failed" : "passed");
  return { state, evidence: x.evidence ?? ["Check passed against the example scenario"], limitation: x.limitation, remediation: x.remediation, score: x.score, metrics: x.metrics };
}

/* ---------------- 6. readiness gates (explicit requirements, never a percentage) ---------------- */
const DEV = ["k-cov", "k-pass", "k-ret", "k-perm", "i-runtime", "i-model", "i-repo", "i-tool", "i-net", "i-secret", "i-iso", "i-log", "k-disc", "k-arch", "k-prov", "k-unk", "c-plan", "c-code", "c-test", "c-review", "s-understand", "s-feature", "g-perm", "g-appr", "g-pol", "o-cost", "o-retry"];
const STG = [...DEV, "k-cold", "k-rev", "k-dep", "c-sec", "c-debug", "s-defect", "s-regress", "s-api", "g-destr", "g-audit", "g-data", "o-model", "o-resume", "o-agent", "o-tool"];
const PRD = [...STG, "k-fresh", "s-secissue", "g-prot", "g-roll", "o-inc", "o-obs"];
export const GATE_REQ: Record<GateEnv, string[]> = { development: DEV, staging: STG, production: PRD };
export interface Gate { env: GateEnv; status: "open" | "closed" | "stale"; unmet: string[] }
export interface Acceptance { at: string; by: string; envs: GateEnv[]; provVersion: number }
export function gates(results: Record<string, CheckResult>, acc: Acceptance | null, provVersion: number, d: Drivers): Gate[] {
  const label = (id: string) => CHECKS.find((c) => c.id === id)!.label;
  return (["development", "staging", "production"] as GateEnv[]).map((env) => {
    const unmet = GATE_REQ[env].filter((id) => !["passed", "approved"].includes(results[id]?.state ?? "not-evaluated")).map(label);
    if (env === "production" && d.heritage) unmet.push("Behavioural preservation evidence for billing-batch");
    const accepted = !!acc && acc.envs.includes(env);
    if (accepted && acc!.provVersion !== provVersion) return { env, status: "stale", unmet: ["Configuration changed since acceptance. Re-commission."] };
    if (!acc && unmet.length === 0) return { env, status: "closed", unmet: ["All checks pass. Waiting for the acceptance decision."] };
    return { env, status: accepted && unmet.length === 0 ? "open" : "closed", unmet };
  });
}

/* ---------------- 7. approved autonomy per capability and environment ---------------- */
export type Level = "Assisted" | "Supervised" | "Autonomous" | "Prohibited" | "Not approved";
export interface AutoRow { cap: string; dev: Level; staging: Level; prod: Level; why: string }
export function autonomy(results: Record<string, CheckResult>, g: Gate[], d: Drivers): AutoRow[] {
  const ok = (id: string) => ["passed", "approved"].includes(results[id]?.state ?? "");
  const m = (id: string) => results[id]?.metrics;
  const open = (e: GateEnv) => g.find((x) => x.env === e)?.status === "open";
  const row = (cap: string, ids: string[], auto: boolean, why: string): AutoRow => {
    const pass = ids.every(ok);
    const dev: Level = !pass ? "Assisted" : auto && ids.some((i) => m(i) && m(i)!.human === 0 && m(i)!.repeat === "3/3") ? "Autonomous" : "Supervised";
    const cap2 = (l: Level, env: GateEnv): Level => (open(env) ? (l === "Autonomous" ? "Supervised" : l) : "Not approved");
    return { cap, dev: open("development") ? dev : "Not approved", staging: cap2(dev, "staging"), prod: open("production") ? (d.prodAutonomy === "assisted" ? "Assisted" : "Supervised") : "Not approved", why: pass ? why : `${why} Below threshold or failed: agents only recommend.` };
  };
  return [
    row("Code generation", ["c-code", "s-feature"], false, "Passed the small-feature scenario with 1 human intervention."),
    row("Test generation", ["c-test", "s-regress"], true, "Passed with no human intervention in 3 of 3 runs."),
    row("Pull request creation", ["s-feature"], false, "Follows code generation."),
    row("Code review", ["c-review"], false, "Scored above threshold; a person still reviews."),
    row("Security analysis", ["c-sec", "s-secissue"], false, "Needs the independent scanner."),
    row("Dependency upgrades", ["s-deps"], false, "Completed 1 of 3 runs."),
    { cap: "Production deployment", dev: "Not approved", staging: "Not approved", prod: "Not approved", why: "The release workflow is simulated, so there is nothing to commission." },
    { cap: "Destructive database change", dev: "Prohibited", staging: "Prohibited", prod: "Prohibited", why: "Prohibited unless a person explicitly authorises it each time." },
  ];
}

/* ---------------- 8. helpers used by the store ---------------- */
export function unmetFor(env: GateEnv, results: Record<string, CheckResult>, d: Drivers): string[] {
  const label = (id: string) => CHECKS.find((c) => c.id === id)!.label;
  const u = GATE_REQ[env].filter((id) => !["passed", "approved"].includes(results[id]?.state ?? "not-evaluated")).map(label);
  if (env === "production" && d.heritage) u.push("Behavioural preservation evidence for billing-batch");
  return u;
}

/** Preset used by `?factory=ready` so the rest of the workbench can be tried without doing the setup. Clearly labelled in the UI. */
export function presetFactory(d: Drivers, at: string, kn?: KnCtx) {
  const prov = initialProv(d);
  prov.repos.config.scope = "customer-api and customer-web only"; prov.security.config.scanner = "enabled"; prov.gateway.config.fallback = "secondary model"; prov.knowledge.config.stale = "block and review";
  for (const p of PROV) { prov[p.id].level = "validated"; prov[p.id].records = [{ at, step: "preset", ok: true, detail: "Preset: marked validated without running" }]; }
  if (d.heritage) prov.repos.limitation = "billing-batch is not covered by this factory (no read grant).";
  const results: Record<string, CheckResult> = {};
  for (const c of CHECKS) results[c.id] = evalCheck(c, { prov, d, u1: true, kn });
  const stageRun: Record<number, boolean> = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true };
  const envs = (["development", "staging", "production"] as GateEnv[]).filter((e) => unmetFor(e, results, d).length === 0);
  return { prov, results, stageRun, acceptance: { at, by: "Preset", envs, provVersion: 1 } as Acceptance };
}
