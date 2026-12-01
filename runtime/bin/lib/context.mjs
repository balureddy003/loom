// Context Pack hygiene: read-only check, diff lint and line ablation. No command writes a pack.
// The index is metadata; bodies stay in their Markdown files and are read by reference.
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parse as parseYaml } from "yaml";
import { ContextError, PACK_ID, VERSION, entryPath, parsePackText, readContextIndex, readPackFile } from "./context-pack.mjs";
import { runEval } from "./eval-runner.mjs";

const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}/;
const H1 = /^#\s+\S/;
const HEADING = /^(#{1,6})\s+(.+?)\s*$/;

function resolvedRoot(root) { return resolve(root ?? process.cwd()); }
function resolvedContext(root, factory, contextRoot) {
  if (contextRoot) return resolve(contextRoot);
  return join(resolvedRoot(root), "factories", factory, "context");
}
function date(value) {
  if (value === undefined || value === null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
function rel(root, file) { return relative(root, file).split(sep).join("/"); }
function lineCount(body) { return body.split(/\r?\n/).filter((line) => line.trim() !== "").length; }

function readIndex(contextRoot, requireIndex) {
  try { return readContextIndex(contextRoot, { require: requireIndex }); }
  catch (error) {
    if (error instanceof ContextError) throw error;
    throw new ContextError([`could not read the context index: ${error.message}`]);
  }
}

function packProblems(pack, entry, now, problems) {
  const d = pack.data;
  if (d.kind !== "ContextPack") problems.push(`${entry.id}: kind must be ContextPack`);
  if (typeof d.id !== "string" || !PACK_ID.test(d.id)) problems.push(`${entry.id}: pack id is invalid`);
  else if (d.id !== entry.id) problems.push(`${entry.id}: pack id ${d.id} does not match the index`);
  if (typeof d.version !== "string" || !VERSION.test(d.version)) problems.push(`${entry.id}: version must look like 0.1.0`);
  if (d.version !== entry.version) problems.push(`${entry.id}: index version ${entry.version} does not match pack version ${String(d.version)}`);
  if (typeof d.owner !== "string" || d.owner.trim() === "") problems.push(`${entry.id}: owner is required`);
  if (!Array.isArray(d.sources) || d.sources.length === 0) problems.push(`${entry.id}: at least one source is required`);
  else for (const [i, source] of d.sources.entries()) {
    if (!source || typeof source !== "object") problems.push(`${entry.id}: sources[${i}] must be an object`);
    else if (typeof source.type !== "string" || typeof source.ref !== "string" || source.ref === "") problems.push(`${entry.id}: sources[${i}] needs type and ref`);
  }
  const review = date(d.reviewBy);
  const expires = date(d.expiresAt);
  if (review === undefined) problems.push(`${entry.id}: reviewBy is not a valid date-time`);
  if (expires === undefined) problems.push(`${entry.id}: expiresAt is not a valid date-time`);
  const indexReview = date(entry.reviewBy);
  const indexExpires = date(entry.expiresAt);
  if (indexReview === undefined) problems.push(`${entry.id}: index reviewBy is not a valid date-time`);
  if (indexExpires === undefined) problems.push(`${entry.id}: index expiresAt is not a valid date-time`);
  if (review && indexReview && review.getTime() !== indexReview.getTime()) problems.push(`${entry.id}: index reviewBy does not match the pack`);
  if (expires && indexExpires && expires.getTime() !== indexExpires.getTime()) problems.push(`${entry.id}: index expiresAt does not match the pack`);
  if (review && expires && expires < review) problems.push(`${entry.id}: expiresAt is earlier than reviewBy`);
  const due = review ?? (() => {
    const reviewed = date(d.freshness?.reviewedAt);
    const days = d.freshness?.maxAgeDays;
    if (!reviewed || !Number.isInteger(days) || days < 1) return null;
    return new Date(reviewed.getTime() + days * 86_400_000);
  })();
  const dueSource = review ? "reviewBy" : due ? "derived" : "unknown";
  if (!due) problems.push(`${entry.id}: no reviewBy and no usable freshness (reviewedAt + maxAgeDays)`);
  else if (due <= now) problems.push(`${entry.id}: stale (${dueSource} ${due.toISOString()})`);
  if (expires && expires <= now) problems.push(`${entry.id}: expired (${expires.toISOString()})`);
  const lines = lineCount(pack.body);
  const warnings = [];
  if (lines > 250) warnings.push(`${entry.id}: ${lines} body lines; consider splitting before 400`);
  return { review: review ?? null, expires: expires ?? null, due, dueSource, lines, warnings };
}

function sourceConflicts(packs, problems) {
  const byRef = new Map();
  for (const pack of packs) {
    for (const source of Array.isArray(pack.data.sources) ? pack.data.sources : []) {
      if (!source || typeof source.ref !== "string") continue;
      const set = byRef.get(source.ref) ?? new Set();
      set.add(source.sensitivity ?? "internal");
      byRef.set(source.ref, set);
    }
  }
  for (const [ref, set] of byRef) {
    if (set.size > 1 && (set.has("public") || set.has("restricted"))) {
      problems.push(`source ${ref} has incompatible sensitivity across packs: ${[...set].sort().join(", ")}`);
    }
  }
}

function billProblems(factoryDir, entries, problems) {
  const ordersDir = join(factoryDir, "orders");
  if (!existsSync(ordersDir)) return;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const name of readdirSync(ordersDir).filter((n) => /\.ya?ml$/.test(n) && n !== "ledger.yaml").sort()) {
    let doc;
    try { doc = parseYaml(readFileSync(join(ordersDir, name), "utf8")); }
    catch (error) { problems.push(`${name}: cannot parse order (${error.message.split("\n")[0]})`); continue; }
    if (!Array.isArray(doc?.billOfContext)) continue;
    for (const bill of doc.billOfContext) {
      if (!bill || typeof bill.pack !== "string") continue;
      const entry = byId.get(bill.pack);
      if (!entry) { problems.push(`${name}: bill of context names ${bill.pack}, which is not in the index`); continue; }
      if (bill.version !== entry.version) problems.push(`${name}: ${bill.pack} requests ${String(bill.version)} but the index has ${entry.version}`);
    }
  }
}

/** Return a deterministic report. `requireIndex` turns a missing index from a warning into a problem. */
export function checkContext({ root = process.cwd(), factory = "loom-core", contextRoot = null, now = new Date(), requireIndex = false } = {}) {
  const project = resolvedRoot(root);
  const dir = resolvedContext(project, factory, contextRoot);
  const when = date(now);
  if (!when) throw new ContextError(["now is not a valid date-time"]);
  const problems = [];
  const warnings = [];
  let index;
  try { index = readIndex(dir, requireIndex); } catch (error) {
    if (error instanceof ContextError) return { ok: false, factory, contextRoot: dir, checkedAt: when.toISOString(), packs: [], problems: error.problems, warnings };
    throw error;
  }
  if (!index.exists) {
    warnings.push(`context index not found: ${join(dir, "index.yaml")}`);
    return { ok: !requireIndex, factory, contextRoot: dir, checkedAt: when.toISOString(), packs: [], problems, warnings };
  }
  if (index.data.factory !== factory) problems.push(`context index factory ${String(index.data.factory)} does not match --factory ${factory}`);
  if (index.entries.length === 0) problems.push("context index has no packs");
  const ids = index.entries.map((entry) => entry.id);
  if (ids.join("\n") !== [...ids].sort().join("\n")) problems.push("context index packs are not sorted by id");
  if (new Set(ids).size !== ids.length) problems.push("context index has duplicate pack ids");
  const loaded = [];
  const packs = [];
  for (const entry of index.entries) {
    let pack;
    try { pack = readPackFile(entry.file); }
    catch (error) { problems.push(`${entry.id}: ${error.message}`); continue; }
    const info = packProblems(pack, entry, when, problems);
    warnings.push(...info.warnings);
    loaded.push({ entry, pack, info });
    packs.push({ id: entry.id, version: entry.version, file: rel(project, entry.file), due: info.due ? info.due.toISOString() : null, dueSource: info.dueSource, lines: info.lines });
  }
  sourceConflicts(loaded.map((item) => item.pack), problems);
  billProblems(dirname(dir), index.entries, problems);
  return { ok: problems.length === 0, factory, contextRoot: dir, checkedAt: when.toISOString(), packs, problems, warnings };
}

function changedPaths({ project, dir, base, diffFile }) {
  if (diffFile) {
    return readFileSync(diffFile, "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
      const marker = " b/";
      if (line.startsWith("+++ ")) return line.slice(4).replace(/^b\//, "");
      if (line.startsWith("diff --git ")) { const at = line.lastIndexOf(marker); return at === -1 ? null : line.slice(at + marker.length); }
      return line.replace(/^b\//, "");
    }).filter(Boolean);
  }
  const contextRel = rel(project, dir);
  let out;
  try { out = execFileSync("git", ["diff", "--name-only", "--diff-filter=ACMR", base, "--", contextRel], { cwd: project, encoding: "utf8" }); }
  catch (error) { throw new ContextError([`git diff against ${base} failed: ${String(error.stderr ?? error.message).trim()}`], "usage"); }
  return out.split(/\r?\n/).filter(Boolean);
}

/** Lint only packs changed between `base` and the working tree, or a saved diff. Read-only. */
export function lintContext({ root = process.cwd(), factory = "loom-core", contextRoot = null, base = "origin/main", diffFile = null } = {}) {
  const project = resolvedRoot(root);
  const dir = resolvedContext(project, factory, contextRoot);
  const paths = changedPaths({ project, dir, base, diffFile });
  const problems = [];
  const warnings = [];
  const changed = [];
  for (const path of paths) {
    if (!path.includes("/context/") || !path.endsWith(".md")) continue;
    const file = isAbsolute(path) ? path : join(project, path);
    if (!existsSync(file)) continue;
    if (!resolve(file).startsWith(`${dir}${sep}`)) continue;
    changed.push(rel(project, file));
    let pack;
    try { pack = readPackFile(file); } catch (error) { problems.push(`${rel(project, file)}: ${error.message}`); continue; }
    const d = pack.data;
    if (typeof d.owner !== "string" || d.owner.trim() === "") problems.push(`${rel(project, file)}: owner is required`);
    const review = date(d.reviewBy);
    if (!d.reviewBy) problems.push(`${rel(project, file)}: reviewBy is required on a changed pack`);
    else if (review === undefined) problems.push(`${rel(project, file)}: reviewBy is not a valid date-time`);
    const expires = date(d.expiresAt);
    if (expires === undefined) problems.push(`${rel(project, file)}: expiresAt is not a valid date-time`);
    if (review && expires && expires < review) problems.push(`${rel(project, file)}: expiresAt is earlier than reviewBy`);
    if (!d.provenance || typeof d.provenance !== "object" || Array.isArray(d.provenance)) problems.push(`${rel(project, file)}: provenance is required on a changed pack`);
    else {
      if (typeof d.provenance.sourceOrder !== "string" && typeof d.provenance.runId !== "string") problems.push(`${rel(project, file)}: provenance needs sourceOrder or runId`);
      if (!Array.isArray(d.provenance.evidence) || d.provenance.evidence.length === 0) problems.push(`${rel(project, file)}: provenance.evidence must not be empty`);
      else for (const evidence of d.provenance.evidence) if (typeof evidence !== "string" || evidence.trim() === "" || !/^(https:\/\/|[A-Za-z0-9._/-]+$)/.test(evidence)) problems.push(`${rel(project, file)}: provenance.evidence must be a repo path or https URL`);
    }
    if (!Array.isArray(d.sources) || d.sources.length === 0) problems.push(`${rel(project, file)}: at least one source is required`);
    const lines = pack.body.split(/\r?\n/);
    const nonEmpty = lines.filter((line) => line.trim() !== "").length;
    if (nonEmpty > 400) problems.push(`${rel(project, file)}: ${nonEmpty} body lines exceeds the 400-line cap`);
    else if (nonEmpty > 250) warnings.push(`${rel(project, file)}: ${nonEmpty} body lines; consider splitting before 400`);
    const h1 = lines.filter((line) => H1.test(line)).length;
    if (h1 !== 1) problems.push(`${rel(project, file)}: expected exactly one H1, found ${h1}`);
    const seen = new Set();
    for (const line of lines) {
      const m = HEADING.exec(line);
      if (!m) continue;
      const key = m[2].trim().toLowerCase();
      if (seen.has(key)) problems.push(`${rel(project, file)}: duplicate heading "${m[2].trim()}"`);
      seen.add(key);
    }
    if (SECRET.test(readFileSync(file, "utf8"))) problems.push(`${rel(project, file)}: looks like it contains a private key or token`);
  }
  return { ok: problems.length === 0, changed, problems, warnings };
}

function copyContext(dir) {
  const temp = mkdtempSync(join(tmpdir(), "loom-context-"));
  const context = join(temp, "context");
  cpSync(dir, context, { recursive: true });
  return { temp, context };
}

function hasContextCase(casesFile) {
  const doc = parseYaml(readFileSync(casesFile, "utf8"));
  const list = Array.isArray(doc?.cases) ? doc.cases : doc?.id ? [doc] : [];
  return list.filter((item) => item?.kind === "context").length;
}

/** Remove one body line at a time and run only context cases. Advisory: it reports, never edits the real pack. */
export async function ablateContext({ root = process.cwd(), factory = "loom-core", contextRoot = null, casesPath = null, baselinePath = null, packIds = null } = {}) {
  const project = resolvedRoot(root);
  const dir = resolvedContext(project, factory, contextRoot);
  const index = readIndex(dir, true);
  const cases = casesPath ? (isAbsolute(casesPath) ? casesPath : resolve(project, casesPath)) : join(project, "runtime", "test", "eval", "cases.yaml");
  const baseline = baselinePath ? (isAbsolute(baselinePath) ? baselinePath : resolve(project, baselinePath)) : join(project, "runtime", "test", "eval", "baseline.ndjson");
  let caseCount;
  try { caseCount = hasContextCase(cases); } catch (error) { throw new ContextError([`cannot read cases: ${error.message}`]); }
  const selected = packIds && packIds.length ? index.entries.filter((entry) => packIds.includes(entry.id)) : index.entries;
  if (packIds && packIds.length) {
    const known = new Set(index.entries.map((entry) => entry.id));
    const missing = packIds.filter((id) => !known.has(id));
    if (missing.length) throw new ContextError([`unknown pack id(s): ${missing.join(", ")}`]);
  }
  if (caseCount === 0) return { ok: true, measured: false, status: "UNMEASURED", reason: "no context cases in the eval file", packs: [] };
  if (!existsSync(baseline)) throw new ContextError([`baseline not found: ${baseline}`], "missing");
  const { temp, context } = copyContext(dir);
  const results = [];
  try {
    for (const entry of selected) {
      const original = readFileSync(entry.file, "utf8");
      const parsed = parsePackText(original, entry.id);
      const bodyLines = parsed.body.split(/\r?\n/);
      const target = entryPath(context, entry);
      const lines = [];
      for (let i = 0; i < bodyLines.length; i += 1) {
        if (bodyLines[i].trim() === "") continue;
        const nextBody = bodyLines.filter((_, j) => j !== i).join("\n");
        writeFileSync(target, parsed.frontmatter + nextBody + (original.endsWith("\n") ? "\n" : ""));
        let status;
        try {
          const run = await runEval({ root: project, casesPath: cases, baselinePath: baseline, repeat: 1, contextRoot: context, onlyKinds: ["context"] });
          status = run.ok ? "inert" : "effect";
        } catch (error) { status = `error: ${error.message}`; }
        lines.push({ line: i + 1, status, text: bodyLines[i].slice(0, 160) });
        writeFileSync(target, original);
      }
      results.push({ id: entry.id, lines });
    }
  } finally { rmSync(temp, { recursive: true, force: true }); }
  const summary = results.reduce((acc, pack) => {
    for (const line of pack.lines) { if (line.status === "effect") acc.effect += 1; else if (line.status === "inert") acc.inert += 1; else acc.error += 1; }
    return acc;
  }, { effect: 0, inert: 0, error: 0 });
  return { ok: true, measured: true, status: "MEASURED", cases: caseCount, packs: results, summary };
}