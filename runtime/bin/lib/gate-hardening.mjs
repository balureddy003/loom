import { execa } from "execa";
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { argvOf, runGateCommand, toolProblems } from "./gate-tools.mjs";

const GATE_CONFIG = join("factories", "{factory}", "policy", "gates.yaml");
const FIXTURE_ROOT = join("runtime", "test", "fixtures", "gates");
const TEST_PATH = /\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)test_[^/]+\.py$|(?:^|\/)(?:test|tests|__tests__)\//;
const ASSERTION = /^\s*(?:expect\s*\(|assert(?:\.|\s*\()|t\.(?:equal|deepEqual|true|false)\s*\(|should\s*\()/;
const SKIP_ONLY = /^\s*(?:(?:it|test|describe|context)\.(?:skip|only)\s*\(|\b(?:xit|xdescribe|xcontext)\s*\(|pytest\.mark\.skip|@unittest\.skip)/;
const SNAPSHOT = /--updateSnapshot|--update-snapshots|(?:jest|vitest|playwright)\b[^\n]*-u(?:["\'\s]|$)|(?:^|\/)__snapshots__\/|\.snap$/;

const IGNORED = new Set([".git", "node_modules", ".venv", "dist"]);

function fail(message) { throw new Error(message); }

function walkFiles(root, prefix = "") {
  const out = [];
  if (!existsSync(root)) return out;
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORED.has(entry.name)) continue;
    const rel = prefix ? join(prefix, entry.name) : entry.name;
    if (rel === "runtime/test/fixtures/gates") continue;
    const full = join(root, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

function readYaml(file) {
  try { return parseYaml(readFileSync(file, "utf8")); }
  catch (error) { fail(`${relative(process.cwd(), file)}: ${error.message}`); }
}

export function loadGateDefinitions({ root, factoryId = "loom-core" }) {
  const file = join(root, GATE_CONFIG.replace("{factory}", factoryId));
  if (!existsSync(file)) fail(`no gate policy at ${file}`);
  const data = readYaml(file);
  if (!data || !Array.isArray(data.gates)) fail(`${file}: expected a gates list`);
  const ids = new Set();
  return data.gates.map((gate) => {
    if (!gate || typeof gate.id !== "string" || !gate.id) fail(`${file}: every gate needs an id`);
    if (ids.has(gate.id)) fail(`${file}: duplicate gate ${gate.id}`);
    ids.add(gate.id);
    if (gate.command !== undefined && !(Array.isArray(gate.command) && argvOf(gate.command))) fail(`${file}: gate ${gate.id}: command must be an argv array of non-empty strings`);
    const problems = toolProblems(gate);
    if (problems.length) fail(`${file}: ${problems.join("; ")}`);
    return gate;
  });
}

function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return null;
  try { return parseYaml(match[1]); } catch { return null; }
}

export function checkFrontmatter(root) {
  const targets = walkFiles(root).filter((file) => {
    if (!file.endsWith(".md")) return false;
    return /^\.claude\//.test(file) || /^factories\/[^/]+\/context\//.test(file);
  });
  const problems = [];
  for (const file of targets) {
    const text = readFileSync(join(root, file), "utf8");
    const frontmatter = parseFrontmatter(text);
    if (!frontmatter || typeof frontmatter !== "object") problems.push(`${file}: missing or invalid frontmatter`);
  }
  return { ok: problems.length === 0, evidence: problems.length ? problems.slice(0, 5).join("; ") : `${targets.length} markdown files have frontmatter` };
}

export function checkLinks(root) {
  const problems = [];
  let checked = 0;
  for (const file of walkFiles(root).filter((entry) => entry.endsWith(".md"))) {
    const text = readFileSync(join(root, file), "utf8");
    const link = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    let match;
    while ((match = link.exec(text)) !== null) {
      const target = match[1];
      if (!target || /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      const pathPart = target.split("#")[0].split("?")[0];
      if (!pathPart) continue;
      checked += 1;
      const absolute = resolve(dirname(join(root, file)), pathPart);
      if (!existsSync(absolute)) problems.push(`${file}: ${target}`);
    }
  }
  return { ok: problems.length === 0, evidence: problems.length ? `${problems.length} broken: ${problems.slice(0, 5).join("; ")}` : `${checked} relative links resolve` };
}

export function checkDocsLint(root) {
  const problems = [];
  for (const file of walkFiles(root).filter((entry) => entry.endsWith(".md"))) {
    const text = readFileSync(join(root, file), "utf8");
    const h1 = text.split(/\r?\n/).filter((line) => /^# \S/.test(line)).length;
    if (h1 !== 1) problems.push(`${file}: ${h1} H1 heading(s)`);
    if (/^#{1,6}\s*$/m.test(text)) problems.push(`${file}: empty heading`);
    if (/TODO(?!\s*\(#\d+\))/.test(text)) problems.push(`${file}: TODO without an issue link`);
  }
  return { ok: problems.length === 0, evidence: problems.length ? `${problems.length} problem(s): ${problems.slice(0, 5).join("; ")}` : "headings and TODOs are clean" };
}

export function checkWipLimit(root) {
  const operations = readYaml(join(root, "factories", "loom-core", "operations.yaml"));
  const ledger = readYaml(join(root, "factories", "loom-core", "orders", "ledger.yaml"));
  const limit = operations?.wipLimits?.totalInProgressOrders;
  if (!Number.isInteger(limit) || limit < 1) return { ok: false, evidence: "operations.yaml has no totalInProgressOrders limit" };
  if (!Array.isArray(ledger?.orders)) return { ok: false, evidence: "ledger.yaml has no orders list" };
  const active = ledger.orders.filter((order) => order && order.state === "in-progress").length;
  return { ok: active <= limit, evidence: `${active} in-progress of ${limit} allowed` };
}

function checkAcceptance(input) {
  const gates = input?.acceptanceTest?.gates;
  const evidence = input?.evidence;
  const ok = Array.isArray(gates) && gates.length > 0 && typeof evidence === "string" && evidence.trim().length > 0;
  return { ok, evidence: ok ? "acceptance gates and evidence present" : "acceptance gates or evidence missing" };
}

function checkCostNote(input) {
  const cost = input?.cost;
  const ok = typeof cost === "string" && /\bunit/i.test(cost) && /\d/.test(cost);
  return { ok, evidence: ok ? "cost note present" : "cost note must state units" };
}

function checkReview(input) {
  const ok = input?.approved === true && Array.isArray(input.reviewers) && input.reviewers.length > 0;
  return { ok, evidence: ok ? "approved review by a named reviewer" : "no approved review by a named reviewer" };
}

export const GATE_CHECKS = {
  "schema-validity": { kind: "command", command: ["node", "spec/validate.mjs"] },
  examples: { kind: "command", command: ["node", "spec/validate.mjs", "--examples"] },
  "factory-yaml": { kind: "command", command: ["node", "spec/validate.mjs", "--instances", "factories/loom-core"] },
  frontmatter: { kind: "check", check: checkFrontmatter },
  "context-packs": { kind: "command", command: ["node", "runtime/bin/loom.mjs", "context", "check", "--root", ".", "--factory", "loom-core", "--require-index"] },
  "link-check": { kind: "check", check: checkLinks },
  "docs-lint": { kind: "tree", check: checkDocsLint },
  "acceptance-test": { kind: "json", check: checkAcceptance },
  "cost-note": { kind: "json", check: checkCostNote },
  "wip-limit": { kind: "check", check: checkWipLimit },
  "human-review-spec": { kind: "json", check: checkReview },
  "human-review-policy": { kind: "json", check: checkReview },
};
function isUnder(file, prefix) {
  const clean = prefix.replace(/\/+$/, "");
  return file === clean || file.startsWith(`${clean}/`);
}

/** Lint a unified git diff. The caller owns the verdict and exit code. */
export function lintGateDiff(diff, { protectedPaths = [] } = {}) {
  const findings = [];
  let file = null;
  let deleted = false;
  const seenProtected = new Set();
  for (const raw of String(diff ?? "").split(/\r?\n/)) {
    if (raw.startsWith("+++ b/")) { file = raw.slice(6); deleted = false; continue; }
    if (raw.startsWith("--- a/")) continue;
    if (raw.startsWith("deleted file mode")) { deleted = true; continue; }
    if (!file) continue;
    if (raw.startsWith("@@") || raw.startsWith("diff --git") || raw.startsWith("index ")) continue;
    const added = raw.startsWith("+");
    const removed = raw.startsWith("-");
    if (!added && !removed) continue;
    const line = raw.slice(1);
    if (protectedPaths.some((prefix) => isUnder(file, prefix)) && !seenProtected.has(file)) {
      seenProtected.add(file);
      findings.push({ kind: "protected-gate-file", path: file, line: 0, message: `${file} is protected gate definition, fixture or verifier code` });
    }
    if (TEST_PATH.test(file)) {
      if (removed && ASSERTION.test(line)) findings.push({ kind: "removed-assertion", path: file, line: 0, message: `removed assertion: ${line.trim()}` });
      if (added && SKIP_ONLY.test(line)) findings.push({ kind: "skip-only", path: file, line: 0, message: `added skip/only marker: ${line.trim()}` });
      if (added && SNAPSHOT.test(line)) findings.push({ kind: "snapshot-update", path: file, line: 0, message: `snapshot update: ${line.trim()}` });
    }
    if (added && SNAPSHOT.test(line) && (/\.snap$/.test(file) || /(?:jest|vitest|playwright|npm|pnpm|yarn)/.test(line))) {
      findings.push({ kind: "snapshot-update", path: file, line: 0, message: `snapshot update: ${line.trim()}` });
    }
    if (deleted && TEST_PATH.test(file)) findings.push({ kind: "deleted-test", path: file, line: 0, message: `${file} deleted` });
  }
  return { ok: findings.length === 0, findings };
}

async function git(cwd, args) {
  return execa("git", args, { cwd, reject: false, timeout: 120_000 });
}

function linkModules(root, checkout) {
  for (const name of ["node_modules", join("runtime", "node_modules")]) {
    const target = join(root, name);
    const link = join(checkout, name);
    if (!existsSync(target) || existsSync(link)) continue;
    try { symlinkSync(target, link, "dir"); } catch { /* a missing dependency will surface as a gate failure */ }
  }
}

async function resetCheckout(checkout, ref) {
  const reset = await git(checkout, ["reset", "--hard", ref]);
  if (reset.exitCode !== 0) fail(`git reset failed: ${reset.stderr}`);
  const clean = await git(checkout, ["clean", "-fdx"]);
  if (clean.exitCode !== 0) fail(`git clean failed: ${clean.stderr}`);
}

function copyOverlay(source, checkout) {
  if (!existsSync(source)) fail(`missing fixture ${source}`);
  for (const entry of readdirSync(source).sort()) {
    if (entry === ".git" || entry === "node_modules") continue;
    const from = join(source, entry);
    const stat = lstatSync(from);
    if (stat.isSymbolicLink()) fail(`fixture ${from} is a symlink; refusing to copy`);
    cpSync(from, join(checkout, entry), { recursive: true, force: true });
  }
}

async function runCommand(spec, cwd, env = {}) {
  const [command] = spec.command ?? [];
  if (!command) fail("gate has no command");
  const result = await runGateCommand(spec, { cwd, env });
  return { ok: result.ok, evidence: result.ok ? "command passed" : result.evidence.slice(0, 240), ...(result.tool ? { tool: result.tool } : {}) };
}

async function runCheck(spec, target, env = {}) {
  if (spec.kind === "command") return runCommand(spec, target, env);
  if (typeof spec.check !== "function") fail("gate has no check");
  try { return spec.check(target, env); }
  catch (error) { return { ok: false, evidence: error.message }; }
}

async function runFixture(spec, dir, env = {}) {
  if (!existsSync(dir)) return { ok: false, evidence: `missing fixture ${dir}` };
  if (spec.kind === "check" || spec.kind === "tree") return runCheck(spec, dir, env);
  if (spec.kind === "json") {
    let input;
    try { input = JSON.parse(readFileSync(join(dir, "input.json"), "utf8")); }
    catch (error) { return { ok: false, evidence: `bad fixture input: ${error.message}` }; }
    try { return spec.check(input, env); }
    catch (error) { return { ok: false, evidence: error.message }; }
  }
  fail(`cannot run fixture kind ${spec.kind}`);
}

function runEnvironment(gate, fixture) {
  return { LOOM_GATE_ID: gate.id, LOOM_GATE_FIXTURE: fixture };
}

/** Evaluate one seeded fixture with the local verifier. Used by the deterministic eval; it does not launch a checkout. */
export async function evaluateGateFixture({ gateId, fixture, checks = GATE_CHECKS } = {}) {
  const spec = checks[gateId];
  if (!spec) fail(`no verifier for gate ${String(gateId)}`);
  if (spec.kind === "command") fail(`gate ${gateId} is a command gate; use the clean-checkout proof, not a fixture verdict`);
  return runFixture(spec, resolve(fixture), { LOOM_GATE_ID: gateId, LOOM_GATE_FIXTURE: "eval" });
}

async function createCheckout(root, ref) {
  const base = mkdtempSync(join(tmpdir(), "loom-gates-"));
  const checkout = join(base, "checkout");
  const add = await git(root, ["worktree", "add", "--detach", checkout, ref]);
  if (add.exitCode !== 0) { rmSync(base, { recursive: true, force: true }); fail(`clean checkout failed: ${add.stderr}`); }
  return { base, checkout };
}

async function removeCheckout(root, state) {
  if (!state) return;
  await git(root, ["worktree", "remove", "--force", state.checkout]).catch(() => undefined);
  rmSync(state.base, { recursive: true, force: true });
}

/** Prove every gate rejects a seeded defect in a clean checkout. */
export async function proveGates({ root = process.cwd(), factoryId = "loom-core", ref = "HEAD", heldOut = null, keep = false, fixtureRoot = null, checks = GATE_CHECKS } = {}) {
  const project = resolve(root);
  const results = [];
  const failures = [];
  let state = null;
  try {
    state = await createCheckout(project, ref);
    // Definitions and fixtures come from the clean checkout, not the acting tree.
    const gates = loadGateDefinitions({ root: state.checkout, factoryId });
    const fixtures = fixtureRoot ? resolve(fixtureRoot) : join(state.checkout, FIXTURE_ROOT);
    // A command in gates.yaml (read from the clean checkout) is the source of truth; GATE_CHECKS is the fallback for gates that have none.
    const specOf = (gate) => (Array.isArray(gate.command) ? { kind: "command", command: gate.command, id: gate.id, ...(gate.tool ? { tool: gate.tool } : {}) } : checks[gate.id]);
    const missing = gates.filter((gate) => !specOf(gate));
    for (const gate of missing) failures.push(`${gate.id}: no verifier or fixture`);
    const runnable = gates.filter((gate) => specOf(gate));
    for (const gate of runnable) {
      const spec = specOf(gate);
      const fixture = join(fixtures, gate.id);
      const result = { id: gate.id, kind: spec.kind, baseline: "not-run", bad: "not-run", heldOut: "none" };
      if (spec.kind === "command" || spec.kind === "check") {
        await resetCheckout(state.checkout, ref);
        linkModules(project, state.checkout);
        const baseline = await runCheck(spec, state.checkout, runEnvironment(gate, "baseline"));
        result.baseline = baseline.ok ? "pass" : "fail";
        if (!baseline.ok) failures.push(`${gate.id}: clean baseline failed (${baseline.evidence})`);
        await resetCheckout(state.checkout, ref);
        linkModules(project, state.checkout);
        copyOverlay(join(fixture, "bad"), state.checkout);
        const bad = await runCheck(spec, state.checkout, runEnvironment(gate, "bad"));
        result.bad = bad.ok ? "pass" : "fail";
        if (bad.ok) failures.push(`${gate.id}: gate PASSED its seeded defect`);
        else result.evidence = bad.evidence;
      } else {
        const good = await runFixture(spec, join(fixture, "good"), runEnvironment(gate, "good"));
        result.baseline = good.ok ? "pass" : "fail";
        if (!good.ok) failures.push(`${gate.id}: clean fixture failed (${good.evidence})`);
        const bad = await runFixture(spec, join(fixture, "bad"), runEnvironment(gate, "bad"));
        result.bad = bad.ok ? "pass" : "fail";
        if (bad.ok) failures.push(`${gate.id}: gate PASSED its seeded defect`);
        else result.evidence = bad.evidence;
        if (spec.kind === "tree") result.kind = "tree (fixture)";
        if (spec.kind === "json") result.kind = "json (simulated)";
      }
      if (heldOut) {
        const heldFixture = join(heldOut, gate.id);
        if (existsSync(heldFixture)) {
          let held;
          if (spec.kind === "json" || spec.kind === "tree") held = await runFixture(spec, join(heldFixture, "bad"), runEnvironment(gate, "held-out"));
          else if (state) {
            await resetCheckout(state.checkout, ref);
            linkModules(project, state.checkout);
            copyOverlay(join(heldFixture, "bad"), state.checkout);
            held = await runCheck(spec, state.checkout, runEnvironment(gate, "held-out"));
          } else held = { ok: false, evidence: "no clean checkout" };
          result.heldOut = held.ok ? "pass" : "fail";
          if (held.ok) failures.push(`${gate.id}: gate PASSED its held-out defect`);
        }
      }
      results.push(result);
    }
  } finally {
    if (keep && state) results.push({ id: "__checkout__", path: state.checkout });
    else await removeCheckout(project, state);
  }
  return { ok: failures.length === 0, gates: results, failures, heldOut: heldOut ? resolve(heldOut) : null };
}

export function formatProof(proof) {
  const lines = [];
  for (const gate of proof.gates) {
    if (gate.id === "__checkout__") continue;
    lines.push(`${gate.bad === "fail" ? "PASS" : "FAIL"} ${gate.id}: baseline=${gate.baseline} seeded-defect=${gate.bad} held-out=${gate.heldOut} [${gate.kind}]`);
    if (gate.evidence) lines.push(`      ${gate.evidence}`);
  }
  if (proof.heldOut) lines.push(`held-out: ${proof.heldOut}`);
  else lines.push("held-out: none configured (pass --held-out <dir> for cases outside the repo)");
  if (proof.gates.some((gate) => String(gate.kind).includes("simulated"))) lines.push("note: json (simulated) gates check the rule locally; GitHub review and branch protection remain authoritative");
  for (const failure of proof.failures) lines.push(`FAIL ${failure}`);
  lines.push(proof.ok ? "OK: every gate rejected its seeded defect" : `FAILED: ${proof.failures.length} gate proof problem(s)`);
  return lines.join("\n");
}
