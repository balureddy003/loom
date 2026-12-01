// Deterministic eval runner for the harness itself. YAML cases in, NDJSON out, a committed baseline compared.
// No model call: every result is a recorded decision (Cedar, a gate verdict, a loop state or a CostEvent shape).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse as parseYaml } from "yaml";
import writeFileAtomic from "write-file-atomic";
import { check, loadHarness } from "./harness.mjs";
import { evaluateGateFixture } from "./gate-hardening.mjs";
import { validateCostEvent } from "./cost-events.mjs";
import { runLoop } from "./engine/machine.mjs";
import { readContextIndex, readPackFile } from "./context-pack.mjs";

const DEFAULT_CASES = join("runtime", "test", "eval", "cases.yaml");
const DEFAULT_BASELINE = join("runtime", "test", "eval", "baseline.ndjson");
const SECRET_KEY = /key|secret|token|password|authorization|credential/i;

export class EvalError extends Error {
  constructor(message) { super(message); this.name = "EvalError"; }
}

function fail(message) { throw new EvalError(message); }

function rooted(root, value, fallback) {
  const chosen = value ?? fallback;
  return isAbsolute(chosen) ? chosen : resolve(root, chosen);
}

/** Remove fields that look like credentials before anything reaches stdout or the baseline. */
export function redact(value) {
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redact(item);
  return out;
}

function loadCases(file) {
  if (!existsSync(file)) fail(`cases file not found: ${file}`);
  const stat = statSync(file);
  const files = stat.isDirectory()
    ? readdirSync(file).filter((name) => /\.ya?ml$/i.test(name)).sort().map((name) => join(file, name))
    : [file];
  if (!files.length) fail(`no YAML cases under ${file}`);
  const cases = [];
  for (const path of files) {
    let doc;
    try { doc = parseYaml(readFileSync(path, "utf8")); }
    catch (error) { fail(`${relative(process.cwd(), path)}: ${error.message}`); }
    const list = Array.isArray(doc?.cases) ? doc.cases : doc?.id ? [doc] : null;
    if (!list) fail(`${relative(process.cwd(), path)}: expected a cases list`);
    for (const item of list) {
      if (!item || typeof item.id !== "string" || !item.id.trim()) fail(`${relative(process.cwd(), path)}: every case needs an id`);
      if (!["cedar", "gate", "loop", "cost-event", "context"].includes(item.kind)) fail(`${item.id}: unknown kind ${String(item.kind)}`);
      cases.push(item);
    }
  }
  const ids = new Set();
  for (const item of cases) {
    if (ids.has(item.id)) fail(`duplicate case ${item.id}`);
    ids.add(item.id);
  }
  return cases.sort((a, b) => a.id.localeCompare(b.id));
}

function loadBaseline(file) {
  if (!existsSync(file)) fail(`baseline not found: ${file}; run with --update-baseline to create it`);
  const map = new Map();
  String(readFileSync(file, "utf8")).split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    let row;
    try { row = JSON.parse(line); } catch (error) { fail(`${file}:${index + 1}: not JSON (${error.message})`); }
    if (!row || typeof row.case !== "string" || !row.result) fail(`${file}:${index + 1}: every line needs case and result`);
    if (map.has(row.case)) fail(`${file}:${index + 1}: duplicate case ${row.case}`);
    map.set(row.case, row.result);
  });
  return map;
}

function policyFor(root, item, override) {
  return override ?? rooted(root, item.policy, join("factories", "loom-core", "policy", "harness.yaml"));
}

async function cedar(item, root, override, cache) {
  const policy = policyFor(root, item, override);
  if (!existsSync(policy)) fail(`${item.id}: policy not found: ${policy}`);
  let compiled = cache.get(policy);
  if (!compiled) { compiled = loadHarness(policy); cache.set(policy, compiled); }
  const scratch = mkdtempSync(join(tmpdir(), "loom-eval-"));
  try {
    const answer = check(compiled, {
      action: item.action,
      target: item.target,
      repoRoot: scratch,
      protect: Array.isArray(item.protect) ? item.protect : [],
      tree: item.tree === true,
    });
    return { decision: answer.decision, rule: answer.rule ?? null };
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}

async function gate(item, root) {
  if (!item.gate || !item.fixture) fail(`${item.id}: gate cases need gate and fixture`);
  const verdict = await evaluateGateFixture({ gateId: item.gate, fixture: rooted(root, item.fixture) });
  return { ok: Boolean(verdict.ok) };
}

async function loop(item) {
  const phases = (Array.isArray(item.phases) && item.phases.length ? item.phases : ["plan", "act"]).map((name) => ({ name }));
  const maxIterations = Number.isInteger(item.maxIterations) ? item.maxIterations : 2;
  const script = Array.isArray(item.script) ? item.script : [];
  let cursor = 0;
  const runPhase = async ({ phase }) => {
    const call = script[cursor++] ?? {};
    if (call.error) throw new Error(String(call.error));
    return {
      step: call.step ?? { phase: phase.name },
      ...(call.stop !== undefined ? { stop: call.stop } : {}),
      ...(call.verdict !== undefined ? { verdict: call.verdict } : {}),
    };
  };
  const result = await runLoop({ phases, maxIterations, runPhase });
  return { final: result.final, iterations: result.iteration, steps: result.steps.length };
}

async function context(item, { contextRoot }) {
  const requirements = Array.isArray(item.requires) ? item.requires : null;
  if (!requirements || requirements.length === 0) fail(`${item.id}: context cases need a non-empty requires list`);
  const index = readContextIndex(contextRoot, { require: true });
  const byId = new Map(index.entries.map((entry) => [entry.id, entry]));
  const missing = [];
  for (const requirement of requirements) {
    if (!requirement || typeof requirement.pack !== "string" || typeof requirement.text !== "string" || requirement.text === "") {
      fail(`${item.id}: each requirement needs pack and non-empty text`);
    }
    const entry = byId.get(requirement.pack);
    if (!entry) { missing.push(`${requirement.pack}: not in index`); continue; }
    let pack;
    try { pack = readPackFile(entry.file); } catch (error) { missing.push(`${requirement.pack}: ${error.message}`); continue; }
    if (!pack.body.split(/\r?\n/).includes(requirement.text)) missing.push(`${requirement.pack}: line not found`);
  }
  return { ok: missing.length === 0, missing };
}

async function runCase(item, { root, policy, cache, contextRoot }) {
  if (item.kind === "cedar") return cedar(item, root, policy, cache);
  if (item.kind === "gate") return gate(item, root);
  if (item.kind === "loop") return loop(item);
  if (item.kind === "cost-event") return validateCostEvent(item.event);
  if (item.kind === "context") return context(item, { contextRoot });
  return fail(`${item.id}: unknown kind ${String(item.kind)}`);
}

function summary(result) {
  return { type: "summary", ok: result.ok, cases: result.cases, failed: result.failures.length, baseline: result.baseline };
}

/** Run every case and compare with the baseline. Returns NDJSON-ready rows; the CLI owns printing and exit codes. */
export async function runEval({ root = process.cwd(), casesPath = null, baselinePath = null, repeat = 2, updateBaseline = false, policy = null, contextRoot = null, onlyKinds = null } = {}) {
  const project = resolve(root);
  const casesFile = rooted(project, casesPath, DEFAULT_CASES);
  const baselineFile = rooted(project, baselinePath, DEFAULT_BASELINE);
  let cases = loadCases(casesFile);
  if (onlyKinds !== null) {
    if (!Array.isArray(onlyKinds) || onlyKinds.length === 0 || onlyKinds.some((kind) => typeof kind !== "string")) fail("onlyKinds must be a non-empty list of case kinds");
    cases = cases.filter((item) => onlyKinds.includes(item.kind));
    if (!cases.length) fail(`no cases of kind ${onlyKinds.join(", ")}`);
  }
  if (updateBaseline && onlyKinds !== null) fail("--update-baseline cannot be combined with a kind filter");
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 10) fail("repeat must be an integer from 1 to 10");
  const policyFile = policy ? rooted(project, policy) : null;
  const contextDir = rooted(project, contextRoot, join("factories", "loom-core", "context"));
  const cache = new Map();
  const run = (item) => runCase(item, { root: project, policy: policyFile, cache, contextRoot: contextDir });

  if (updateBaseline) {
    const entries = [];
    for (const item of cases) entries.push({ case: item.id, kind: item.kind, result: redact(await run(item)) });
    mkdirSync(dirname(baselineFile), { recursive: true });
    writeFileAtomic.sync(baselineFile, entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
    return {
      ok: true,
      cases: cases.length,
      baseline: relative(project, baselineFile),
      failures: [],
      lines: [{ type: "baseline", path: relative(project, baselineFile), cases: cases.length }],
    };
  }

  const baseline = loadBaseline(baselineFile);
  const known = new Set(cases.map((item) => item.id));
  if (onlyKinds !== null) for (const id of [...baseline.keys()]) if (!known.has(id)) baseline.delete(id);
  const failures = [];
  for (const id of [...baseline.keys()].sort()) if (!known.has(id)) failures.push(`case ${id}: in baseline but not in cases`);
  const lines = [];
  for (const item of cases) {
    const expected = baseline.get(item.id);
    const observed = [];
    for (let n = 1; n <= repeat; n += 1) observed.push(await run(item));
    const stable = observed.every((result) => isDeepStrictEqual(result, observed[0]));
    if (!stable) failures.push(`case ${item.id}: unstable across ${repeat} repeats`);
    if (!expected) failures.push(`case ${item.id}: missing from baseline`);
    else if (!isDeepStrictEqual(observed[0], expected)) failures.push(`case ${item.id}: expected ${JSON.stringify(expected)} got ${JSON.stringify(observed[0])}`);
    observed.forEach((result, index) => {
      lines.push({
        case: item.id,
        kind: item.kind,
        repeat: index + 1,
        result: redact(result),
        pass: Boolean(expected) && isDeepStrictEqual(result, expected),
      });
    });
  }
  const result = { ok: failures.length === 0, cases: cases.length, failures, baseline: relative(project, baselineFile), lines };
  result.lines.push(summary(result));
  return result;
}
