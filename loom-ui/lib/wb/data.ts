import type { AgentDef, DiffFile, Evidence, ExtensionManifest, Fact, MapEdge, MapNode, Plan } from "./types";

// ALL DATA HERE IS EXAMPLE DATA. No repository is read; no agent is called. The scenario is scripted.

const f = (state: Fact["state"], source: string, confidence: number, updated = "2 min ago", note?: string): Fact => ({ state, source, confidence, updated, note });

export const REPO = "acme/customer-api";
export const FEATURE = "Validate the `limit` parameter on GET /customers";

export const NODES: MapNode[] = [
  { id: "cap", kind: "capability", label: "Customer management", sub: "business capability", x: 380, y: 34, fact: f("confirmed", "Declared by product owner", 0.95, "last week") },
  { id: "web", kind: "app", label: "customer-web", sub: "consumer app", x: 100, y: 128, external: true, fact: f("observed", "Gateway logs, 7 days", 0.97) },
  { id: "batch", kind: "app", label: "billing-batch", sub: "heritage COBOL job", x: 660, y: 128, external: true, fact: f("inferred", "Hostname in access log, no contract found", 0.55, "2 min ago", "Owner unknown. Cannot read this repo.") },
  { id: "svc", kind: "service", label: "customer-api", sub: "service · Node 20", x: 380, y: 128, fact: f("observed", "package.json, Dockerfile, CI config", 0.99) },
  { id: "list", kind: "api", label: "GET /customers", sub: "list endpoint", x: 240, y: 222, fact: f("observed", "contracts/openapi.yaml, route table", 0.98) },
  { id: "evt", kind: "event", label: "customer.updated", sub: "event · 2 subscribers", x: 530, y: 222, fact: f("inferred", "Publisher in code; subscribers from broker config", 0.7) },
  { id: "run", kind: "runtime", label: "p95 220 ms", sub: "1.2k req/min", x: 660, y: 222, fact: f("observed", "APM export, last 24 h", 0.9, "1 h ago") },
  { id: "tests", kind: "test", label: "Contract tests", sub: "customer-web pact · 6", x: 100, y: 320, fact: f("observed", "test/ directory, CI run #4812", 0.99) },
  { id: "handlers", kind: "module", label: "api/handlers", sub: "module · 6 files", x: 240, y: 320, fact: f("observed", "Static analysis", 0.99) },
  { id: "domain", kind: "module", label: "domain/customer", sub: "module · 4 files", x: 380, y: 320, fact: f("observed", "Static analysis", 0.99) },
  { id: "repo", kind: "module", label: "db/repository", sub: "module · 3 files", x: 530, y: 320, fact: f("observed", "Static analysis", 0.99) },
  { id: "db", kind: "datastore", label: "customers-db", sub: "Postgres 15", x: 530, y: 410, fact: f("observed", "Connection config, schema dump", 0.99) },
  { id: "adr", kind: "decision", label: "ADR-007", sub: "cursor pagination", x: 660, y: 320, fact: f("confirmed", "docs/adr/007-pagination.md", 0.95, "last month") },
];

export const EDGES: MapEdge[] = [
  { from: "cap", to: "svc", label: "realised by", fact: f("confirmed", "Declared", 0.95) },
  { from: "web", to: "list", label: "calls", fact: f("observed", "Gateway logs", 0.97) },
  { from: "batch", to: "list", label: "calls?", fact: f("inferred", "Access log hostname", 0.55) },
  { from: "svc", to: "list", label: "exposes", fact: f("observed", "Route table", 0.99) },
  { from: "svc", to: "evt", label: "publishes", fact: f("observed", "Code", 0.9) },
  { from: "batch", to: "evt", label: "subscribes?", fact: f("inferred", "Broker config", 0.5) },
  { from: "list", to: "handlers", label: "implemented by", fact: f("observed", "Static analysis", 0.99) },
  { from: "handlers", to: "domain", label: "uses", fact: f("observed", "Imports", 0.99) },
  { from: "domain", to: "repo", label: "uses", fact: f("observed", "Imports", 0.99) },
  { from: "repo", to: "db", label: "reads/writes", fact: f("observed", "Connection config", 0.99) },
  { from: "tests", to: "list", label: "verifies", fact: f("observed", "Pact file", 0.99) },
  { from: "adr", to: "list", label: "constrains", fact: f("confirmed", "ADR text", 0.95) },
  { from: "run", to: "list", label: "observes", fact: f("observed", "APM", 0.9) },
];

/** What changing GET /customers touches. Computed by hand for the example; the real engine would traverse the graph. */
export const IMPACT: Record<string, { affected: string[]; risks: string[] }> = {
  list: {
    affected: ["web", "batch", "tests", "adr", "run", "handlers"],
    risks: [
      "customer-web depends on the default page size (50). A stricter rule could break it.",
      "billing-batch is an inferred consumer with unknown owner. Its limit values are not known.",
      "ADR-007 constrains pagination style; the change must stay compatible with it.",
    ],
  },
};

export const UNKNOWNS = [
  { id: "u1", factRef: "batch", question: "Does billing-batch call GET /customers with a limit parameter?", resolvesTo: "No limit parameter. It pages with cursors (ADR-007), as confirmed by the batch owner." },
  { id: "u2", factRef: "evt", question: "Is billing-batch really a subscriber to customer.updated?", resolvesTo: "Yes, it subscribes. This change does not touch the event." },
];

export const AGENTS: AgentDef[] = [
  { id: "loom", name: "Loom", role: "Coordinator", objective: "Route work to the smallest effective set of agents and report honestly.", tools: ["plan", "assign", "ask-human"], reads: ["Work item", "Plan", "Timeline"], denied: ["Write code", "Approve own work"], autonomy: "Supervised" },
  { id: "cartographer", name: "Cartographer", role: "Repository analyst", objective: "Read the repository and build the software map with provenance.", tools: ["read-repo", "static-analysis", "read-logs"], reads: ["acme/customer-api (read)", "Gateway logs (read)"], denied: ["Write to repo", "Read billing-batch"], autonomy: "Policy-controlled (read only)" },
  { id: "builder", name: "Builder", role: "Implementer", objective: "Implement approved tasks on a branch and write tests.", tools: ["edit-files", "run-tests", "git-branch"], reads: ["Approved plan", "api/handlers", "contracts/"], denied: ["Merge", "Touch contracts/ without approval", "Deploy"], autonomy: "Supervised: approval needed for contracts/" },
  { id: "verifier", name: "Verifier", role: "Independent checker", objective: "Run gates and report what the system measured, not what Builder says.", tools: ["run-gates", "read-results"], reads: ["Branch diff", "CI results"], denied: ["Edit code", "Waive a gate"], autonomy: "Policy-controlled" },
];

export const PLAN: Plan = {
  problem: "GET /customers accepts any `limit`, including 0, negative numbers and 10,000. Large values have caused slow queries and one timeout incident.",
  requirements: [
    { id: "r1", text: "Reject limit < 1 or > 100 with a 422 and a clear error body.", on: true },
    { id: "r2", text: "Keep the default page size at 50 when `limit` is absent.", on: true },
    { id: "r3", text: "Document the bounds and the 422 response in the OpenAPI contract.", on: true },
  ],
  assumptions: [
    { id: "a1", text: "billing-batch does not send `limit` (cursor paging only).", confirmed: false, factRef: "u1" },
    { id: "a2", text: "No consumer relies on limit values above 100.", confirmed: false },
  ],
  solution: "Add bounds validation in the list handler, keep the default, update the contract, and add unit and contract tests. No schema or event changes.",
  architectureImpact: ["api/handlers: validation added", "contracts/openapi.yaml: bounds and 422 documented", "No change to domain, repository, database or events"],
  dependencies: ["customer-web (observed consumer)", "billing-batch (inferred consumer, owner unknown)", "ADR-007 cursor pagination"],
  tasks: [
    { id: "T1", title: "Add limit validation in the list handler", agent: "builder", estimate: "0.8 units", state: "queued" },
    { id: "T2", title: "Update OpenAPI contract (needs your approval)", agent: "builder", estimate: "0.6 units", state: "queued" },
    { id: "T3", title: "Write unit and contract tests", agent: "builder", estimate: "1.4 units", state: "queued" },
    { id: "T4", title: "Run gates independently", agent: "verifier", estimate: "1.2 units", state: "queued" },
  ],
  risks: [
    { id: "k1", text: "A consumer relies on a large limit.", level: "medium", mitigation: "Contract test against customer-web pact; confirm billing-batch behaviour." },
    { id: "k2", text: "Contract change is public.", level: "low", mitigation: "Builder needs explicit approval before touching contracts/." },
  ],
  estimate: { low: 3.5, high: 6.5, ceiling: 9, confidence: "Medium: two assumptions are unconfirmed" },
  acceptance: [
    { id: "c1", text: "limit=0, limit=-1 and limit=101 return 422.", on: true },
    { id: "c2", text: "No limit returns 50 items, as before.", on: true },
    { id: "c3", text: "customer-web pact still passes.", on: true },
    { id: "c4", text: "OpenAPI lint passes and documents the 422.", on: true },
  ],
  verification: ["Build and type check", "Unit tests", "Contract tests (customer-web pact)", "Regression suite", "Security scan", "Behavioural comparison of old and new responses", "Human code review"],
};

export const DIFF: DiffFile[] = [
  { path: "src/api/handlers/customers.ts", added: 14, removed: 2, note: "Validation added; default kept at 50.", lines: [
    { t: "ctx", text: "export async function listCustomers(req: Request, res: Response) {" },
    { t: "del", text: "  const limit = Number(req.query.limit ?? 50);" },
    { t: "add", text: "  const raw = req.query.limit;" },
    { t: "add", text: "  const limit = raw === undefined ? DEFAULT_LIMIT : Number(raw);" },
    { t: "add", text: "  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {" },
    { t: "add", text: "    return res.status(422).json({" },
    { t: "add", text: "      error: 'invalid_limit'," },
    { t: "add", text: "      message: `limit must be an integer from 1 to ${MAX_LIMIT}`," },
    { t: "add", text: "    });" },
    { t: "add", text: "  }" },
    { t: "ctx", text: "  const page = await repo.list({ limit, cursor: req.query.cursor });" },
    { t: "ctx", text: "  return res.json(page);" },
    { t: "ctx", text: "}" },
  ] },
  { path: "contracts/openapi.yaml", added: 9, removed: 1, note: "Bounds and 422 response documented. Public contract: approved by you.", lines: [
    { t: "ctx", text: "      parameters:" },
    { t: "ctx", text: "        - name: limit" },
    { t: "ctx", text: "          in: query" },
    { t: "del", text: "          schema: { type: integer }" },
    { t: "add", text: "          schema: { type: integer, minimum: 1, maximum: 100, default: 50 }" },
    { t: "ctx", text: "      responses:" },
    { t: "add", text: "        '422':" },
    { t: "add", text: "          description: limit outside 1–100" },
    { t: "add", text: "          content:" },
    { t: "add", text: "            application/json:" },
    { t: "add", text: "              schema: { $ref: '#/components/schemas/Error' }" },
  ] },
  { path: "test/customers.contract.test.ts", added: 31, removed: 0, note: "Unit and contract tests for the three boundaries and the default.", lines: [
    { t: "add", text: "describe('GET /customers limit', () => {" },
    { t: "add", text: "  it.each([0, -1, 101])('rejects limit=%i with 422', async (n) => {" },
    { t: "add", text: "    const res = await api.get('/customers').query({ limit: n });" },
    { t: "add", text: "    expect(res.status).toBe(422);" },
    { t: "add", text: "  });" },
    { t: "add", text: "  it('defaults to 50 when limit is absent (customer-web pact)', async () => {" },
    { t: "add", text: "    const res = await api.get('/customers');" },
    { t: "add", text: "    expect(res.status).toBe(200);" },
    { t: "add", text: "    expect(res.body.items).toHaveLength(50);" },
    { t: "add", text: "  });" },
    { t: "add", text: "});" },
  ] },
];

export const EVIDENCE: Evidence[] = [
  { id: "e-build", label: "Build and type check", group: "Build", state: "not-evaluated", required: true, source: "system", summary: "tsc and bundle", log: ["$ npm run build", "tsc --noEmit  ok", "bundle  ok  (1.9 s)"] },
  { id: "e-unit", label: "Unit tests", group: "Tests", state: "not-evaluated", required: true, source: "system", summary: "24 tests", log: ["$ npm test -- unit", "PASS  handlers/customers.test.ts (9)", "PASS  domain/customer.test.ts (15)", "Tests: 24 passed, 24 total"] },
  { id: "e-integ", label: "Integration tests", group: "Tests", state: "not-evaluated", required: true, source: "system", summary: "8 tests against a seeded database", log: ["$ npm test -- integration", "PASS  repository.int.test.ts (8)", "Tests: 8 passed, 8 total"] },
  { id: "e-contract", label: "Contract tests (customer-web pact)", group: "Tests", state: "not-evaluated", required: true, source: "system", summary: "6 interactions", log: ["$ npm run pact:verify", "6 interactions, 0 failures"] },
  { id: "e-regress", label: "Regression suite", group: "Tests", state: "not-evaluated", required: true, source: "system", summary: "112 tests", log: ["$ npm test -- regression", "Tests: 112 passed, 112 total"] },
  { id: "e-sec", label: "Security scan", group: "Security", state: "not-evaluated", required: true, source: "system", summary: "SAST and dependency audit", log: ["$ semgrep --config auto src/", "0 findings", "$ npm audit --omit=dev", "0 high, 0 critical (1 low in a dev-only path)"] },
  { id: "e-quality", label: "Quality checks", group: "Quality", state: "not-evaluated", required: true, source: "system", summary: "lint, coverage, complexity", log: ["eslint: 0 errors", "coverage on changed lines: 100%", "cyclomatic complexity of listCustomers: 4"] },
  { id: "e-behave", label: "Behavioural comparison", group: "Quality", state: "not-evaluated", required: true, source: "system", summary: "Old vs new responses over 40 recorded requests", log: ["replayed 40 recorded gateway requests", "38 identical", "2 differ: limit=500 now 422 (expected)", "0 unexpected differences"] },
  { id: "e-human", label: "Human code review", group: "Review", state: "not-evaluated", required: true, source: "human", summary: "All three changed files reviewed", log: ["Reviewer must open each changed file in the Code view."] },
  { id: "e-deploy", label: "Deployment evidence", group: "Release", state: "not-evaluated", required: false, source: "system", summary: "Optional. No deploy station in this preview.", log: ["No deployment station is connected. This item stays not evaluated."] },
];

export const EXTENSIONS: ExtensionManifest[] = [
  { id: "api-management", name: "API management", version: "1.2.0", publisher: "Acme Platform", blurb: "Contract catalogue, consumer map and breaking-change checks.",
    capabilities: ["Read API contracts", "Diff contracts"], permissions: ["read:contracts"], regions: ["centre", "right", "bar"],
    config: [{ key: "catalogue", label: "Catalogue URL", value: "https://apis.acme.example/catalogue" }],
    contributes: { views: [{ id: "x-contracts", label: "API contracts", component: "ext.contracts" }], panels: [{ id: "x-api", label: "API", component: "ext.apiPanel" }], commands: [{ id: "api-diff", label: "/api diff: compare contract versions", run: "Show the API contract diff" }] }, orgApproved: true },
  { id: "observability", name: "Observability", version: "0.9.3", publisher: "Acme Platform", blurb: "Runtime signals for any selected service.",
    capabilities: ["Read APM metrics"], permissions: ["read:apm"], regions: ["right"],
    config: [{ key: "window", label: "Window", value: "24h" }],
    contributes: { panels: [{ id: "x-runtime", label: "Runtime", component: "ext.runtimePanel" }], commands: [{ id: "slo", label: "/slo: show SLO status for the selection", run: "Show SLO status" }] }, orgApproved: true },
  { id: "kubernetes", name: "Kubernetes", version: "2.0.1", publisher: "Acme Platform", blurb: "Cluster and rollout context. Read only in this preview.",
    capabilities: ["Read workloads"], permissions: ["read:cluster"], regions: ["right", "bar"],
    config: [{ key: "context", label: "Kube context", value: "prod-eu-1" }],
    contributes: { commands: [{ id: "k8s", label: "/k8s: show workloads for the selected service", run: "Show workloads" }] }, orgApproved: true },
  { id: "mainframe", name: "Mainframe and legacy", version: "0.3.0", publisher: "Third party (VendorCo)", blurb: "COBOL and JCL analysis for heritage systems like billing-batch.",
    capabilities: ["Parse COBOL", "Read JCL"], permissions: ["read:mainframe-repos"], regions: ["centre"],
    config: [], contributes: { agents: ["cobol-analyst"] }, orgApproved: false },
];
