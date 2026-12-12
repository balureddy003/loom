/**
 * Knowledge and continuity engine.
 * The RULES are real and deterministic: line diff, lexical+metadata+relationship retrieval, permission filtering,
 * revision-aware passport, context-package assembly, cold-start evaluation, health. The SOURCES, DOCUMENT TEXT and
 * AI drafts are scripted example data: nothing is read from a real repository, wiki or model.
 * Names follow docs/software-continuity-architecture.md (SoftwareAsset, ContinuityRecord, claims, evidence).
 */
export type KState = "discovered" | "extracted" | "draft" | "under-review" | "approved" | "published" | "superseded" | "stale" | "archived" | "disputed";
export type FactStatus = "source-confirmed" | "independently-verified" | "human-confirmed" | "inferred" | "unverified" | "conflicting" | "stale";
export const REVS = ["1.7.0", "1.8.0"] as const;
export type Rev = (typeof REVS)[number];
export const ACCEPTED: FactStatus[] = ["source-confirmed", "independently-verified", "human-confirmed"];

export interface Source { id: string; name: string; cls: "engineering" | "enterprise" | "operational" | "human"; location: string; status: "not-connected" | "connected" | "inaccessible" | "synced"; items: number | null; excluded: number; rev: string; lastSync: string; access: string; note: string }
export interface DocVersion { v: number; at: string; by: string; body: string; note: string; rev: string }
export interface Doc { id: string; title: string; type: string; state: KState; steward: string; sourceId: string; restricted: boolean; reviewBy: string; origin: "source" | "loom" | "ai-draft"; versions: DocVersion[]; comments?: { by: string; at: string; text: string }[]; asset: string; /** Roles that wrote or submitted the unapproved version. None of them may approve it. */ authors?: string[] }
export interface Claim { id: string; section: "intent" | "behaviour" | "architecture" | "operations" | "continuity" | "quality"; kind: string; statement: string; status: FactStatus; src: string; from: Rev; to?: Rev; trigger: string; docs: string[] }
export interface Evidence { id: string; claim: string; source: string; loc: string; method: string; status: string; rev: string; at: string; by: string }
export interface RecordVersion { v: number; rev: Rev; at: string; by: string; note: string }
export interface KEvent { at: string; kind: string; text: string }

export const SOURCES: Source[] = [
  { id: "s-git-api", name: "Git: customer-api", cls: "engineering", location: "github.com/acme/customer-api", status: "not-connected", items: 214, excluded: 0, rev: "4f2a9c1", lastSync: "never", access: "read", note: "Code, README, OpenAPI, CI, tests" },
  { id: "s-git-web", name: "Git: customer-web", cls: "engineering", location: "github.com/acme/customer-web", status: "not-connected", items: 96, excluded: 0, rev: "b81d0e7", lastSync: "never", access: "read", note: "Consumer of customer-api" },
  { id: "s-git-batch", name: "Git: billing-batch (heritage)", cls: "engineering", location: "mainframe-scm/billing-batch", status: "not-connected", items: null, excluded: 0, rev: "—", lastSync: "never", access: "no grant", note: "Heritage repository. No read grant." },
  { id: "s-wiki", name: "Confluence: Platform wiki", cls: "enterprise", location: "acme.atlassian.net/wiki/platform", status: "not-connected", items: 120, excluded: 14, rev: "space v212", lastSync: "never", access: "read (security space excluded)", note: "14 pages withheld by permission" },
  { id: "s-issues", name: "GitHub Issues", cls: "enterprise", location: "github.com/acme/customer-api/issues", status: "not-connected", items: 340, excluded: 0, rev: "—", lastSync: "never", access: "read", note: "Defects and decisions in threads" },
  { id: "s-logs", name: "Gateway logs (7 days)", cls: "operational", location: "gateway/acme-prod/access", status: "not-connected", items: 1, excluded: 0, rev: "window", lastSync: "never", access: "read-only", note: "Who calls which endpoint" },
  { id: "s-human", name: "Handover interviews", cls: "human", location: "recorded in Loom", status: "not-connected", items: 2, excluded: 0, rev: "—", lastSync: "never", access: "manual", note: "Not synchronised; entered by people" },
];
export const PIPELINE = ["Discover sources", "Connect and authenticate", "Identify available content", "Extract documents and metadata", "Parse and structure", "Identify relationships", "Detect duplicates", "Classify knowledge", "Find stale or conflicting information", "Index for retrieval", "Validate provenance", "Publish into scope"];

const v = (n: number, body: string, rev = "1.7.0", by = "Source", note = "Imported", at = "ingestion"): DocVersion => ({ v: n, at, by, body, note, rev });
export const DOCS: Doc[] = [
  { id: "d-readme", title: "customer-api README", type: "Developer guide", state: "published", steward: "Customer platform team", sourceId: "s-git-api", restricted: false, reviewBy: "2027-03-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# customer-api\n\nServes customer records to customer-web and internal tools.\n\n## Build and test\n- `npm ci && npm run build`\n- `npm test` (unit), `npm run pact:verify` (contract)\n")] },
  { id: "d-adr7", title: "ADR-007: cursor pagination", type: "ADR", state: "approved", steward: "Architecture group", sourceId: "s-git-api", restricted: false, reviewBy: "2027-06-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# ADR-007: cursor pagination\n\nDecision: list endpoints use cursor pagination.\nWhy: offset paging was slow on large tables.\nAlternatives rejected: offset paging, keyset by id only.\n")] },
  { id: "d-apiref", title: "GET /customers API reference", type: "API documentation", state: "published", steward: "Customer platform team", sourceId: "s-git-api", restricted: false, reviewBy: "2027-03-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# GET /customers\n\nReturns a page of customers.\n\n## Parameters\n- `limit` (integer): page size. Default 50.\n- `cursor` (string): continue from a previous page.\n\n## Responses\n- 200: page of customers\n")] },
  { id: "d-arch", title: "customer-api architecture overview", type: "Architecture document", state: "stale", steward: "Customer platform team", sourceId: "s-wiki", restricted: false, reviewBy: "2026-09-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# Architecture\n\nHandlers call the domain layer, which uses the repository.\nData lives in the `customers-v1` database.\n", "1.5.0")] },
  { id: "d-guide", title: "Pagination guide", type: "User guide", state: "disputed", steward: "Customer platform team", sourceId: "s-wiki", restricted: false, reviewBy: "2027-01-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# Pagination guide\n\nList endpoints return 25 items per page unless you pass `limit`.\nUse the `cursor` from the last page to continue.\n", "1.4.0")] },
  { id: "d-secpol", title: "Customer data handling policy", type: "Security assessment", state: "published", steward: "Security group", sourceId: "s-wiki", restricted: true, reviewBy: "2027-01-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# Customer data handling\n\nCustomer data must stay in the EU. Logs must not contain personal data.\n")] },
  { id: "d-testplan", title: "Testing strategy", type: "Test plan", state: "under-review", steward: "Customer platform team", sourceId: "s-git-api", restricted: false, reviewBy: "2027-02-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# Testing strategy\n\nUnit tests for handlers and domain. Pact tests for consumers.\n")] },
  { id: "d-release", title: "Release notes 1.7.0", type: "Release notes", state: "published", steward: "Customer platform team", sourceId: "s-git-api", restricted: false, reviewBy: "2027-12-01", origin: "source", asset: "customer-api",
    versions: [v(1, "# 1.7.0\n\n- Added cursor to GET /customers.\n")] },
  { id: "d-batch", title: "billing-batch handover interview", type: "Historical knowledge", state: "draft", steward: "unassigned", sourceId: "s-human", restricted: false, reviewBy: "2026-12-31", origin: "source", asset: "billing-batch",
    versions: [v(1, "# Interview notes\n\nThe nightly job reads customers through the list endpoint. Rounding rule: halves round up. Not yet confirmed.\n", "—")] },
];
export const RUNBOOK_BODY = "# Runbook: deploy and roll back customer-api\n\n## Deploy\n1. Merge to main. GitHub Actions builds and tests.\n2. The `deploy` workflow promotes the image to eu-west-1.\n\n## Roll back\n1. Re-run the `deploy` workflow with the previous image tag.\n2. Check p95 latency and error rate for 15 minutes.\n\n## Contacts\nCustomer platform team on-call.\n";
export const APIREF_V2 = "# GET /customers\n\nReturns a page of customers.\n\n## Parameters\n- `limit` (integer, 1 to 100): page size. Default 50.\n- `cursor` (string): continue from a previous page.\n\n## Responses\n- 200: page of customers\n- 422: `limit` is outside 1 to 100\n";
export const GUIDE_FIX = "# Pagination guide\n\nList endpoints return 50 items per page unless you pass `limit` (1 to 100).\nUse the `cursor` from the last page to continue.\n";

export const CLAIMS: Claim[] = [
  { id: "i1", section: "intent", kind: "intent", statement: "customer-api is the single source of customer records for customer-web and internal tools.", status: "source-confirmed", src: "d-readme", from: "1.7.0", trigger: "README change", docs: ["d-readme"] },
  { id: "i2", section: "intent", kind: "intent", statement: "Out of scope: billing calculations.", status: "inferred", src: "code structure", from: "1.7.0", trigger: "New module outside customer scope", docs: [] },
  { id: "b1", section: "behaviour", kind: "behaviour", statement: "GET /customers returns pages with a default size of 50.", status: "independently-verified", src: "pact: customer-web (6 interactions)", from: "1.7.0", trigger: "Contract change", docs: ["d-apiref"] },
  { id: "b1c", section: "behaviour", kind: "behaviour", statement: "The pagination guide says the default page size is 25.", status: "conflicting", src: "d-guide", from: "1.7.0", trigger: "Guide or contract change", docs: ["d-guide"] },
  { id: "b2", section: "behaviour", kind: "behaviour", statement: "`limit` accepts any integer, including 0 and negative numbers.", status: "source-confirmed", src: "src/api/handlers/customers.ts@4f2a9c1", from: "1.7.0", to: "1.8.0", trigger: "Handler change", docs: ["d-apiref"] },
  { id: "b2n", section: "behaviour", kind: "behaviour", statement: "`limit` outside 1 to 100 returns 422. The default stays 50.", status: "independently-verified", src: "contract test + unit tests, work item “Validate limit”", from: "1.8.0", trigger: "Handler change", docs: ["d-apiref"] },
  { id: "inv1", section: "behaviour", kind: "invariant", statement: "Cursors issued by an older release must keep working (ADR-007).", status: "inferred", src: "d-adr7", from: "1.7.0", trigger: "Pagination change", docs: ["d-adr7"] },
  { id: "a1", section: "architecture", kind: "architecture", statement: "Handlers call the domain layer, which uses the repository over Postgres 15 (customers-db).", status: "source-confirmed", src: "static analysis@4f2a9c1", from: "1.7.0", trigger: "Module change", docs: [] },
  { id: "a2", section: "architecture", kind: "architecture", statement: "The architecture document says data lives in `customers-v1`, which no longer exists.", status: "stale", src: "d-arch", from: "1.7.0", trigger: "Schema change", docs: ["d-arch"] },
  { id: "dep1", section: "architecture", kind: "dependency", statement: "customer-web calls GET /customers.", status: "independently-verified", src: "gateway logs, 7 days", from: "1.7.0", trigger: "New consumer in logs", docs: [] },
  { id: "dep2", section: "architecture", kind: "dependency", statement: "billing-batch calls GET /customers.", status: "inferred", src: "access-log hostname; no contract", from: "1.7.0", trigger: "Owner access", docs: [] },
  { id: "op1", section: "operations", kind: "operation", statement: "Built and deployed by GitHub Actions to AWS eu-west-1.", status: "source-confirmed", src: ".github/workflows/deploy.yml", from: "1.7.0", trigger: "Workflow change", docs: [] },
  { id: "op2", section: "operations", kind: "unknown", statement: "No deployment or rollback runbook was found.", status: "unverified", src: "searched 7 sources", from: "1.7.0", trigger: "Runbook published", docs: [] },
  { id: "op3", section: "operations", kind: "operation", statement: "p95 latency 220 ms at about 1.2k requests per minute.", status: "independently-verified", src: "APM export, 24 h", from: "1.7.0", trigger: "Weekly", docs: [] },
  { id: "c1", section: "continuity", kind: "decision", statement: "Cursor pagination was chosen over offset because offset paging was slow at scale.", status: "human-confirmed", src: "d-adr7 (approved)", from: "1.7.0", trigger: "ADR superseded", docs: ["d-adr7"] },
  { id: "c2", section: "continuity", kind: "unknown", statement: "Who owns billing-batch is not known.", status: "unverified", src: "no ownership record", from: "1.7.0", trigger: "Owner found", docs: [] },
  { id: "q1", section: "quality", kind: "evidence", statement: "6 contract interactions pass at 1.7.0.", status: "independently-verified", src: "CI run #4812", from: "1.7.0", trigger: "Each release", docs: [] },
  { id: "q2", section: "quality", kind: "unknown", statement: "No security scan evidence is recorded.", status: "unverified", src: "searched CI artefacts", from: "1.7.0", trigger: "Scan added", docs: [] },
];
export const EVIDENCE: Evidence[] = [
  { id: "ev1", claim: "b1", source: "pact: customer-web", loc: "pacts/customer-web.json", method: "Contract test", status: "passed", rev: "1.7.0", at: "CI #4812", by: "System" },
  { id: "ev2", claim: "dep1", source: "gateway logs", loc: "7-day window", method: "Runtime observation", status: "observed", rev: "1.7.0", at: "ingestion", by: "System" },
  { id: "ev3", claim: "a1", source: "static analysis", loc: "src/ (4f2a9c1)", method: "Code analysis", status: "observed", rev: "1.7.0", at: "ingestion", by: "Cartographer (agent)" },
  { id: "ev4", claim: "c1", source: "ADR-007", loc: "docs/adr/007-pagination.md", method: "Human approval of ADR", status: "approved", rev: "1.7.0", at: "last month", by: "Architecture group" },
  { id: "ev5", claim: "q1", source: "CI", loc: "run #4812", method: "Test run", status: "passed", rev: "1.7.0", at: "CI #4812", by: "System" },
];

/* ---------------- diff ---------------- */
export interface DiffRow { t: "same" | "add" | "del"; text: string }
export function lineDiff(a: string, b: string): DiffRow[] {
  const x = a.split("\n"), y = b.split("\n"); const n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: DiffRow[] = []; let i = 0, j = 0;
  while (i < n && j < m) { if (x[i] === y[j]) { out.push({ t: "same", text: x[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: "del", text: x[i++] }); else out.push({ t: "add", text: y[j++] }); }
  while (i < n) out.push({ t: "del", text: x[i++] }); while (j < m) out.push({ t: "add", text: y[j++] });
  return out;
}

/* ---------------- passport ---------------- */
const rank = (r: string) => REVS.indexOf(r as Rev);
export function claimsAt(claims: Claim[], rev: Rev): Claim[] { return claims.filter((c) => rank(c.from) <= rank(rev) && (!c.to || rank(c.to) > rank(rev))); }

/* ---------------- retrieval ---------------- */
export interface Hit { id: string; kind: "document" | "claim" | "code"; title: string; snippet: string; score: number; parts: { lexical: number; relation: number; freshness: number; reliability: number }; status: string; source: string; rev: string }
const CODE = [
  { id: "code-h", title: "src/api/handlers/customers.ts", text: "listCustomers reads limit from the query string default 50 passes limit and cursor to the repository", rev: "4f2a9c1" },
  { id: "code-r", title: "src/db/repository.ts", text: "list limit cursor query customers table ordered by id uses cursor", rev: "4f2a9c1" },
  { id: "code-p", title: "pacts/customer-web.json", text: "GET /customers without limit expects 200 and 50 items", rev: "4f2a9c1" },
];
const tok = (s: string) => s.toLowerCase().replace(/[^a-z0-9/ ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);
export function search(q: string, f: { type: string; state: string }, canRestricted: boolean, near: string | null, docs: Doc[], claims: Claim[], rev: Rev): { hits: Hit[]; withheld: number } {
  const terms = tok(q); if (!terms.length) return { hits: [], withheld: 0 };
  const lex = (text: string, title: string) => { const t = new Set(tok(text)); const ti = new Set(tok(title)); return terms.reduce((n, w) => n + (t.has(w) ? 1 : 0) + (ti.has(w) ? 1.5 : 0), 0) / terms.length; };
  const hits: Hit[] = []; let withheld = 0;
  for (const d of docs) {
    const cur = d.versions[d.versions.length - 1]; const l = lex(cur.body, d.title); if (l <= 0) continue;
    if (d.restricted && !canRestricted) { withheld++; continue; }
    if ((f.type && d.type !== f.type) || (f.state && d.state !== f.state)) continue;
    const fresh = d.state === "stale" || d.state === "disputed" ? -0.5 : d.state === "published" || d.state === "approved" ? 0.2 : 0;
    const rel = near && (d.asset === near || d.title.toLowerCase().includes(near.toLowerCase())) ? 0.4 : 0;
    const rely = d.origin === "ai-draft" ? -0.4 : d.state === "published" || d.state === "approved" ? 0.2 : 0;
    hits.push({ id: d.id, kind: "document", title: d.title, snippet: cur.body.split("\n").find((x) => terms.some((w) => x.toLowerCase().includes(w))) ?? cur.body.split("\n")[0], score: l + rel + fresh + rely, parts: { lexical: l, relation: rel, freshness: fresh, reliability: rely }, status: d.state, source: d.sourceId, rev: cur.rev });
  }
  for (const c of claimsAt(claims, rev)) {
    const l = lex(c.statement, c.kind); if (l <= 0 || f.type || f.state) continue;
    const rely = ACCEPTED.includes(c.status) ? 0.3 : -0.3; const fresh = c.status === "stale" ? -0.5 : 0;
    hits.push({ id: c.id, kind: "claim", title: `${c.kind}: ${c.statement.slice(0, 70)}`, snippet: c.statement, score: l + rely + fresh + 0.2, parts: { lexical: l, relation: 0.2, freshness: fresh, reliability: rely }, status: c.status, source: c.src, rev });
  }
  for (const c of CODE) { const l = lex(c.text, c.title); if (l <= 0 || f.type || f.state) continue; hits.push({ id: c.id, kind: "code", title: c.title, snippet: c.text, score: l + 0.2, parts: { lexical: l, relation: 0.2, freshness: 0, reliability: 0.2 }, status: "source-confirmed", source: "s-git-api", rev: c.rev }); }
  return { hits: hits.sort((a, b) => b.score - a.score).slice(0, 8), withheld };
}

/* ---------------- context packages ---------------- */
export interface PkgItem { id: string; label: string; kind: string; source: string; rev: string; included: boolean; why: string; warn?: string }
export interface Pkg { id: string; version: number; agent: string; at: string; workItem: string; rev: string; items: PkgItem[]; hash: string }
const hash = (s: string) => { let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, "0"); };
export function buildPackage(agent: string, canRestricted: boolean, docs: Doc[], claims: Claim[], rev: Rev, version: number, at: string, sources: Source[]): Pkg {
  const doc = (id: string) => docs.find((d) => d.id === id);
  const items: PkgItem[] = [];
  const add = (id: string, label: string, kind: string, source: string, r: string, ok: boolean, why: string, warn?: string) => items.push({ id, label, kind, source, rev: r, included: ok, why, warn });
  const apiref = doc("d-apiref")!; add("d-apiref", apiref.title, "API specification", "s-git-api", apiref.versions.at(-1)!.rev, true, "The API being changed");
  add("pact", "Contract tests (customer-web pact)", "Regression tests", "s-git-api", "4f2a9c1", true, "Consumers that must keep passing");
  add("dep1", "Consumer: customer-web (observed)", "API consumers", "s-logs", "7-day window", true, "Verified consumer");
  const batch = sources.find((s) => s.id === "s-git-batch")!; add("dep2", "Consumer: billing-batch (inferred)", "API consumers", "s-logs", "7-day window", true, "Possible consumer; inferred", "Inferred, not verified");
  add("src-h", "src/api/handlers/customers.ts", "Source code", "s-git-api", "4f2a9c1", agent !== "verifier", agent === "verifier" ? "Verifier reads results, not the implementation" : "The code to change");
  add("adr7", "ADR-007: cursor pagination", "ADR", "s-git-api", "1.7.0", true, "Constrains pagination changes");
  const arch = doc("d-arch")!; add("d-arch", arch.title, "Architecture", "s-wiki", arch.versions.at(-1)!.rev, arch.state !== "stale" || agent === "cartographer", arch.state === "stale" ? "Stale: references a database that no longer exists" : "Architecture context", arch.state === "stale" ? "Stale since " + arch.reviewBy : undefined);
  const sec = doc("d-secpol")!; add("d-secpol", sec.title, "Security policy", "s-wiki", "v212", canRestricted, canRestricted ? "Applies to customer data" : "Withheld: restricted; the requesting role has no access");
  add("conv", "Engineering conventions (Loom context pack)", "Coding standards", "factories/loom-core/context", "0.1.0", true, "Coding standards for the change");
  add("batch", "billing-batch code and behaviour", "Heritage knowledge", "s-git-batch", "—", batch.status === "synced", batch.status === "synced" ? "Heritage context" : "Unavailable: source inaccessible (no read grant). Not treated as empty.");
  add("runbook", "Deployment runbook", "Operational knowledge", "—", "—", doc("d-runbook")?.state === "published", doc("d-runbook")?.state === "published" ? "How the change is deployed" : "Missing: no runbook exists");
  const sig = items.filter((i) => i.included).map((i) => i.id + "@" + i.rev).join("|") + "|" + rev + "|" + agent;
  return { id: "ctx-" + hash(sig), version, agent, at, workItem: "Validate the limit parameter on GET /customers", rev, items, hash: hash(sig) };
}

/* ---------------- cold start ---------------- */
export interface Q { id: string; q: string; needs: { claim?: string; doc?: string; present?: string }[] }
export const QUESTIONS: Q[] = [
  { id: "q1", q: "Why does the software exist?", needs: [{ claim: "i1" }, { claim: "i2" }] },
  { id: "q2", q: "How does it behave?", needs: [{ claim: "b1" }, { claim: "b1c" }, { claim: "b2|b2n" }] },
  { id: "q3", q: "What is its architecture?", needs: [{ claim: "a1" }, { doc: "d-arch" }] },
  { id: "q4", q: "What are its dependencies and consumers?", needs: [{ claim: "dep1" }, { claim: "dep2" }] },
  { id: "q5", q: "Which invariants must hold?", needs: [{ claim: "inv1" }] },
  { id: "q6", q: "Why were the important decisions made?", needs: [{ claim: "c1" }, { doc: "d-adr7" }] },
  { id: "q7", q: "How do I build and test it?", needs: [{ doc: "d-readme" }, { claim: "q1" }] },
  { id: "q8", q: "How do I deploy and operate it?", needs: [{ claim: "op1" }, { claim: "op2" }, { doc: "d-runbook" }] },
  { id: "q9", q: "What risks and unknowns remain?", needs: [{ present: "c2" }, { present: "q2" }] },
  { id: "q10", q: "What must I consider before changing it?", needs: [{ claim: "inv1" }, { claim: "dep1" }, { claim: "dep2" }, { claim: "q1" }] },
];
export interface Answer { q: Q; state: "passed" | "needs-review" | "failed"; text: string; cites: string[]; gaps: string[] }
export function coldStart(docs: Doc[], claims: Claim[], rev: Rev, canRestricted: boolean): Answer[] {
  const cur = claimsAt(claims, rev);
  return QUESTIONS.map((q) => {
    const cites: string[] = [], gaps: string[] = [], parts: string[] = []; let weak = false, miss = false;
    for (const n of q.needs) {
      if (n.present) { const c = cur.find((x) => x.id === n.present); if (c) { parts.push(`Known unknown: ${c.statement}`); cites.push(c.src); } else { miss = true; gaps.push(`Claim ${n.present} is absent.`); } continue; }
      if (n.claim) {
        const ids = n.claim.split("|"); const c = cur.find((x) => ids.includes(x.id));
        if (!c) { miss = true; gaps.push(`No claim ${n.claim}.`); continue; }
        parts.push(c.statement); cites.push(c.src);
        if (c.status === "unverified") { miss = true; gaps.push(`Unverified: ${c.statement}`); } else if (!ACCEPTED.includes(c.status)) { weak = true; gaps.push(`${c.status[0].toUpperCase() + c.status.slice(1)}: ${c.statement}`); }
      }
      if (n.doc) {
        const d = docs.find((x) => x.id === n.doc);
        if (!d) { miss = true; gaps.push("No document exists for this."); continue; }
        if (d.restricted && !canRestricted) { miss = true; gaps.push(`${d.title} is withheld by permission.`); continue; }
        cites.push(d.title);
        if (d.state === "published" || d.state === "approved") parts.push(`See “${d.title}”.`); else if (d.state === "stale" || d.state === "disputed") { weak = true; gaps.push(`${d.title} is ${d.state}.`); } else { miss = true; gaps.push(`${d.title} is only ${d.state.replace("-", " ")}.`); }
      }
    }
    return { q, state: miss ? "failed" : weak ? "needs-review" : "passed", text: parts.join(" "), cites: Array.from(new Set(cites)), gaps };
  });
}

/* ---------------- health ---------------- */
export interface HealthItem { id: string; sev: "high" | "medium" | "low"; kind: string; text: string; affects: string[]; fix: string }
export function health(docs: Doc[], claims: Claim[], sources: Source[], pkgDocs: string[], delivered: boolean, rev18: boolean): HealthItem[] {
  const out: HealthItem[] = [];
  for (const d of docs) if (d.state === "stale") out.push({ id: "h-" + d.id, sev: "high", kind: "Outdated documentation", text: `${d.title} is stale (review was due ${d.reviewBy}).`, affects: ["customer-api passport", ...(pkgDocs.includes(d.id) ? ["Active work item context"] : []), "Builder and Cartographer context"], fix: "Draft a refresh and review it" });
  for (const d of docs) if (d.state === "disputed") out.push({ id: "h-" + d.id, sev: "high", kind: "Conflicting sources", text: `${d.title} says the default page size is 25; the contract and the pact say 50.`, affects: ["customer-api passport", "API consumers"], fix: "Resolve the conflict" });
  const un = claims.filter((c) => c.status === "inferred").length; if (un) out.push({ id: "h-inf", sev: "medium", kind: "Unverified information", text: `${un} claims are only inferred.`, affects: ["customer-api passport"], fix: "Confirm or verify each claim" });
  if (!docs.some((d) => d.id === "d-runbook" && d.state === "published")) out.push({ id: "h-run", sev: "high", kind: "Missing operational procedure", text: "No deployment or rollback runbook for customer-api.", affects: ["customer-api passport", "Operations"], fix: "Draft a runbook from CI configuration" });
  out.push({ id: "h-adr", sev: "low", kind: "Missing architecture decision", text: "No ADR records why the API uses the current authentication approach.", affects: ["customer-api passport"], fix: "Draft an ADR with the architecture group" });
  const bb = sources.find((s) => s.id === "s-git-batch")!; if (bb.status !== "synced") out.push({ id: "h-batch", sev: "high", kind: "Asset without a continuity record", text: "billing-batch has no passport or continuity record because its source is inaccessible. It is not empty.", affects: ["billing-batch", "Any change touching billing"], fix: "Obtain a read grant or record the handover interview" });
  out.push({ id: "h-web", sev: "medium", kind: "Asset without a continuity record", text: "customer-web has no continuity record yet.", affects: ["customer-web"], fix: "Generate its passport" });
  if (delivered && !rev18) out.push({ id: "h-drift", sev: "high", kind: "Documentation drift", text: "A change was delivered. The API reference and the pagination guide need updating before the record can move to 1.8.0.", affects: ["customer-api passport", "API consumers"], fix: "Review the proposed updates" });
  return out;
}

/* ---------------- state shape shared with the store ---------------- */
import type { KnCtx } from "./factory-data";
export interface KnState {
  sources: Source[]; docs: Doc[]; claims: Claim[]; evidence: Evidence[]; events: KEvent[]; ingested: boolean; running: number | null; rev: Rev;
  records: RecordVersion[]; packages: Pkg[]; cold: Answer[] | null; validated: { claim: string; outcome: string }[]; trail: { at: string; by: string; action: string }[];
}
export const initialKn = (): KnState => ({ sources: SOURCES, docs: [], claims: [], evidence: [], events: [], ingested: false, running: null, rev: "1.7.0", records: [], packages: [], cold: null, validated: [], trail: [] });
export function knCtx(kn: KnState): KnCtx {
  const wiki = kn.sources.find((s) => s.id === "s-wiki");
  // real test: a role without restricted access must get zero restricted hits and a withheld count
  const probe = search("customer data handling EU personal data", { type: "", state: "" }, false, null, kn.docs, kn.claims, "1.7.0");
  const permsOk = kn.ingested && !probe.hits.some((h) => h.id === "d-secpol") && probe.withheld >= 1;
  const revOk = !claimsAt(CLAIMS, "1.7.0").some((c) => c.id === "b2n") && claimsAt(CLAIMS, "1.8.0").some((c) => c.id === "b2n");
  return { ingested: kn.ingested, connected: kn.sources.filter((s) => s.status === "synced").length, total: kn.sources.length, inaccessible: kn.sources.filter((s) => s.status === "inaccessible" || (kn.ingested && s.status === "not-connected" && s.cls !== "human")).map((s) => s.name), withheld: kn.ingested ? wiki?.excluded ?? 0 : 0, permsOk, revOk, cold: kn.cold, packages: kn.packages.length };
}
export function ingestedSources(at: string): Source[] {
  return SOURCES.map((s) => (s.id === "s-git-batch" ? { ...s, status: "inaccessible" as const, lastSync: at } : s.id === "s-human" ? { ...s, status: "connected" as const, lastSync: at } : { ...s, status: "synced" as const, lastSync: at }));
}
export function presetKnowledge(at: string): KnState {
  const base = initialKn();
  const docs = DOCS.map((d) => ({ ...d, comments: [] as { by: string; at: string; text: string }[] }));
  const cold = coldStart(docs, CLAIMS, "1.7.0", true);
  return { ...base, sources: ingestedSources(at), docs, claims: CLAIMS, evidence: EVIDENCE, ingested: true, records: [{ v: 1, rev: "1.7.0", at, by: "Preset", note: "Initial record from ingestion" }], cold, events: [{ at, kind: "ingest", text: "Preset: knowledge shown as already ingested" }], trail: [] };
}
