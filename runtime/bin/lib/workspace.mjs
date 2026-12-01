// Plain-file workspace library for `loom init` and `loom order new|list|show` (order ord_000006).
// Lives in bin/lib, not src/, because it writes files and runtime/src is read-only by rule.
// Every function takes `root` (the workspace folder, e.g. <dir>/.loom) and `factoryId` explicitly, never reads
// process state, returns plain data and throws WorkspaceError with a `problems` list. The CLI is a thin printer,
// so order 007 (interface write path) can call these functions directly.
// Imports only fs, path, ajv, yaml and write-file-atomic: no network, no process spawning.
// State moves (draft to ready and so on) are NOT here; ledger.yaml edits go through editLedger so 007 can add setState beside createOrder.
import writeFileAtomic from "write-file-atomic";
import { closeSync, linkSync, lstatSync, openSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import { join, resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { isMap, isSeq, parse as parseYaml, parseDocument, stringify } from "yaml";
import { instantiate, TemplateError } from "./template.mjs";
import { readContextIndex } from "./context-pack.mjs";
import { SCHEMAS_DIR, SPEC_DIR, TEMPLATES_DIR } from "./paths.mjs";

const ORDER_SCHEMA = join(SPEC_DIR, "schemas", "outcome-order.schema.json");
const LEDGER_SCHEMA = join(SCHEMAS_DIR, "ledger.schema.json");
export { TEMPLATES_DIR };
export const WORKSPACE_DIR = ".loom";
export const FACTORY_ID = /^[a-z][a-z0-9-]{1,62}$/;
const ORDER_ID = /^ord_[0-9a-z]{6,}$/;
const LOCK_STALE_MS = 60_000;
const LOCK_WAIT_MS = 5_000;
const CONTROL = /[\u0000-\u001f\u007f]/;

export class WorkspaceError extends Error {
  constructor(problems, code = "invalid") {
    super(problems.join("; "));
    this.name = "WorkspaceError";
    this.code = code;
    this.problems = problems;
  }
}

/** Test seam for the rollback path only. Production code never sets it. */
export const testHooks = { afterOrderFile: null };

let validators;
function compiled() {
  if (!validators) {
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    validators = {
      order: ajv.compile(JSON.parse(readFileSync(ORDER_SCHEMA, "utf8"))),
      ledger: ajv.compile(JSON.parse(readFileSync(LEDGER_SCHEMA, "utf8"))),
    };
  }
  return validators;
}
const plainErrors = (label, errors) =>
  (errors ?? []).map((e) => `${label}${e.instancePath ? ` ${e.instancePath}` : ""} ${e.message}`);

const lstatOrNull = (p) => {
  try {
    return lstatSync(p);
  } catch (e) {
    if (e && e.code === "ENOENT") return null;
    throw e;
  }
};
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// ---------------------------------------------------------------- init

/** Create <dir>/.loom/factories/<id>/ from a template. Refuses any existing .loom (even empty). Returns { root, factoryId, files }. */
export function initWorkspace({ dir, template = "manual-lite", id = "my-factory", params = {}, templatesDir = TEMPLATES_DIR }) {
  if (typeof id !== "string" || !FACTORY_ID.test(id)) {
    throw new WorkspaceError([`factory id "${id}" is not valid: use lowercase letters, digits and hyphens, 2 to 63 characters, starting with a letter`]);
  }
  if (typeof template !== "string" || !/^[a-z][a-z0-9-]*$/.test(template)) throw new WorkspaceError([`template "${template}" is not a template name`]);
  const base = resolve(dir);
  const baseStat = lstatOrNull(base);
  if (baseStat && !baseStat.isDirectory() && !(baseStat.isSymbolicLink() && statSync(base).isDirectory())) {
    throw new WorkspaceError([`${base} exists and is not a folder`]);
  }
  const root = join(base, WORKSPACE_DIR);
  if (lstatOrNull(root)) throw new WorkspaceError([`${root} already exists; loom init never writes into an existing ${WORKSPACE_DIR}. Nothing was written`], "exists");
  const templateDir = join(templatesDir, template);
  if (!lstatOrNull(templateDir)) throw new WorkspaceError([`no such template: ${template}`]);
  try {
    const files = instantiate({ templateDir, target: join(root, "factories", id), params: { ...params, id }, allowNonEmpty: false });
    return { root, factoryId: id, files };
  } catch (e) {
    if (e instanceof TemplateError) throw new WorkspaceError(e.problems);
    throw e;
  }
}

// ---------------------------------------------------------------- reading

function factoryDir(root, factoryId) {
  if (typeof factoryId !== "string" || !FACTORY_ID.test(factoryId)) throw new WorkspaceError([`factory id "${factoryId}" is not valid`]);
  const dir = join(resolve(root), "factories", factoryId);
  if (!lstatOrNull(dir)) throw new WorkspaceError([`no factory ${factoryId} under ${resolve(root)}/factories; run loom init first or pass --factory`], "missing");
  return dir;
}

/** Factory ids found under <root>/factories. */
export function listFactories(root) {
  const dir = join(resolve(root), "factories");
  if (!lstatOrNull(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && FACTORY_ID.test(e.name)).map((e) => e.name).sort();
}

function readLedger(root, factoryId) {
  const dir = factoryDir(root, factoryId);
  const path = join(dir, "orders", "ledger.yaml");
  if (!lstatOrNull(path)) throw new WorkspaceError([`no ledger at ${path}`], "missing");
  const text = readFileSync(path, "utf8");
  const doc = parseDocument(text);
  if (doc.errors.length) throw new WorkspaceError([`ledger ${path} is not valid YAML: ${doc.errors[0].message}`]);
  const data = doc.toJS();
  const v = compiled().ledger;
  if (!v(data)) throw new WorkspaceError([`ledger ${path} is not valid`, ...plainErrors("ledger", v.errors)]);
  if (data.factory !== factoryId) throw new WorkspaceError([`ledger ${path} belongs to factory "${data.factory}", not "${factoryId}"`]);
  return { dir, path, doc, data };
}

function readOrderFile(dir, file) {
  const path = join(dir, "orders", file);
  if (!/^[A-Za-z0-9._-]+$/.test(file) || file.startsWith(".")) return { status: "invalid", order: null, problems: [`order file ${path} has an unsafe name`] };
  if (!lstatOrNull(path)) return { status: "missing", order: null };
  try {
    const order = parseYaml(readFileSync(path, "utf8"));
    const v = compiled().order;
    if (v(order)) return { status: "ok", order, problems: [] };
    return { status: "invalid", order: null, problems: plainErrors(`order ${path} is not valid`, v.errors) };
  } catch (e) {
    return { status: "invalid", order: null, problems: [`order ${path} is not valid YAML: ${e?.message ?? "parse error"}`] };
  }
}

/** Rows for `order list`. Same fields the TypeScript reader derives (parity test). */
export function listOrders({ root, factoryId }) {
  const { dir, data } = readLedger(root, factoryId);
  const warnings = [];
  const listed = new Set(data.orders.map((e) => e.file));
  for (const name of readdirSync(join(dir, "orders")).sort()) {
    if (name.endsWith(".yaml") && name !== "ledger.yaml" && !listed.has(name)) warnings.push(`order file ${name} is not in the ledger`);
  }
  const orders = data.orders.map((e) => {
    const { status, order } = readOrderFile(dir, e.file);
    const costUnits = e.actuals?.costUnits ?? null;
    const ceiling = order ? order.costCeiling.amount : null;
    return {
      id: e.id,
      title: e.title,
      state: e.state,
      costUnits,
      estimated: e.actuals ? e.actuals.estimated !== false : true,
      ceiling,
      over: costUnits !== null && ceiling !== null && costUnits > ceiling,
      fileStatus: status,
    };
  });
  return { orders, warnings };
}

/** One order: ledger entry plus the order file. Unknown id throws with the known ids. */
export function showOrder({ root, factoryId, id }) {
  const { dir, data } = readLedger(root, factoryId);
  const entry = data.orders.find((e) => e.id === id);
  if (!entry) throw new WorkspaceError([`no order ${id}; known ids: ${data.orders.map((e) => e.id).join(", ") || "none"}`], "unknown-order");
  const { status, order, problems } = readOrderFile(dir, entry.file);
  return {
    id: entry.id,
    title: entry.title,
    state: entry.state,
    file: entry.file,
    fileStatus: status,
    problems: problems ?? [],
    dependsOn: entry.dependsOn ?? [],
    loop: entry.loop ?? null,
    costUnits: entry.actuals?.costUnits ?? null,
    estimated: entry.actuals ? entry.actuals.estimated !== false : true,
    outcome: order?.outcome ?? null,
    acceptanceGates: order?.acceptanceTest.gates ?? [],
    price: order?.price ?? null,
    costCeiling: order?.costCeiling ?? null,
    billOfContext: order?.billOfContext ?? [],
    orderStatus: order?.status ?? null,
  };
}

// ---------------------------------------------------------------- writing

function withLock(lockPath, fn) {
  const deadline = Date.now() + LOCK_WAIT_MS;
  let fd;
  for (;;) {
    try {
      fd = openSync(lockPath, "wx");
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      const st = lstatOrNull(lockPath);
      if (st && Date.now() - st.mtimeMs > LOCK_STALE_MS) {
        throw new WorkspaceError([`${lockPath} is older than 60 seconds. If no loom command is running, delete it and try again`], "stale-lock");
      }
      if (Date.now() > deadline) throw new WorkspaceError([`another loom command holds ${lockPath}; try again in a moment`], "locked");
      sleep(15);
    }
  }
  try {
    writeSync(fd, String(process.pid));
    closeSync(fd);
    return fn();
  } finally {
    try {
      unlinkSync(lockPath);
    } catch {
      /* already gone */
    }
  }
}

/** Replace a file atomically (temp file in the same folder, then rename), by write-file-atomic (ISC). */
function replaceFile(path, text) {
  writeFileAtomic.sync(path, text);
}

/** Edit the ledger under its lock. `mutate(doc, data)` changes the yaml Document (comments survive). Seam for ord_000007 state moves. */
export function editLedger(root, factoryId, mutate) {
  const { dir } = readLedger(root, factoryId);
  return withLock(join(dir, "orders", ".ledger.lock"), () => {
    const cur = readLedger(root, factoryId);
    const result = mutate(cur.doc, cur.data, cur.dir);
    const after = cur.doc.toJS();
    if (!compiled().ledger(after)) throw new WorkspaceError(["the ledger would be invalid after this change; nothing was written", ...plainErrors("ledger", compiled().ledger.errors)]);
    replaceFile(cur.path, String(cur.doc));
    return result;
  });
}

/** Run `fn` while holding the factory's ledger lock (the same lock editLedger takes; not re-entrant, do not call editLedger inside). Used by ord_000007 to claim new files. */
export function withFactoryLock(root, factoryId, fn) {
  const dir = factoryDir(root, factoryId);
  return withLock(join(dir, "orders", ".ledger.lock"), fn);
}

function slugify(title) {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
  return s || "order";
}

function parseAmount(label, v, problems) {
  if (v === undefined || v === null || v === "") {
    problems.push(`${label} is required`);
    return null;
  }
  const n = typeof v === "string" ? (/^\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) {
    problems.push(`${label} must be a number, zero or more (got ${JSON.stringify(v)})`);
    return null;
  }
  return n;
}

function checkText(label, v, max, problems, required = true) {
  if (v === undefined || v === null) {
    if (required) problems.push(`${label} is required`);
    return null;
  }
  if (typeof v !== "string" || v.trim() === "") {
    problems.push(`${label} is required`);
    return null;
  }
  if (CONTROL.test(v)) problems.push(`${label} must not contain control characters or line breaks`);
  if (v.length > max) problems.push(`${label} is too long (${v.length} characters; the limit is ${max})`);
  return v.trim();
}

/** Validate input and build the order document and ledger entry parts. Throws WorkspaceError listing every problem. */
function buildOrder(input, specVersion, factoryId) {
  const problems = [];
  const title = checkText("title", input.title, 120, problems);
  const outcome = checkText("outcome", input.outcome, 1000, problems);
  const gates = Array.isArray(input.gates) ? input.gates : [];
  if (gates.length === 0) problems.push("at least one acceptance gate is required (--gate)");
  if (gates.length > 20) problems.push("too many acceptance gates (the limit is 20)");
  const cleanGates = gates.map((g, i) => checkText(`gate ${i + 1}`, g, 300, problems)).filter((g) => g !== null);
  const price = parseAmount("price", input.price, problems);
  const ceiling = parseAmount("cost ceiling", input.costCeiling, problems);
  const currency = input.currency ?? "XXX";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) problems.push(`currency must be three capital letters, such as USD or XXX (got ${JSON.stringify(currency)})`);
  const dependsOn = input.dependsOn ?? [];
  if (!Array.isArray(dependsOn) || dependsOn.some((d) => typeof d !== "string" || !ORDER_ID.test(d))) problems.push("dependsOn must be order ids such as ord_000001");
  const catalogItem = checkText("catalog item", input.catalogItem, 80, problems, false);
  const loop = checkText("loop", input.loop, 80, problems, false);
  let sla;
  if (input.sla !== undefined) {
    const h = Number(input.sla);
    if (!Number.isFinite(h) || h <= 0) problems.push(`sla must be a positive number of hours (got ${JSON.stringify(input.sla)})`);
    else sla = { maxCycleHours: h };
  }
  let warranty;
  if (input.warrantyDays !== undefined || input.warrantyRemedy !== undefined) {
    const d = input.warrantyDays === undefined ? 0 : Number(input.warrantyDays);
    const remedy = input.warrantyRemedy ?? "rework";
    if (!Number.isInteger(d) || d < 0) problems.push(`warranty must be a whole number of days (got ${JSON.stringify(input.warrantyDays)})`);
    else if (!["rework", "refund", "credit"].includes(remedy)) problems.push(`remedy must be rework, refund or credit (got ${JSON.stringify(remedy)})`);
    else warranty = { days: d, remedy };
  }
  const context = input.context ?? [];
  if (!Array.isArray(context) || context.some((c) => typeof c !== "string" || !/^[a-z][a-z0-9-]*(@[0-9][0-9A-Za-z.+-]*)?$/.test(c))) problems.push("context must be pack ids such as product-context or product-context@0.1.0");
  if (problems.length) throw new WorkspaceError(problems);
  return { title, outcome, gates: cleanGates, price, ceiling, currency, dependsOn: [...new Set(dependsOn)], catalogItem, loop, sla, warranty, context, specVersion, factoryId };
}

/**
 * Create an order: writes orders/<NNNNNN>-<slug>.yaml and adds a ledger entry (state draft).
 * Order of work: validate everything, take the ledger lock, allocate the id (highest on ledger or disk, plus one),
 * claim the order file by exclusive create (never overwrites), edit the ledger, remove the order file if the ledger write fails.
 * Returns { id, file, path }.
 */
export function createOrder(input) {
  const { root, factoryId } = input;
  const { dir, data } = readLedger(root, factoryId);
  const factoryDoc = parseYaml(readFileSync(join(dir, "factory.yaml"), "utf8")) ?? {};
  const specVersion = typeof factoryDoc.specVersion === "string" ? factoryDoc.specVersion : data.specVersion;
  const o = buildOrder(input, specVersion, factoryId);
  const warnings = [];
  let contextIndex;
  try { contextIndex = readContextIndex(join(dir, "context")); }
  catch (error) { throw new WorkspaceError([`cannot read the context index: ${error.message}`]); }
  if (!contextIndex.exists) warnings.push("context/index.yaml is absent; the bill of context was checked against the pack files only");
  const billOfContext = o.context.map((c) => {
    const [pack, ver] = c.split("@");
    const file = join(dir, "context", `${pack}.md`);
    if (!lstatOrNull(file)) throw new WorkspaceError([`context pack ${pack} not found (expected context/${pack}.md in the factory)`]);
    const entry = contextIndex.entries.find((item) => item.id === pack);
    if (contextIndex.exists && !entry) throw new WorkspaceError([`context pack ${pack} is not in context/index.yaml; add it before ordering`]);
    const version = ver ?? entry?.version ?? /^version:\s*["']?([^"'\s]+)/m.exec(readFileSync(file, "utf8"))?.[1];
    if (!version) throw new WorkspaceError([`context pack ${pack} has no version in its front matter; pass ${pack}@<version>`]);
    if (entry && entry.version !== version) throw new WorkspaceError([`context pack ${pack} is ${entry.version} in the index, not ${version}; update the bill or the index`]);
    return { pack, version };
  });
  const unknown = o.dependsOn.filter((d) => !data.orders.some((e) => e.id === d));
  if (unknown.length) throw new WorkspaceError([`dependsOn names an order that is not on the ledger: ${unknown.join(", ")}`]);
  let created = null;
  try {
    const made = editLedger(root, factoryId, (doc, cur, orderDir) => {
      let max = 0;
      const see = (s) => {
        const m = /^ord_(\d+)$/.exec(String(s ?? ""));
        if (m) max = Math.max(max, Number(m[1]));
      };
      for (const e of cur.orders) see(e.id);
      for (const name of readdirSync(join(orderDir, "orders"))) {
        const p = /^(\d{3,})-/.exec(name);
        if (p) max = Math.max(max, Number(p[1]));
        if (name.endsWith(".yaml") && name !== "ledger.yaml") {
          try {
            see(parseYaml(readFileSync(join(orderDir, "orders", name), "utf8"))?.id);
          } catch {
            /* unreadable file: its name still counted above */
          }
        }
      }
      const id = `ord_${String(max + 1).padStart(6, "0")}`;
      const file = `${id.slice(4)}-${slugify(o.title)}.yaml`;
      const order = {
        kind: "OutcomeOrder",
        specVersion: o.specVersion,
        id,
        factory: factoryId,
        ...(o.catalogItem ? { catalogItem: o.catalogItem } : {}),
        mode: "make-to-order",
        outcome: o.outcome,
        acceptanceTest: { gates: o.gates, buyerSignoff: true },
        price: { amount: o.price, currency: o.currency },
        costCeiling: { amount: o.ceiling, currency: o.currency },
        ...(o.sla ? { sla: o.sla } : {}),
        ...(o.warranty ? { warranty: o.warranty } : {}),
        ...(billOfContext.length ? { billOfContext } : {}),
        status: "quoted",
      };
      if (!compiled().order(order)) throw new WorkspaceError(["the order would not be valid; nothing was written", ...plainErrors("order", compiled().order.errors)]);
      const text = `# Conforms to spec/schemas/outcome-order.schema.json. Title, dependencies, state and actuals are in orders/ledger.yaml.\n${stringify(order, { lineWidth: 0 })}`;
      const path = join(orderDir, "orders", file);
      // Claim the file: write whole to a temp file, then hard-link it into place. link fails if the name exists, so nothing is overwritten.
      const tmp = join(orderDir, "orders", `.${Math.random().toString(36).slice(2)}.tmp`);
      writeFileSync(tmp, text, { flag: "wx" });
      try {
        linkSync(tmp, path);
      } catch (e) {
        if (e.code === "EEXIST") throw new WorkspaceError([`order file ${file} already exists; nothing was written`], "exists");
        throw e;
      } finally {
        unlinkSync(tmp);
      }
      created = { path, text };
      const entry = doc.createNode({
        id,
        file,
        title: o.title,
        state: "draft",
        dependsOn: o.dependsOn,
        ...(o.loop ? { loop: o.loop } : {}),
        actuals: { costUnits: null, iterations: null, estimated: true },
      });
      entry.flow = true;
      entry.get("dependsOn", true).flow = true;
      entry.get("actuals", true).flow = true;
      const seq = doc.get("orders", true);
      if (!isSeq(seq) || !isMap(entry)) throw new WorkspaceError(["the ledger has no orders list"]);
      if (seq.items.length === 0) seq.flow = false;
      seq.items.push(entry);
      testHooks.afterOrderFile?.();
      return { id, file, path };
    });
    return { ...made, warnings };
  } catch (e) {
    if (created) {
      try {
        if (readFileSync(created.path, "utf8") === created.text) unlinkSync(created.path);
      } catch (cleanup) {
        throw new WorkspaceError([...(e.problems ?? [String(e.message)]), `could not remove the new order file ${created.path} (${cleanup.message}); delete it by hand`], "rollback-failed");
      }
    }
    throw e;
  }
}
