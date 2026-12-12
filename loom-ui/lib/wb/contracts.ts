/* Interface contracts (APIs, event streams, data exports) and user-defined document templates.
   REAL: diff and breaking-change rules, versioning, publish gates, drift check, agent-readiness, ODCS-shaped export, template validation.
   SCRIPTED: the contracts, observed samples and agent Q&A below. Nothing is read from a real system. */
import type { Ctx, Lc, Out } from "./lifecycle-data";
import { readOdcs } from "./odcs-import";

export type FType = "string" | "integer" | "number" | "boolean" | "timestamp" | "object";
export const FTYPES: FType[] = ["string", "integer", "number", "boolean", "timestamp", "object"];
export interface Field { name: string; type: FType; required: boolean; pii: boolean; desc: string }
export interface Sla { latencyP95Ms?: number; availabilityPct?: number; freshnessMin?: number }
export interface QA { q: string; a: string; verified: boolean }
export interface Body { fields: Field[]; sla: Sla; quality: string[]; terms: string; agent: QA[] }
export interface Observed { fields: { name: string; type: FType }[]; latencyP95Ms?: number; availabilityPct?: number; freshnessMin?: number }
export interface Contract {
  id: string; assetId: string; kind: "API" | "Event stream" | "Data export"; name: string; owner: string | null; support: string | null; consumers: string[];
  status: "draft" | "active"; version: string; pub: Body | null; draft: Body; history: { version: string; at: string; by: string; bump: string; change: string[] }[];
  supported: { version: string; until: string }[]; observed: Observed; editedBy?: string | null;
}
export interface CtState { items: Contract[]; checks: Record<string, { at: string; violations: string[] }> }
export interface CustomTpl { id: string; name: string; sections: string[]; by: string; byRole: string; at: string; status: "draft" | "approved"; approvedBy?: string }

const F = (name: string, type: FType, required: boolean, desc: string, pii = false): Field => ({ name, type, required, pii, desc });
const customersBody: Body = {
  fields: [F("id", "string", true, "Stable customer id"), F("name", "string", true, "Display name"), F("email", "string", true, "Contact email", true), F("phone", "string", false, "Contact phone", true), F("createdAt", "timestamp", true, "When the customer was created")],
  sla: { latencyP95Ms: 300, availabilityPct: 99.5 },
  quality: ["A limit outside 1 to 100 is rejected with HTTP 422", "email and phone never appear in logs"],
  terms: "Internal consumers only. Do not cache personal data beyond the request.",
  agent: [{ q: "What happens if limit is 0?", a: "The request is rejected with HTTP 422.", verified: true }, { q: "Is phone always present?", a: "Yes.", verified: false }],
};
const eventsBody: Body = {
  fields: [F("eventId", "string", true, "Unique event id"), F("type", "string", true, "Event type"), F("customerId", "string", true, "Customer the event is about"), F("occurredAt", "timestamp", true, "When it happened"), F("payload", "object", false, "Event data")],
  sla: { freshnessMin: 5 }, quality: ["eventId is unique"], terms: "At-least-once delivery. Consumers must be idempotent.", agent: [],
};
const invoicesBody: Body = {
  fields: [F("invoiceId", "string", true, "Invoice number"), F("customerId", "string", true, "Customer id"), F("amountCents", "integer", true, "Amount in cents"), F("issuedOn", "timestamp", true, "Issue date")],
  sla: {}, quality: [], terms: "", agent: [],
};
const hist = (v: string, change: string[]) => ({ version: v, at: "earlier", by: "Platform team", bump: "minor", change });
export const initialCt = (): CtState => ({
  checks: {},
  items: [
    { id: "ct-customers", assetId: "customer-api", kind: "API", name: "GET /customers", owner: "Platform team", support: "#platform-support", consumers: ["customer-web", "partner-portal"], status: "active", version: "1.2.0", pub: customersBody, draft: JSON.parse(JSON.stringify(customersBody)), history: [hist("1.2.0", ["Added field phone (optional)"])], supported: [],
      observed: { fields: [{ name: "id", type: "string" }, { name: "name", type: "string" }, { name: "email", type: "string" }, { name: "phone", type: "string" }, { name: "createdAt", type: "timestamp" }, { name: "preferences", type: "object" }], latencyP95Ms: 340, availabilityPct: 99.7 } },
    { id: "ct-events", assetId: "customer-api", kind: "Event stream", name: "customer-events", owner: "Events team", support: null, consumers: ["notifications-svc"], status: "active", version: "0.3.0", pub: eventsBody, draft: JSON.parse(JSON.stringify(eventsBody)), history: [hist("0.3.0", ["Added field payload (optional)"])], supported: [],
      observed: { fields: [{ name: "eventId", type: "string" }, { name: "type", type: "string" }, { name: "customerId", type: "string" }, { name: "occurredAt", type: "string" }, { name: "payload", type: "object" }], freshnessMin: 9 } },
    { id: "ct-invoices", assetId: "billing-batch", kind: "Data export", name: "nightly invoice file", owner: null, support: null, consumers: [], status: "draft", version: "0.1.0", pub: null, draft: invoicesBody, history: [],
      supported: [], observed: { fields: [{ name: "invoiceId", type: "string" }, { name: "customerId", type: "string" }, { name: "amountCents", type: "integer" }, { name: "issuedOn", type: "timestamp" }, { name: "legacyFlag", type: "string" }], freshnessMin: 30 } },
  ],
});

/* ---------- breaking-change rules ---------- */
export interface Diff { breaking: string[]; compatible: string[] }
export function diffBody(a: Body, b: Body): Diff {
  const breaking: string[] = [], compatible: string[] = [];
  const bm = new Map(b.fields.map((f) => [f.name, f]));
  for (const f of a.fields) {
    const g = bm.get(f.name);
    if (!g) { breaking.push(`Removed field ${f.name}`); continue; }
    if (g.type !== f.type) breaking.push(`Field ${f.name} changed type from ${f.type} to ${g.type}`);
    if (f.required && !g.required) breaking.push(`Field ${f.name} may now be missing (was required)`);
    if (!f.required && g.required) compatible.push(`Field ${f.name} is now always present`);
  }
  const am = new Set(a.fields.map((f) => f.name));
  for (const g of b.fields) if (!am.has(g.name)) compatible.push(`Added field ${g.name}${g.required ? " (required)" : " (optional)"}. Breaking only for consumers that read every column`);
  const slaKeys: [keyof Sla, string, "lower" | "higher"][] = [["latencyP95Ms", "p95 latency", "lower"], ["availabilityPct", "availability", "higher"], ["freshnessMin", "freshness", "lower"]];
  for (const [k, label, good] of slaKeys) {
    const x = a.sla[k], y = b.sla[k];
    if (x !== undefined && y === undefined) breaking.push(`Promise removed: ${label}`);
    else if (x === undefined && y !== undefined) compatible.push(`New promise: ${label} ${y}`);
    else if (x !== undefined && y !== undefined && x !== y) ((good === "lower" ? y > x : y < x) ? breaking : compatible).push(`${label} promise ${(good === "lower" ? y > x : y < x) ? "weakened" : "tightened"} from ${x} to ${y}`);
  }
  for (const q of a.quality) if (!b.quality.includes(q)) breaking.push(`Quality promise removed: ${q}`);
  for (const q of b.quality) if (!a.quality.includes(q)) compatible.push(`Quality promise added: ${q}`);
  if (a.terms !== b.terms) compatible.push("Terms of use changed");
  return { breaking, compatible };
}
export const changed = (a: Body | null, b: Body) => !a || JSON.stringify(a) !== JSON.stringify(b);
export function bump(v: string, kind: "major" | "minor" | "patch") {
  const [x, y, z] = v.split(".").map((n) => parseInt(n, 10) || 0);
  return kind === "major" ? `${x + 1}.0.0` : kind === "minor" ? `${x}.${y + 1}.0` : `${x}.${y}.${z + 1}`;
}
/** Compare what was observed with what the contract promises. */
export function checkAgainst(b: Body, o: Observed): string[] {
  const v: string[] = []; const om = new Map(o.fields.map((f) => [f.name, f]));
  for (const f of b.fields) { const g = om.get(f.name); if (!g) { if (f.required) v.push(`Required field ${f.name} is missing`); } else if (g.type !== f.type) v.push(`Field ${f.name} is ${g.type}, contract says ${f.type}`); }
  const dm = new Set(b.fields.map((f) => f.name));
  for (const g of o.fields) if (!dm.has(g.name)) v.push(`Field ${g.name} is delivered but not in the contract`);
  if (b.sla.latencyP95Ms !== undefined && o.latencyP95Ms !== undefined && o.latencyP95Ms > b.sla.latencyP95Ms) v.push(`p95 latency ${o.latencyP95Ms} ms exceeds the ${b.sla.latencyP95Ms} ms promise`);
  if (b.sla.availabilityPct !== undefined && o.availabilityPct !== undefined && o.availabilityPct < b.sla.availabilityPct) v.push(`Availability ${o.availabilityPct}% is under the ${b.sla.availabilityPct}% promise`);
  if (b.sla.freshnessMin !== undefined && o.freshnessMin !== undefined && o.freshnessMin > b.sla.freshnessMin) v.push(`Data is ${o.freshnessMin} min old, promise is ${b.sla.freshnessMin} min`);
  return v;
}
/** A contract is only safe for an agent to rely on when it is complete and recently verified. */
export function agentReady(c: Contract, check: { violations: string[] } | undefined): { ready: boolean; gaps: string[] } {
  const g: string[] = []; const b = c.pub ?? c.draft;
  if (!c.pub) g.push("Never published");
  if (!c.owner) g.push("No owner");
  if (!c.support) g.push("No support channel");
  if (!b.quality.length) g.push("No quality promises");
  if (!Object.keys(b.sla).length) g.push("No SLA");
  if (!b.agent.some((x) => x.verified)) g.push("No verified question and answer for agents");
  if (!check) g.push("Never checked against observed data"); else if (check.violations.length) g.push(`${check.violations.length} violation${check.violations.length > 1 ? "s" : ""} found by the last check`);
  return { ready: g.length === 0, gaps: g };
}

/* ---------- ODCS-shaped export (not validated against the official schema) ---------- */
const q = (s: string) => JSON.stringify(s);
export function toOdcs(c: Contract): string {
  const b = c.pub ?? c.draft; const L: string[] = [];
  L.push("# ODCS-shaped export from the Loom prototype. Field names follow the Open Data Contract Standard as understood by the author;", "# it has NOT been validated against the official schema. Set apiVersion to the version you validate against.");
  L.push("apiVersion: v3.0.0", "kind: DataContract", `id: ${c.id}`, `name: ${q(c.name)}`, `version: ${c.version}`, `status: ${c.pub ? "active" : "draft"}`, `domain: ${c.assetId}`);
  L.push("description:", `  purpose: ${q(`${c.kind} provided by ${c.assetId}`)}`, `  usage: ${q(b.terms || "not stated")}`);
  L.push("schema:", `  - name: ${q(c.name)}`, "    properties:");
  for (const f of b.fields) L.push(`      - name: ${f.name}`, `        logicalType: ${f.type}`, `        required: ${f.required}`, `        description: ${q(f.desc)}`, ...(f.pii ? ["        classification: pii"] : []));
  if (b.quality.length) { L.push("quality:"); for (const t of b.quality) L.push(`  - type: text`, `    description: ${q(t)}`); }
  const sla: [string, number | undefined, string][] = [["latency", b.sla.latencyP95Ms, "ms"], ["availability", b.sla.availabilityPct, "%"], ["frequency", b.sla.freshnessMin, "min"]];
  if (sla.some((x) => x[1] !== undefined)) { L.push("slaProperties:"); for (const [p, v, u] of sla) if (v !== undefined) L.push(`  - property: ${p}`, `    value: ${v}`, `    unit: ${u}`); }
  L.push("team:", ...(c.owner ? [`  - role: owner`, `    name: ${q(c.owner)}`] : ["  []"]));
  if (c.support) L.push("support:", `  - channel: ${q(c.support)}`);
  L.push("customProperties:", `  - property: loomAgentContext`, `    value:`, ...(b.agent.length ? b.agent.flatMap((x) => [`      - question: ${q(x.q)}`, `        answer: ${q(x.a)}`, `        verified: ${x.verified}`]) : ["      []"]));
  return L.join("\n") + "\n";
}

/* ---------- user-defined document templates ---------- */
export const BUILTIN_TYPES = ["ADR", "Runbook", "Incident report", "Test plan", "Release notes", "Migration plan", "Security assessment", "Commissioning report"];
export const tplBody = (t: { name: string; sections: string[] }) => `# ${t.name}: <subject>\n\n${t.sections.map((s) => `## ${s}\n\n`).join("")}`;
export function validateTpl(name: string, sections: string[], existing: string[]): string | null {
  const n = name.trim(); const ss = sections.map((s) => s.trim());
  if (n.length < 3 || n.length > 40) return "Give the template a name of 3 to 40 characters.";
  if ([...BUILTIN_TYPES, ...existing].some((x) => x.toLowerCase() === n.toLowerCase())) return `A template named “${n}” already exists.`;
  if (!ss.length || ss.some((s) => !s)) return "Add at least one section, and no empty section names.";
  if (ss.length > 12) return "A template can have at most 12 sections.";
  if (ss.some((s) => s.length > 40)) return "Section names are limited to 40 characters.";
  if (new Set(ss.map((s) => s.toLowerCase())).size !== ss.length) return "Section names must be different from each other.";
  return null;
}

/* ---------- reducer for ct.* and tpl.* operations ---------- */
const log = (s: Lc, c: Ctx, text: string): Lc => ({ ...s, log: [{ at: c.at, by: c.by, text }, ...s.log].slice(0, 80) });
const no = (s: Lc, text: string): Out => ({ s, notice: { text, tone: "blocked" } });
const ok = (s: Lc, c: Ctx, text: string): Out => ({ s: log(s, c, text), notice: { text, tone: "ok" } });
export function ctReduce(s: Lc, op: string, p: Record<string, unknown>, c: Ctx): Out {
  const id = String(p.id ?? "");
  if (op.startsWith("tpl.")) {
    if (op === "tpl.add" || op === "tpl.import") {
      let name = String(p.name ?? ""), sections = (p.sections as string[]) ?? [];
      if (op === "tpl.import") { try { const j = JSON.parse(String(p.json ?? "")); name = String(j.name ?? ""); sections = Array.isArray(j.sections) ? j.sections.map(String) : []; } catch { return no(s, "That is not valid JSON. Expected {\"name\": \"...\", \"sections\": [\"...\"]}."); } }
      const why = validateTpl(name, sections, s.tpls.map((t) => t.name)); if (why) return no(s, why);
      const t: CustomTpl = { id: `tpl-${s.tpls.length + 1}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name: name.trim(), sections: sections.map((x) => x.trim()), by: c.by, byRole: c.role, at: c.at, status: "draft" };
      return ok({ ...s, tpls: [...s.tpls, t] }, c, `Template “${t.name}” added as a draft with ${t.sections.length} sections. A different reviewer must approve it before documents can be created from it. Session only.`);
    }
    if (op === "tpl.approve") {
      const t = s.tpls.find((x) => x.id === id); if (!t) return no(s, "That template does not exist.");
      if (t.status === "approved") return no(s, `“${t.name}” is already approved.`);
      if (t.byRole === c.role) return no(s, "Segregation of duty: the role that created a template cannot approve it. A different reviewer must.");
      return ok({ ...s, tpls: s.tpls.map((x) => (x.id === id ? { ...x, status: "approved", approvedBy: c.by } : x)) }, c, `Template “${t.name}” approved by ${c.by}. Documents can now be created from it.`);
    }
    if (op === "tpl.remove") {
      const t = s.tpls.find((x) => x.id === id); if (!t) return no(s, "That template does not exist.");
      if (c.docTypes.includes(t.name)) return no(s, `“${t.name}” is used by an existing document, so it cannot be removed.`);
      return ok({ ...s, tpls: s.tpls.filter((x) => x.id !== id) }, c, `Template “${t.name}” removed.`);
    }
    return no(s, "Unknown template operation.");
  }
  if (op === "ct.validate" || op === "ct.import") {
    const r = readOdcs(String(p.text ?? ""));
    if (!r.value) return no(s, `Not valid for this prototype: ${r.problems.slice(0, 3).join(" ")}${r.problems.length > 3 ? ` (and ${r.problems.length - 3} more)` : ""}`);
    const w = r.warnings.length ? ` Notes: ${r.warnings.slice(0, 3).join(" ")}` : "";
    if (op === "ct.validate") return { s, notice: { text: `Passes this prototype's structural checks for ${r.value.name}. This is not validation against the official ODCS schema.${w}`, tone: "ok" } };
    const v = r.value; const ex = s.ct.items.find((x) => x.id === v.id);
    if (ex) {
      if (ex.assetId !== v.assetId) return no(s, `Contract ${v.id} belongs to ${ex.assetId}, but the file says ${v.assetId}.`);
      const items = s.ct.items.map((x) => (x.id === v.id ? { ...x, draft: v.body, owner: v.owner ?? x.owner, support: v.support ?? x.support, editedBy: c.role } : x));
      return ok({ ...s, ct: { ...s.ct, items } }, c, `Imported into the draft of ${ex.name}. Nothing is published: review the change check, then a different reviewer publishes.${w}`);
    }
    const nc: Contract = { id: v.id, assetId: v.assetId, kind: v.kind, name: v.name, owner: v.owner, support: v.support, consumers: [], status: "draft", version: "0.1.0", pub: null, draft: v.body, history: [], supported: [], observed: { fields: [] }, editedBy: c.role };
    return ok({ ...s, ct: { ...s.ct, items: [...s.ct.items, nc] } }, c, `Imported ${v.name} as a new draft contract.${w}`);
  }
  const cur = s.ct.items.find((x) => x.id === id); if (!cur) return no(s, "That contract does not exist.");
  const put = (f: (x: Contract) => Contract, ct: CtState = s.ct): Lc => ({ ...s, ct: { ...ct, items: ct.items.map((x) => (x.id === id ? f(x) : x)) } });
  const body = (f: (b: Body) => Body) => put((x) => ({ ...x, draft: f(x.draft), editedBy: c.role }));
  switch (op) {
    case "ct.field.add": {
      const name = String(p.name ?? "").trim(); if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return no(s, "Field names start with a letter and use letters, digits or underscores.");
      if (cur.draft.fields.some((f) => f.name === name)) return no(s, `Field ${name} already exists.`);
      return ok(body((b) => ({ ...b, fields: [...b.fields, F(name, (p.type as FType) ?? "string", !!p.required, "Added in draft", !!p.pii)] })), c, `Added field ${name} to the ${cur.name} draft.`);
    }
    case "ct.field.remove": return ok(body((b) => ({ ...b, fields: b.fields.filter((f) => f.name !== p.name) })), c, `Removed field ${String(p.name)} from the draft.`);
    case "ct.field.type": return ok(body((b) => ({ ...b, fields: b.fields.map((f) => (f.name === p.name ? { ...f, type: p.type as FType } : f)) })), c, `Changed ${String(p.name)} to ${String(p.type)} in the draft.`);
    case "ct.field.req": return ok(body((b) => ({ ...b, fields: b.fields.map((f) => (f.name === p.name ? { ...f, required: !f.required } : f)) })), c, `Toggled required on ${String(p.name)} in the draft.`);
    case "ct.sla": {
      const k = p.key as keyof Sla; const raw = String(p.value ?? "").trim();
      if (raw === "") return ok(body((b) => { const sla = { ...b.sla }; delete sla[k]; return { ...b, sla }; }), c, "Removed an SLA promise from the draft.");
      const n = Number(raw); if (!isFinite(n) || n <= 0 || (k === "availabilityPct" && n > 100)) return no(s, "Enter a positive number (availability is at most 100).");
      return ok(body((b) => ({ ...b, sla: { ...b.sla, [k]: n } })), c, `Set ${k} to ${n} in the draft.`);
    }
    case "ct.quality.add": { const t = String(p.text ?? "").trim(); if (t.length < 5) return no(s, "Describe the promise in at least a few words."); return ok(body((b) => ({ ...b, quality: [...b.quality, t] })), c, "Added a quality promise to the draft."); }
    case "ct.quality.remove": return ok(body((b) => ({ ...b, quality: b.quality.filter((x) => x !== p.text) })), c, "Removed a quality promise from the draft.");
    case "ct.owner": {
      const o = String(p.owner ?? "").trim(), sp = String(p.support ?? "").trim(); if (!o) return no(s, "An owner is a team or role name, not empty.");
      return ok(put((x) => ({ ...x, owner: o, support: sp || x.support, editedBy: c.role })), c, `${cur.name} now has owner ${o}${sp ? ` and support channel ${sp}` : ""}.`);
    }
    case "ct.qa.add": { const qq = String(p.q ?? "").trim(), a = String(p.a ?? "").trim(); if (!qq || !a) return no(s, "Both a question and an answer are needed."); return ok(body((b) => ({ ...b, agent: [...b.agent, { q: qq, a, verified: false }] })), c, "Added an agent question. It is unverified until someone checks it."); }
    case "ct.qa.verify": return ok(body((b) => ({ ...b, agent: b.agent.map((x, i) => (i === p.i ? { ...x, verified: true } : x)) })), c, "Marked the agent answer as verified.");
    case "ct.discard": return ok(put((x) => ({ ...x, draft: JSON.parse(JSON.stringify(x.pub ?? x.draft)), editedBy: null })), c, "Draft changes discarded.");
    case "ct.check": {
      if (!cur.observed.fields.length) return no(s, "No observed sample for this contract. The prototype has no source to read it from, so it stays unverified.");
      if (cur.assetId === "billing-batch" && !s.grant) return no(s, "Not run. billing-batch is not readable until access is granted, so the contract stays unverified. It is not reported as clean.");
      const v = checkAgainst(cur.pub ?? cur.draft, cur.observed);
      return ok({ ...s, ct: { ...s.ct, checks: { ...s.ct.checks, [id]: { at: c.at, violations: v } } } }, c, v.length ? `${cur.name}: ${v.length} violation${v.length > 1 ? "s" : ""}. The owner (${cur.owner ?? "unknown"}) would be notified.` : `${cur.name}: observed data matches the contract.`);
    }
    case "ct.publish": {
      const kind = (p.bump as "major" | "minor" | "patch") ?? "minor";
      if (!cur.owner) return no(s, "Not published. A contract needs an owner first: ownership must be explicit.");
      if (cur.editedBy && cur.editedBy === c.role) return no(s, "Not published. Segregation of duty: the role that edited this draft cannot publish it. A different reviewer must.");
      if (!cur.pub) {
        const v = "1.0.0";
        return ok(put((x) => ({ ...x, pub: JSON.parse(JSON.stringify(x.draft)), version: v, status: "active", editedBy: null, history: [{ version: v, at: c.at, by: c.by, bump: "first", change: ["First published version"] }] })), c, `${cur.name} published as ${v}.`);
      }
      if (!changed(cur.pub, cur.draft)) return no(s, "Nothing changed since the published version.");
      const d = diffBody(cur.pub, cur.draft);
      if (d.breaking.length && kind !== "major") return no(s, `Not published. Breaking change: ${d.breaking[0]}${d.breaking.length > 1 ? ` (and ${d.breaking.length - 1} more)` : ""}. A breaking change needs a new major version, published beside the current one.`);
      const v = bump(cur.version, kind);
      const sup = d.breaking.length ? [...cur.supported, { version: cur.version, until: "90 days after publish (example grace period)" }] : cur.supported;
      return ok(put((x) => ({ ...x, pub: JSON.parse(JSON.stringify(x.draft)), version: v, supported: sup, editedBy: null, history: [{ version: v, at: c.at, by: c.by, bump: kind, change: [...d.breaking, ...d.compatible] }, ...x.history] })), c, `${cur.name} published as ${v}.${d.breaking.length ? ` ${cur.version} stays supported during a grace period, then retires.` : ""}`);
    }
    default: return no(s, "Unknown contract operation.");
  }
}
