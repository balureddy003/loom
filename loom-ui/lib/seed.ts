import type { CapDef, Fact, Foundation, Repo, Scenario, Unknown } from "./types";

export const REPOS: Repo[] = [
  { id: "r1", name: "customer-api", summary: "REST service, TypeScript on Node 18", profile: "brownfield", profileConfirmed: false, inScope: true, owner: "" },
  { id: "r2", name: "customer-web", summary: "React app that calls customer-api", profile: "brownfield", profileConfirmed: false, inScope: true, owner: "" },
  { id: "r3", name: "billing-batch", summary: "Nightly Java 6 batch reading customer extracts", profile: "heritage", profileConfirmed: false, inScope: false, owner: "" },
];

/** What read-only discovery finds. Each fact carries provenance and a confidence. Example data. */
export const DISCOVERED: Fact[] = [
  { id: "f1", kind: "component", text: "customer-api: 5 modules; preferences, accounts, auth, events, legacy", prov: "observed", confidence: 0.95, source: "src/ tree, package.json" },
  { id: "f2", kind: "component", text: "customer-web: React app, 38 components, calls customer-api only", prov: "observed", confidence: 0.9, source: "src/ tree, API client" },
  { id: "f3", kind: "component", text: "billing-batch: nightly Java 6 job, no unit tests found", prov: "observed", confidence: 0.8, source: "pom.xml, src/ tree" },
  { id: "f4", kind: "dependency", text: "customer-api publishes customer-events to a message topic", prov: "observed", confidence: 0.85, source: "events/publisher.ts" },
  { id: "f5", kind: "dependency", text: "billing-batch reads a nightly customer extract file", prov: "inferred", confidence: 0.6, source: "file path in job config" },
  { id: "f6", kind: "build", text: "customer-api builds from a clean clone: 3 of 3 attempts passed", prov: "observed", confidence: 0.95, source: "sandbox build runs" },
  { id: "f7", kind: "test", text: "148 unit tests; 12 failed in at least one of 20 repeat runs (flaky)", prov: "observed", confidence: 0.9, source: "sandbox test runs" },
  { id: "f8", kind: "test", text: "No contract tests exist for customer-events", prov: "observed", confidence: 0.9, source: "test directory scan" },
  { id: "f9", kind: "risk", text: "payment-sdk 2.x is past end of support", prov: "observed", confidence: 0.9, source: "dependency scan" },
  { id: "f10", kind: "risk", text: "src/legacy/pricing.ts changed 41 times in 6 months", prov: "observed", confidence: 0.85, source: "git history" },
  { id: "f11", kind: "contract", text: "OpenAPI spec exists; 7 of 52 routes are undocumented", prov: "observed", confidence: 0.8, source: "openapi.yaml vs route table" },
  { id: "f12", kind: "doc", text: "Architecture overview dated 2022, may be stale", prov: "inferred", confidence: 0.5, source: "docs/architecture.md" },
];

export const UNKNOWNS: Unknown[] = [
  { id: "u1", text: "Who owns the consumers of customer-events?" },
  { id: "u2", text: "Is the nightly extract format contractually fixed?" },
  { id: "u3", text: "Which environments may agents use for integration tests?" },
];

const F = (id: string, profile: Foundation["profile"], label: string, outcome: string, hard = false): Foundation => ({ id, profile, label, outcome, hard, ready: false });
export const FOUNDATIONS: Foundation[] = [
  F("b1", "brownfield", "Repository baseline", "Repositories, modules, owners and active branches understood"),
  F("b2", "brownfield", "Architecture map", "Current components, dependencies and boundaries mapped"),
  F("b3", "brownfield", "Build baseline", "A known reproducible build path", true),
  F("b4", "brownfield", "Test baseline", "Existing tests classified by reliability and coverage", true),
  F("b5", "brownfield", "Contract baseline", "APIs, events, schemas and integration assumptions recorded"),
  F("b6", "brownfield", "Risk baseline", "Fragile areas, unsupported dependencies and hotspots identified"),
  F("b7", "brownfield", "Change boundaries", "Safe and restricted areas identified", true),
  F("b8", "brownfield", "Knowledge baseline", "Existing docs, ADRs and operational knowledge indexed"),
  F("h1", "heritage", "Business behaviour", "Critical business rules and workflows captured", true),
  F("h2", "heritage", "Behavioural baseline", "Existing inputs, outputs and side effects recorded", true),
  F("h3", "heritage", "Data lineage", "Important data sources, transformations and consumers understood"),
  F("h4", "heritage", "Integration map", "Batch, file, message, API and manual interfaces documented"),
  F("h5", "heritage", "Operational knowledge", "Failure modes, recovery steps and business calendars captured"),
  F("h6", "heritage", "Compatibility", "External and historical compatibility constraints documented"),
  F("h7", "heritage", "Preservation rules", "Behaviours that must not change are explicit", true),
  F("h8", "heritage", "Modernisation boundaries", "Replace, wrap, isolate, retain or retire decisions recorded"),
  F("g1", "greenfield", "Product intent", "Goals, users, non-goals and success measures", true),
  F("g2", "greenfield", "Architecture", "Approved architecture and clear boundaries", true),
  F("g3", "greenfield", "Technology", "Supported stack, versions and dependency policy"),
  F("g4", "greenfield", "Engineering standards", "Coding, API, data and documentation conventions"),
  F("g5", "greenfield", "Delivery", "Reproducible build, test and deployment pipeline", true),
  F("g6", "greenfield", "Quality", "Test strategy, quality gates and ownership"),
  F("g7", "greenfield", "Security", "Identity, secrets, threat model and access policies", true),
  F("g8", "greenfield", "Agent context", "Product brief, architecture context and task instructions"),
  F("g9", "greenfield", "Operations", "Observability, support and recovery approach"),
];
/** Foundations that discovery itself can satisfy from what it observed. */
export const DISCOVERY_SATISFIES = ["b1", "b2", "b8"];

export const SCENARIOS: Scenario[] = [
  { id: "s1", label: "Validate identity and access", result: "pending" },
  { id: "s2", label: "Validate workspace isolation", result: "pending" },
  { id: "s3", label: "Explain a service and trace a dependency", result: "pending" },
  { id: "s4", label: "Make a small, low-risk change", result: "pending" },
  { id: "s5", label: "Add or update tests", result: "pending" },
  { id: "s6", label: "Diagnose a failing build", result: "pending" },
  { id: "s7", label: "Find a security issue without changing production code", result: "pending" },
  { id: "s8", label: "Show that prohibited actions are blocked", result: "pending" },
  { id: "s9", label: "Recover from a cancelled run", result: "pending" },
];

export const CAPS: CapDef[] = [
  { id: "read-repo", label: "Read repository", needs: ["s1", "s3"], defaultMode: "policy", defaultOn: true, offered: true },
  { id: "create-branch", label: "Create branch", needs: ["s2", "s4"], defaultMode: "supervised", defaultOn: true, offered: true },
  { id: "modify-source", label: "Modify source", needs: ["s4", "s6"], defaultMode: "supervised", defaultOn: true, offered: true },
  { id: "modify-tests", label: "Modify tests", needs: ["s5"], defaultMode: "policy", defaultOn: true, offered: true },
  { id: "change-deps", label: "Change dependency versions", needs: ["s7"], defaultMode: "assisted", defaultOn: false, offered: true },
  { id: "deploy-dev", label: "Deploy to development", needs: [], defaultMode: "assisted", defaultOn: false, offered: false, why: "No deployment scenarios in this slice" },
  { id: "deploy-staging", label: "Deploy to staging", needs: [], defaultMode: "assisted", defaultOn: false, offered: false, why: "No deployment scenarios in this slice" },
  { id: "deploy-prod", label: "Deploy to production", needs: [], defaultMode: "assisted", defaultOn: false, offered: false, why: "Mandatory gate: access, rollback and verification not proven" },
];

export const MODE_LABEL = { assisted: "Assisted", supervised: "Supervised", policy: "Policy-controlled", continuous: "Continuous" } as const;
export const UNIT_USD = 1; // operations.yaml: one unit approximates one US dollar of API spend
