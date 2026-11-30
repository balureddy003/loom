// Write library for the interface write path (order ord_000007, 007a): create order and Context Pack, record cost, move state.
// Plain functions over `root` (the workspace folder) and `factoryId`; no HTTP here. The write API plugin calls these, and so can a CLI.
// Rules: every input is validated before anything is written; ledger edits go through editLedger (lock, schema check, atomic rename);
// new files are claimed by temp file plus hard link and never overwrite; writes stay inside the factory's orders/, context/ and audit/
// folders (a symbolic link in the way is refused); every write appends one line to audit/writes.ndjson (never a token or header).
// Imports only fs, path, ajv, yaml and write-file-atomic: no network, no process spawning, no dynamic code.
import { linkSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import writeFileAtomic from "write-file-atomic";
import { join, relative, resolve } from "node:path";
import { appendAuditRecord } from "./audit-log.mjs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml, parseDocument } from "yaml";
import { SPEC_DIR } from "./paths.mjs";
import { renderTemplateFile, TemplateError } from "./template.mjs";
import { createOrder, editLedger, FACTORY_ID, showOrder, TEMPLATES_DIR, withFactoryLock, WorkspaceError } from "./workspace.mjs";
import { auditState, buildReceiptStatement, createCheckpoint, dirtyOutside, emitReceipt, ensureReceiptDirs, isGitRepo, loadPrivateKey, ReceiptError, repoRoot } from "./receipt.mjs";

const PACK_SCHEMA = join(SPEC_DIR, "schemas", "context-pack.schema.json");
const ORDER_ID = /^ord_[0-9a-z]{6,}$/;
const PACK_ID = /^[a-z][a-z0-9-]{1,62}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
export const COST_SOURCES = ["token-estimate", "manual-estimate", "provider-invoice"];
export const PACK_SOURCE_TYPES = ["file", "url", "adapter", "meeting-notes", "decision-record"];
export const SENSITIVITIES = ["public", "internal", "confidential", "restricted"];
export const MAX_COST_UNITS = 1000;
/** The state-transition table (data, so tests and the UI read one source). A changed mind after `accepted` is a new order. */
export const TRANSITIONS = {
  draft: ["ready", "stopped"],
  ready: ["draft", "in-progress", "stopped"],
  "in-progress": ["in-inspection", "ready", "stopped"],
  "in-inspection": ["accepted", "returned", "stopped"],
  returned: ["in-progress", "stopped"],
  stopped: ["draft", "ready"],
  accepted: [],
};
const ACTIVE = new Set(["in-progress", "in-inspection"]);
/** Station used for WIP counting when the ledger entry has no `station` annotation. */
const STATE_STATION = { "in-progress": "build", "in-inspection": "inspect" };

let packValidator;
const validatePackFrontmatter = (fm) => {
  if (!packValidator) {
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    packValidator = ajv.compile(JSON.parse(readFileSync(PACK_SCHEMA, "utf8")));
  }
  return packValidator(fm) ? [] : packValidator.errors.map((e) => `pack ${e.instancePath || "/"} ${e.message}`);
};

const lstatOrNull = (p) => {
  try {
    return lstatSync(p);
  } catch (e) {
    if (e && e.code === "ENOENT") return null;
    throw e;
  }
};

// ---------------------------------------------------------------- confinement and audit

/** Check the factory folder and return it. Refuses a factory folder or `factories` folder that is a symbolic link. */
function factoryFolder(root, factoryId) {
  if (typeof factoryId !== "string" || !FACTORY_ID.test(factoryId)) throw new WorkspaceError([`factory id "${String(factoryId).slice(0, 40)}" is not valid`]);
  const base = resolve(root);
  for (const p of [join(base, "factories"), join(base, "factories", factoryId)]) {
    const st = lstatOrNull(p);
    if (!st) throw new WorkspaceError([`no factory ${factoryId} under ${base}/factories`], "missing");
    if (!st.isDirectory()) throw new WorkspaceError([`${p} is a symbolic link or not a folder; writes are refused`], "confined");
  }
  return join(base, "factories", factoryId);
}

/** One of the three folders writes may touch. Created if missing; refused if it is a symbolic link or not a folder. */
function writableFolder(fdir, name) {
  if (!["orders", "context", "audit"].includes(name)) throw new WorkspaceError([`writes are limited to orders, context and audit (got ${name})`], "confined");
  const dir = join(fdir, name);
  const st = lstatOrNull(dir);
  if (!st) {
    mkdirSync(dir);
    return dir;
  }
  if (!st.isDirectory()) throw new WorkspaceError([`${dir} is a symbolic link or not a folder; writes are refused`], "confined");
  return dir;
}

/** Check, before any change is made, that the audit log can be appended to. Returns { path, existed }. */
function prepareAudit(fdir, name = "writes.ndjson") {
  const dir = writableFolder(fdir, "audit");
  const path = join(dir, name);
  const st = lstatOrNull(path);
  if (st && !st.isFile()) throw new WorkspaceError([`${path} is a symbolic link or not a file; writes are refused`], "confined");
  return { path, existed: st !== null };
}

/** Claim a new file: write a temp file in the same folder, hard-link it to the final name (fails if the name exists, even as a link). */
function claimNewFile(dir, name, text) {
  const path = join(dir, name);
  const tmp = join(dir, `.${Math.random().toString(36).slice(2)}.tmp`);
  writeFileSync(tmp, text, { flag: "wx" });
  try {
    linkSync(tmp, path);
  } catch (e) {
    if (e.code === "EEXIST") throw new WorkspaceError([`${name} already exists; nothing was written`], "exists");
    throw e;
  } finally {
    unlinkSync(tmp);
  }
  return path;
}

const rel = (root, p) => relative(resolve(root), p).split("\\").join("/");
const stamp = (now) => (now ? now() : new Date()).toISOString();

function finish({ root, audit, now, action, via = "local-api", ids, before, after, override, overrideIgnored, changes, needsHuman, exceptionCard }) {
  const paths = [...changes, { path: audit.path, change: audit.existed ? "modified" : "created" }];
  const entry = { at: stamp(now), action, via, ids, paths: paths.map((p) => rel(root, p.path)), before: before ?? null, after: after ?? null };
  if (override) entry.override = override;
  if (overrideIgnored) entry.overrideIgnored = overrideIgnored;
  if (needsHuman === true) entry.needsHuman = true;
  if (typeof exceptionCard === "string") entry.exceptionCard = exceptionCard;
  appendAuditRecord(audit.path, entry);
  return paths;
}

// ---------------------------------------------------------------- input checks

function text(label, v, max, problems, { required = true, min = 1 } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required) problems.push(`${label} is required`);
    return null;
  }
  if (typeof v !== "string" || v.trim().length < min) {
    problems.push(`${label} is required${min > 1 ? ` (at least ${min} characters)` : ""}`);
    return null;
  }
  if (CONTROL.test(v)) problems.push(`${label} must not contain control characters or line breaks`);
  if (v.length > max) problems.push(`${label} is too long (${v.length} characters; the limit is ${max})`);
  return v.trim();
}
const orderIdProblem = (id) => (typeof id === "string" && ORDER_ID.test(id) ? null : `order id must look like ord_000001 (got ${JSON.stringify(String(id).slice(0, 40))})`);

function checkOverride(override, problems) {
  if (override === undefined || override === null) return null;
  if (typeof override !== "object" || Array.isArray(override) || Object.keys(override).some((k) => k !== "reason")) {
    problems.push("override must be an object with a written reason, for example { \"reason\": \"...\" }");
    return null;
  }
  return text("override reason", override.reason, 200, problems, { min: 10 });
}

function entryNode(doc, id) {
  const seq = doc.get("orders");
  const node = seq?.items?.find((it) => it.get("id") === id);
  return node ?? null;
}
function orderCeiling(fdir, file) {
  if (typeof file !== "string" || !/^[A-Za-z0-9._-]+$/.test(file) || file.startsWith(".")) return null;
  try {
    const o = parseYaml(readFileSync(join(fdir, "orders", file), "utf8"));
    return typeof o?.costCeiling?.amount === "number" ? o.costCeiling.amount : null;
  } catch {
    return null;
  }
}
function wipLimits(fdir) {
  try {
    const ops = parseYaml(readFileSync(join(fdir, "operations.yaml"), "utf8"));
    const w = ops?.wipLimits ?? {};
    return { total: Number.isInteger(w.totalInProgressOrders) ? w.totalInProgressOrders : null, perStation: w.perStation && typeof w.perStation === "object" ? w.perStation : {} };
  } catch {
    return { total: null, perStation: {} };
  }
}
const round2 = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- create order

/** createOrder plus an audit line. Returns { id, file, path, paths }. */
export function createOrderAudited(input) {
  const { root, factoryId, now } = input;
  const fdir = factoryFolder(root, factoryId);
  writableFolder(fdir, "orders");
  const audit = prepareAudit(fdir);
  const rest = { ...input };
  delete rest.now;
  const r = createOrder(rest);
  const paths = finish({
    root, fdir, audit, now, action: "create-order", ids: { orderId: r.id },
    before: null, after: { state: "draft", title: input.title, file: r.file },
    changes: [{ path: r.path, change: "created" }, { path: join(fdir, "orders", "ledger.yaml"), change: "modified" }],
  });
  return { ...r, paths: paths.map((p) => ({ ...p })) };
}

// ---------------------------------------------------------------- create pack

/** Create context/<id>.md from the first-party context-pack template. `source` is { type, ref, sensitivity? }. Returns { id, file, path, paths }. */
export function createPack({ root, factoryId, id, title, owner, source, now, templatesDir = TEMPLATES_DIR }) {
  const fdir = factoryFolder(root, factoryId);
  const problems = [];
  if (typeof id !== "string" || !PACK_ID.test(id)) problems.push(`pack id must be lowercase letters, digits and hyphens, 2 to 63 characters, starting with a letter (got ${JSON.stringify(String(id).slice(0, 40))})`);
  const t = text("title", title, 120, problems);
  const o = text("owner", owner, 80, problems);
  let src = null;
  if (!source || typeof source !== "object" || Array.isArray(source)) problems.push("a source is required: { type, ref }");
  else {
    if (!PACK_SOURCE_TYPES.includes(source.type)) problems.push(`source type must be one of: ${PACK_SOURCE_TYPES.join(", ")}`);
    const ref = text("source reference", source.ref, 200, problems);
    const sens = source.sensitivity ?? "internal";
    if (!SENSITIVITIES.includes(sens)) problems.push(`source sensitivity must be one of: ${SENSITIVITIES.join(", ")}`);
    src = { type: source.type, ref, sensitivity: sens };
  }
  if (problems.length) throw new WorkspaceError(problems);
  let rendered;
  try {
    rendered = renderTemplateFile({
      templateDir: join(templatesDir, "context-pack"),
      file: "pack.md",
      params: { id, title: t, owner: o, sourceType: src.type, sourceRef: src.ref, sensitivity: src.sensitivity, createdAt: stamp(now) },
    });
  } catch (e) {
    if (e instanceof TemplateError) throw new WorkspaceError(e.problems);
    throw e;
  }
  let fm;
  try {
    fm = parseYaml(/^---\n([\s\S]*?)\n---\n/.exec(rendered)?.[1] ?? "");
  } catch (e) {
    throw new WorkspaceError([`the pack would not be valid YAML (${String(e.message).split("\n")[0]}); nothing was written`]);
  }
  const bad = validatePackFrontmatter(fm);
  if (bad.length || fm?.id !== id) throw new WorkspaceError(["the pack would not be valid; nothing was written", ...bad]);
  const contextDir = writableFolder(fdir, "context");
  const audit = prepareAudit(fdir);
  const path = withFactoryLock(root, factoryId, () => claimNewFile(contextDir, `${id}.md`, rendered));
  const paths = finish({ root, audit, now, action: "create-pack", ids: { packId: id }, before: null, after: { title: t, owner: o, qualityScore: 0 }, changes: [{ path, change: "created" }] });
  return { id, file: `${id}.md`, path, paths };
}

// ---------------------------------------------------------------- record cost

/** Add `units` to an order's actuals. Always an estimate unless source is provider-invoice. Returns { id, costUnits, estimated, source, ceiling, over, paths }. */
export function recordCost({ root, factoryId, id, units, source, note, now, via }) {
  const fdir = factoryFolder(root, factoryId);
  const problems = [];
  const idp = orderIdProblem(id);
  if (idp) problems.push(idp);
  if (typeof units !== "number" || !Number.isFinite(units)) problems.push("units must be a number");
  else if (units <= 0) problems.push("units must be greater than zero");
  else if (units > MAX_COST_UNITS) problems.push(`units must be at most ${MAX_COST_UNITS} in one entry`);
  else if (Math.abs(units * 100 - Math.round(units * 100)) > 1e-9) problems.push("units may have at most 2 decimals");
  if (!COST_SOURCES.includes(source)) problems.push(`source must be one of: ${COST_SOURCES.join(", ")}`);
  const n = text("note", note, 200, problems, { required: false });
  if (problems.length) throw new WorkspaceError(problems);
  writableFolder(fdir, "orders");
  const audit = prepareAudit(fdir);
  const out = editLedger(root, factoryId, (doc, data) => {
    const entry = data.orders.find((e) => e.id === id);
    const node = entryNode(doc, id);
    if (!entry || !node) throw new WorkspaceError([`no order ${id}; known ids: ${data.orders.map((e) => e.id).join(", ") || "none"}`], "unknown-order");
    const prior = entry.actuals ?? {};
    const priorCost = typeof prior.costUnits === "number" ? prior.costUnits : 0;
    const total = round2(priorCost + units);
    const estimated = source !== "provider-invoice" ? true : priorCost > 0 && prior.estimated !== false ? true : false;
    const newSource = priorCost > 0 && prior.source !== source ? "mixed" : source;
    if (node.get("actuals") === undefined) node.set("actuals", doc.createNode({ costUnits: total, iterations: null, estimated, source: newSource }));
    else {
      node.setIn(["actuals", "costUnits"], total);
      node.setIn(["actuals", "estimated"], estimated);
      node.setIn(["actuals", "source"], newSource);
    }
    return { before: { costUnits: prior.costUnits ?? null, estimated: prior.estimated ?? true, source: prior.source ?? null }, after: { costUnits: total, estimated, source: newSource, added: units, ...(n ? { note: n } : {}) }, file: entry.file };
  });
  const ceiling = orderCeiling(fdir, out.file);
  const paths = finish({ root, audit, now, via, action: "record-cost", ids: { orderId: id }, before: out.before, after: out.after, changes: [{ path: join(fdir, "orders", "ledger.yaml"), change: "modified" }] });
  return { id, costUnits: out.after.costUnits, estimated: out.after.estimated, source: out.after.source, ceiling, over: ceiling !== null && out.after.costUnits > ceiling, paths };
}

// ---------------------------------------------------------------- order file status and acceptance receipt

/** The order file's own `status` (spec enum) follows the ledger state, so the two files do not disagree. */
const STATUS_FOR_STATE = { draft: "quoted", ready: "quoted", stopped: "quoted", "in-progress": "in-production", "in-inspection": "inspecting", returned: "returned", accepted: "accepted-by-buyer" };

/** Set `status:` in an order file, keeping comments (yaml Document), replaced atomically. Returns true when the file changed. */
function syncOrderStatus(fdir, file, status) {
  if (!status || typeof file !== "string" || !/^[0-9A-Za-z._-]+\.ya?ml$/.test(file)) return false;
  const path = join(fdir, "orders", file);
  const st = lstatOrNull(path);
  if (!st || !st.isFile()) return false;
  const doc = parseDocument(readFileSync(path, "utf8"));
  if (doc.errors.length || doc.get("status") === status || doc.get("status") === undefined) return false;
  doc.set("status", status);
  writeFileAtomic.sync(path, String(doc));
  return true;
}

/**
 * Write a receipt line to audit/receipts.ndjson for an order that is accepted: who accepted it, when, its cost (estimate) and the evidence
 * the engine had (the latest run record's outcome and gate results). The signer is whatever the caller says; there is no authentication.
 */
/** Throws unless a receipt could be written for this factory. Called BEFORE an order moves to accepted (a terminal state), so a broken audit folder or key refuses the acceptance instead of leaving an accepted order with no receipt. */
export function assertReceiptWritable({ root, factoryId, receiptKey }) {
  const fdir = factoryFolder(root, factoryId);
  prepareAudit(fdir, "receipts.ndjson");
  ensureReceiptDirs(fdir, { checkpoints: Boolean(receiptKey) });
  if (receiptKey) {
    try {
      loadPrivateKey(receiptKey, { repoRoot: root });
      if (!isGitRepo(root)) throw new ReceiptError("a signed receipt needs a git worktree", "git");
      const top = repoRoot(root);
      const realFdir = realpathSync(fdir);
      const allowed = [relative(top, join(realFdir, "orders")), relative(top, join(realFdir, "audit"))];
      const dirty = dirtyOutside(top, allowed);
      if (dirty.length) throw new ReceiptError(`working tree has uncommitted code: ${dirty.slice(0, 5).join(", ")}`, "dirty");
    } catch (e) {
      throw new WorkspaceError([e.message], "receipt-not-writable");
    }
  }
}

export function recordAcceptance({ root, factoryId, id, by, now, receiptKey = null, model = null }) {
  const fdir = factoryFolder(root, factoryId);
  const problems = [];
  const idp = orderIdProblem(id);
  if (idp) problems.push(idp);
  const who = text("by", by, 100, problems);
  if (problems.length) throw new WorkspaceError(problems);
  const o = showOrder({ root, factoryId, id });
  if (o.state !== "accepted") throw new WorkspaceError([`${id} is ${o.state}, not accepted; no receipt written`], "bad-state");
  const key = receiptKey ? loadPrivateKey(receiptKey, { repoRoot: root }) : null;
  const audit = prepareAudit(fdir, "receipts.ndjson");
  let run = null;
  let fullRun = null;
  const runsDir = join(fdir, "audit", "runs");
  if (lstatOrNull(runsDir)?.isDirectory()) {
    const latest = readdirSync(runsDir).filter((f) => f.startsWith(`${id}-`) && f.endsWith(".json")).sort().pop();
    if (latest) {
      try {
        const r = JSON.parse(readFileSync(join(runsDir, latest), "utf8"));
        run = { file: `audit/runs/${latest}`, outcome: r.outcome, gates: (r.gates ?? []).map((g) => ({ gate: g.gate, status: g.status })), totalCostUnits: r.totalCostUnits };
        fullRun = { ...run, runId: latest.replace(/\.json$/, ""), startedAt: r.startedAt, finishedAt: r.finishedAt, iteration: r.iteration, attempt: r.attempt, gates: r.gates ?? [] };
      } catch { run = { file: `audit/runs/${latest}`, outcome: "unreadable" }; }
    }
  }
  const line = { at: stamp(now), orderId: id, title: o.title, outcome: o.outcome, acceptanceGates: o.acceptanceGates, acceptedBy: who, note: "signer is self-declared; there is no authentication", costUnits: o.costUnits, estimated: o.estimated, ceiling: o.costCeiling?.amount ?? null, latestRun: run };
  const receipt = appendAuditRecord(audit.path, line);
  const warnings = [];
  let signed = false;
  let receiptFile = null;
  let statementFile = null;
  let receiptId = null;
  try {
    const auditNow = auditState(readFileSync(join(fdir, "audit", "writes.ndjson"), "utf8"));
    const orderDoc = parseYaml(readFileSync(join(fdir, "orders", o.file), "utf8"));
    let checkpoint = null;
    if (key) checkpoint = createCheckpoint({ fdir, head: auditNow.head, length: auditNow.length, at: line.at, keyPem: key.pem });
    const built = buildReceiptStatement({ repo: root, fdir, file: o.file, orderDoc, orderId: id, costUnits: o.costUnits, ceiling: o.costCeiling?.amount ?? null, currency: o.costCeiling?.currency ?? "XXX", run: fullRun, acceptedBy: who, acceptedAt: line.at, issuedAt: line.at, audit: auditNow, checkpoint: checkpoint?.checkpoint ?? null, model, requireClean: Boolean(key) });
    const emitted = emitReceipt({ fdir, statement: built.statement, keyPem: key?.pem ?? null, label: `${id}-${built.statement.predicate.run.id}` });
    signed = emitted.signed;
    receiptId = built.statement.predicate.receipt.id;
    if (emitted.signed) receiptFile = emitted.path; else statementFile = emitted.path;
    warnings.push(...emitted.warnings);
  } catch (e) {
    warnings.push(`signed receipt: ${e.message}`);
  }
  return { receipt, path: audit.path, warnings, signed, receiptFile, statementFile, receiptId, signedKeyid: key?.keyid ?? null };
}

// ---------------------------------------------------------------- move state

/**
 * Move an order to another state, following TRANSITIONS. Entering in-progress or in-inspection is refused with code "wip-limit"
 * (total or station limit from operations.yaml) or "stop-the-line" (cost over the order ceiling) unless `override: { reason }` is given;
 * the reason lands in the audit log and the ledger entry's history. draft to ready is a plain move.
 * Returns { id, from, state, overridden, warnings, paths }.
 */
export function setOrderState({ root, factoryId, id, to, override, now, via, needsHuman, exceptionCard }) {
  const fdir = factoryFolder(root, factoryId);
  const problems = [];
  const idp = orderIdProblem(id);
  if (idp) problems.push(idp);
  if (typeof to !== "string" || !Object.hasOwn(TRANSITIONS, to)) problems.push(`state must be one of: ${Object.keys(TRANSITIONS).join(", ")}`);
  const reason = checkOverride(override, problems);
  if (problems.length) throw new WorkspaceError(problems);
  writableFolder(fdir, "orders");
  const audit = prepareAudit(fdir);
  const out = editLedger(root, factoryId, (doc, data) => {
    const entry = data.orders.find((e) => e.id === id);
    const node = entryNode(doc, id);
    if (!entry || !node) throw new WorkspaceError([`no order ${id}; known ids: ${data.orders.map((e) => e.id).join(", ") || "none"}`], "unknown-order");
    const from = entry.state;
    const allowed = TRANSITIONS[from] ?? [];
    if (!allowed.includes(to)) {
      throw new WorkspaceError([`${id} is ${from}; it cannot move to ${to}. Allowed from ${from}: ${allowed.length ? allowed.join(", ") : "none (a changed mind is a new order)"}. Nothing was written`], "bad-transition");
    }
    const breaches = [];
    const warnings = [];
    if (ACTIVE.has(to)) {
      const lim = wipLimits(fdir);
      const others = data.orders.filter((e) => e.id !== id && ACTIVE.has(e.state));
      if (!ACTIVE.has(from) && lim.total !== null && others.length + 1 > lim.total) {
        breaches.push({ kind: "wip-limit", message: `Moving ${id} to ${to} would pass the line limit. Already in progress or inspection: ${others.length} (limit ${lim.total}, totalInProgressOrders in operations.yaml)`, counts: { active: others.length, limit: lim.total } });
      }
      const station = STATE_STATION[to];
      const limit = lim.perStation[station];
      if (Number.isInteger(limit)) {
        const here = others.filter((e) => (e.station ?? STATE_STATION[e.state]) === station).length;
        if (here + 1 > limit) breaches.push({ kind: "wip-limit", message: `Moving ${id} to ${to} would pass the ${station} station limit. Already at ${station}: ${here} (limit ${limit}, perStation in operations.yaml)`, counts: { station, active: here, limit } });
      }
      const ceiling = orderCeiling(fdir, entry.file);
      const cost = entry.actuals?.costUnits ?? null;
      if (ceiling !== null && cost !== null && cost > ceiling) {
        breaches.push({ kind: "stop-the-line", message: `${id} has cost ${cost} against a ceiling of ${ceiling}, so the line is stopped for it (stopTheLine in operations.yaml)`, counts: { cost, ceiling } });
      }
      const open = (entry.dependsOn ?? []).filter((d) => data.orders.find((e) => e.id === d)?.state !== "accepted");
      if (open.length) warnings.push(`${id} depends on orders that are not accepted yet: ${open.join(", ")}`);
    }
    if (breaches.length && !reason) {
      const e = new WorkspaceError([...breaches.map((b) => b.message), "Nothing was written. To go ahead anyway, send an override with a written reason (10 to 200 characters); it is logged."], breaches[0].kind);
      e.details = breaches;
      throw e;
    }
    node.set("state", to);
    const orderFileChanged = syncOrderStatus(fdir, entry.file, STATUS_FOR_STATE[to]);
    const ignored = reason && breaches.length === 0 ? { reason, note: "nothing was breached, so the override was not needed and was not applied" } : null;
    let overrideLog = null;
    if (breaches.length) {
      const kinds = [...new Set(breaches.map((b) => b.kind))];
      overrideLog = { reason, kind: breaches[0].kind, kinds };
      const h = { at: stamp(now), station: STATE_STATION[to] ?? "line", event: `state ${from} to ${to}, override of ${kinds.join(" and ")}: ${reason}`, costUnits: entry.actuals?.costUnits ?? null, estimated: entry.actuals?.estimated !== false };
      const hist = node.get("history");
      if (hist && typeof hist.add === "function") hist.add(doc.createNode(h));
      else node.set("history", doc.createNode([h]));
    }
    return { from, warnings, overrideLog, ignored, orderFile: orderFileChanged ? entry.file : null };
  });
  const paths = finish({ root, audit, now, via, action: "set-state", ids: { orderId: id }, before: { state: out.from }, after: { state: to }, needsHuman: needsHuman === true ? true : undefined, exceptionCard: typeof exceptionCard === "string" ? exceptionCard : undefined, override: out.overrideLog ?? undefined, overrideIgnored: out.ignored ?? undefined, changes: [{ path: join(fdir, "orders", "ledger.yaml"), change: "modified" }, ...(out.orderFile ? [{ path: join(fdir, "orders", out.orderFile), change: "modified" }] : [])] });
  return { id, from: out.from, state: to, overridden: out.overrideLog !== null, overrideIgnored: out.ignored !== null, warnings: out.warnings, paths };
}
