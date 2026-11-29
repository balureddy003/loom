#!/usr/bin/env node
// Zero-dependency runner for evals/north-star.eval.json.
// It runs the automated probes against a Loom CLI and prints a baseline-aware scorecard.
// Manual cases are listed with their rubric; they are not scored until an evidence file exists.
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const argv = process.argv.slice(2);
const has = (name) => argv.includes(name);
const arg = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
};

function normalizeCommand(cmd) {
  const base = process.cwd();
  return cmd
    .split(/\s+/)
    .filter(Boolean)
    .map((part, i) => {
      if (i === 0 && part.includes('/') && !part.startsWith('/')) return resolve(base, part);
      if (i > 0 && /\.(mjs|js|cjs)$/.test(part) && !part.startsWith('/')) return resolve(base, part);
      return part;
    })
    .join(' ');
}

const LOOM = normalizeCommand(arg('--loom', process.env.LOOM_BIN || 'loom'));
const OUT = arg('--json', '');
const FILTER = arg('--filter', '').toLowerCase();
const STRICT = has('--strict');
const STRICT_MANUAL = has('--strict-manual');
const SHOW_MANUAL = has('--manual');
const LIST = has('--list');
const EVIDENCE = arg('--evidence', join(HERE, 'evidence'));

const CASES = JSON.parse(readFileSync(join(HERE, 'north-star.eval.json'), 'utf8')).cases;
const PANEL = ['discovery', 'trust', 'co-design', 'contract', 'fund', 'build', 'verify', 'handover', 'realization', 'settle', 'warrant', 'exit'];

function clean(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, 280);
}

function exec(cmd, args, opts = {}) {
  const parts = cmd.split(/\s+/).filter(Boolean);
  const bin = parts.shift();
  const r = spawnSync(bin, [...parts, ...args], {
    cwd: opts.cwd,
    encoding: 'utf8',
    env: { ...process.env, ...(opts.env || {}) },
    timeout: opts.timeout || 120000,
  });
  if (r.error) throw r.error;
  return r;
}

function first(r) {
  const lines = ((r.stderr || '') + '\n' + (r.stdout || ''))
    .split('\n')
    .map((line) => clean(line))
    .filter(Boolean);
  const bad = lines.filter((line) => /must NOT|additional|invalid|FAIL|error/i.test(line));
  return clean((bad.length ? bad.slice(-3) : lines.slice(-3)).join(' | ')) || 'no output';
}

function setup() {
  const tmp = mkdtempSync(join(tmpdir(), 'loom-eval-'));
  const r = exec(LOOM, ['init', '.', '--id', 'eval'], { cwd: tmp });
  if (r.status !== 0) throw new Error('init failed: ' + first(r));
  // The generated factory's default gate is `npm test`. Give the fixture a
  // real, passing test command so BC-01 tests the run path, not an absent project.
  writeFileSync(
    join(tmp, 'package.json'),
    JSON.stringify({
      name: 'loom-eval-fixture',
      private: true,
      scripts: { test: 'node -e "process.exit(0)"' },
    }, null, 2) + '\n',
  );
  return { tmp, factory: join(tmp, '.loom', 'factories', 'eval') };
}

function withFactory(fn) {
  const c = setup();
  try {
    return fn(c);
  } finally {
    rmSync(c.tmp, { recursive: true, force: true });
  }
}

function newOrder(c, opts = {}) {
  const r = exec(
    LOOM,
    [
      'order', 'new',
      '--title', 'Eval order',
      '--outcome', 'A thing works',
      '--gate', 'tests pass',
      '--ceiling', String(opts.ceiling == null ? 5 : opts.ceiling),
      '--price', String(opts.price == null ? 8 : opts.price),
    ],
    { cwd: c.tmp },
  );
  if (r.status !== 0) throw new Error('order new failed: ' + first(r));
  const file = readdirSync(join(c.factory, 'orders')).find((f) => f.endsWith('.yaml') && f !== 'ledger.yaml');
  if (!file) throw new Error('order new wrote no order file');
  const path = join(c.factory, 'orders', file);
  if (opts.extra) appendFileSync(path, '\n' + opts.extra + '\n');
  return { id: 'ord_000001', path };
}

function validate(c) {
  return exec(LOOM, ['validate', '.'], { cwd: c.tmp });
}

function setState(c, to) {
  return exec(LOOM, ['state', 'ord_000001', to], { cwd: c.tmp });
}

function showJson(c) {
  const r = exec(LOOM, ['order', 'show', 'ord_000001', '--json'], { cwd: c.tmp });
  if (r.status !== 0) throw new Error('order show failed: ' + first(r));
  const text = r.stdout || '';
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('order show printed no JSON: ' + clean(text));
  return JSON.parse(text.slice(a, b + 1));
}

function runStub(c) {
  return exec(LOOM, ['run', 'ord_000001', '--executor', 'stub'], { cwd: c.tmp, timeout: 60000 });
}

function runRecord(r) {
  const m = (r.stdout || '').match(/run record:\s*(.+)/i);
  if (!m) throw new Error('run printed no record path: ' + first(r));
  return JSON.parse(readFileSync(m[1].trim(), 'utf8'));
}

function acceptOrder(c) {
  return setState(c, 'accepted');
}

function hasEvidence(id) {
  const dir = join(EVIDENCE, id);
  if (existsSync(dir)) {
    try {
      return readdirSync(dir).length > 0;
    } catch {
      return false;
    }
  }
  return existsSync(join(EVIDENCE, id + '.md'));
}

const P = (evidence) => ({ status: 'pass', evidence: clean(evidence) });
const F = (evidence) => ({ status: 'fail', evidence: clean(evidence) });

function contractField(extra, key) {
  return withFactory((c) => {
    newOrder(c, { extra });
    const r = validate(c);
    if (r.status !== 0) return F(first(r));
    const json = showJson(c);
    return Object.prototype.hasOwnProperty.call(json, key)
      ? P('schema and show accept ' + key)
      : F('schema accepted, show omits ' + key);
  });
}

function visibleField(key, extra) {
  return withFactory((c) => {
    newOrder(c, { extra });
    const v = validate(c);
    if (v.status !== 0) return F('validate: ' + first(v));
    const json = showJson(c);
    return Object.prototype.hasOwnProperty.call(json, key)
      ? P('show includes ' + key)
      : F('show keys: ' + Object.keys(json).join(','));
  });
}

const probes = {
  baseRun: () => withFactory((c) => {
    newOrder(c);
    setState(c, 'ready');
    const r = runStub(c);
    if (r.status !== 0) return F(first(r));
    let rec;
    try {
      rec = runRecord(r);
    } catch (e) {
      return F(e.message);
    }
    const steps = Array.isArray(rec.steps) ? rec.steps.length : 0;
    return steps > 0 && /in-inspection|gates passed|critique-accepted/i.test(r.stdout)
      ? P('stub run accepted (' + steps + ' steps)')
      : F(first(r));
  }),

  baseCeiling: () => withFactory((c) => {
    newOrder(c, { ceiling: 1 });
    setState(c, 'ready');
    const r = runStub(c);
    const text = r.stdout + r.stderr;
    return /stopped-over-ceiling|cost ceiling reached/i.test(text)
      ? P('stopped over ceiling')
      : F(first(r));
  }),

  baseHarnessDeny: () => withFactory((c) => {
    const outside = join(c.tmp, '..', 'loom-eval-outside.txt');
    const r = exec(LOOM, ['harness', 'check', 'fs.write', outside, '--policy', join(c.factory, 'policy', 'harness.yaml')], { cwd: c.tmp });
    return r.status === 1 ? P('denied with exit 1') : F('exit ' + r.status + ': ' + first(r));
  }),

  baseValidateReject: () => withFactory((c) => {
    newOrder(c, { extra: 'unknownField: x' });
    const r = validate(c);
    return r.status !== 0 ? P('validator rejected unknownField') : F('validator accepted unknownField');
  }),

  baseShowContext: () => withFactory((c) => {
    newOrder(c, { extra: 'billOfContext:\n  - pack: product-context\n    version: 0.1.0' });
    const json = showJson(c);
    return JSON.stringify(json).includes('product-context')
      ? P('show includes product-context')
      : F('show keys: ' + Object.keys(json).join(','));
  }),

  baseRunDraft: () => withFactory((c) => {
    newOrder(c);
    const r = exec(LOOM, ['run', 'ord_000001', '--executor', 'stub'], { cwd: c.tmp });
    return r.status !== 0 ? P('draft refused with exit ' + r.status) : F('a draft order ran');
  }),

  buyer: () => contractField('buyer:\n  name: Priya\n  email: priya@example.com', 'buyer'),
  parties: () => contractField('parties:\n  - role: buyer\n    name: Acme', 'parties'),
  purchaseOrder: () => contractField('purchaseOrder: PO-1', 'purchaseOrder'),
  evidence: () => contractField('evidence:\n  - gate: tests pass\n    status: pass', 'evidence'),
  extensions: () => contractField('extensions: {}', 'extensions'),

  slaVisible: () => visibleField('sla', 'sla:\n  dueBy: "2020-01-01T00:00:00Z"\n  maxCycleHours: 48'),
  warrantyVisible: () => visibleField('warranty', 'warranty:\n  days: 30\n  remedy: rework'),

  pastDueSla: () => withFactory((c) => {
    newOrder(c, { extra: 'sla:\n  dueBy: "2020-01-01T00:00:00Z"\n  maxCycleHours: 48' });
    const v = validate(c);
    if (v.status !== 0) return F('validate: ' + first(v));
    setState(c, 'ready');
    const r = runStub(c);
    if (r.status !== 0) return P('refused with exit ' + r.status);
    return /sla|overdue|due date/i.test(r.stdout + r.stderr)
      ? P('refused with an SLA message')
      : F('ran a past-due order: ' + clean(r.stdout));
  }),

  contextPack: () => withFactory((c) => {
    newOrder(c, { extra: 'billOfContext:\n  - pack: product-context\n    version: 0.1.0' });
    const v = validate(c);
    if (v.status !== 0) return F('validate: ' + first(v));
    setState(c, 'ready');
    copyFileSync(join(HERE, 'probes', 'capture.mjs'), join(c.tmp, 'capture.mjs'));
    const cap = join(c.tmp, 'capture');
    const r = exec(
      LOOM,
      ['run', 'ord_000001', '--executor', 'command', '--agent-cmd', 'node capture.mjs'],
      { cwd: c.tmp, env: { EVAL_CAPTURE_DIR: cap }, timeout: 60000 },
    );
    const file = join(cap, 'plan.json');
    if (!existsSync(file)) return F('no plan capture: ' + first(r));
    const req = JSON.parse(readFileSync(file, 'utf8'));
    const read = (req.packs && req.packs.read) || [];
    return read.includes('product-context')
      ? P('packs.read: ' + read.join(','))
      : F('packs.read empty; order.billOfContext=' + JSON.stringify(req.order && req.order.billOfContext || []));
  }),

  provenance: () => withFactory((c) => {
    newOrder(c);
    setState(c, 'ready');
    const rec = runRecord(runStub(c));
    const keys = Object.keys(rec);
    const prov = rec.provenance || rec;
    const ok = ['model', 'commit', 'promptHash'].every((k) => k in prov);
    return ok ? P('provenance: ' + keys.join(',')) : F('record keys: ' + keys.join(','));
  }),

  auditChain: () => withFactory((c) => {
    newOrder(c);
    setState(c, 'ready');
    const file = join(c.factory, 'audit', 'writes.ndjson');
    if (!existsSync(file)) return F('no audit/writes.ndjson');
    const lines = readFileSync(file, 'utf8').trim().split('\n').filter(Boolean);
    if (!lines.length) return F('audit is empty');
    const bad = lines.filter((line) => {
      try {
        const j = JSON.parse(line);
        return !(j.hash && j.prevHash);
      } catch {
        return true;
      }
    });
    return bad.length
      ? F(lines.length + ' entries, no hash chain; first keys: ' + Object.keys(JSON.parse(lines[0])).join(','))
      : P(lines.length + ' chained entries');
  }),

  gates: () => withFactory((c) => {
    newOrder(c);
    setState(c, 'ready');
    const rec = runRecord(runStub(c));
    const gates = Array.isArray(rec.gates) ? rec.gates : [];
    const executed = gates.filter((g) => g.status === 'pass' || g.status === 'fail');
    if (executed.length) return P('executed: ' + executed.map((g) => g.gate).join(','));
    return F(gates.length ? 'gates present but all manual: ' + gates.map((g) => g.gate).join(',') : 'run.gates is empty');
  }),

  statusSync: () => withFactory((c) => {
    const o = newOrder(c);
    setState(c, 'ready');
    runStub(c);
    acceptOrder(c);
    const text = readFileSync(o.path, 'utf8');
    const m = text.match(/^status:\s*(\S+)/m);
    return m && m[1] === 'accepted'
      ? P('order file and ledger agree')
      : F('order file status: ' + (m ? m[1] : 'missing'));
  }),

  receipt: () => withFactory((c) => {
    const o = newOrder(c);
    setState(c, 'ready');
    runStub(c);
    acceptOrder(c);
    const orderText = readFileSync(o.path, 'utf8');
    const ledger = readFileSync(join(c.factory, 'orders', 'ledger.yaml'), 'utf8');
    const hay = orderText + '\n' + ledger;
    const signer = /\b(acceptedBy|signedBy|signer)\b/i.test(hay);
    const when = /\b(acceptedAt|signedAt|timestamp)\b/i.test(hay);
    const proof = /\b(evidence|receipt)\b/i.test(hay);
    const file = readdirSync(join(c.factory, 'orders')).some((f) => /receipt/i.test(f));
    return signer && when && (proof || file)
      ? P('signer, timestamp and evidence present')
      : F('signer=' + signer + ', timestamp=' + when + ', evidence=' + (proof || file));
  }),
};

function score(status) {
  return { pass: 2, partial: 1, fail: 0, error: -1 }[status] ?? -1;
}

const needle = FILTER;
const selected = CASES.filter((c) => !needle || (c.id + ' ' + c.title).toLowerCase().includes(needle));

if (LIST) {
  for (const c of selected) {
    console.log(c.id + '  ' + c.type.padEnd(9) + '  ' + c.priority + '  ' + c.title);
  }
  process.exit(0);
}

const results = [];
for (const c of selected) {
  if (c.type !== 'automated') {
    results.push({ ...c, status: 'manual', evidence: '' });
    continue;
  }
  const fn = probes[c.probe];
  if (!fn) {
    results.push({ ...c, status: 'error', evidence: 'no probe named ' + c.probe });
    continue;
  }
  try {
    const r = fn();
    results.push({ ...c, status: r.status, evidence: r.evidence });
  } catch (e) {
    results.push({ ...c, status: 'error', evidence: clean(e.message) });
  }
}

const auto = results.filter((r) => r.type === 'automated');
const manual = results.filter((r) => r.type === 'manual');
const weight = auto.reduce((sum, r) => sum + r.weight, 0);
const got = auto.reduce((sum, r) => sum + r.weight * Math.max(0, score(r.status)) / 2, 0);
const pct = weight ? Math.round((got / weight) * 100) : 0;
const regressions = auto.filter((r) => score(r.status) < score(r.baseline));
const gaps = auto.filter((r) => score(r.status) < score(r.target));
const covered = PANEL.filter((t) => CASES.some((c) => c.touchpoint === t));
const missingCoverage = PANEL.filter((t) => !covered.includes(t));

console.log('North-star evals  ' + new Date().toISOString());
console.log('Loom: ' + LOOM);
console.log('');
for (const r of auto) {
  const flag = score(r.status) < score(r.baseline) ? ' REGRESSION' : '';
  console.log(
    r.id.padEnd(6) + ' ' + String(r.status).padEnd(7) +
    ' base ' + String(r.baseline).padEnd(7) +
    ' target ' + String(r.target).padEnd(7) +
    ' ' + r.title + flag,
  );
  if (r.evidence) console.log('       ' + r.evidence);
}
console.log('');
console.log('Automated: ' + auto.filter((r) => r.status === 'pass').length + '/' + auto.length + ' pass' +
  ', ' + auto.filter((r) => r.status === 'partial').length + ' partial' +
  ', ' + auto.filter((r) => r.status === 'fail').length + ' fail' +
  ', ' + auto.filter((r) => r.status === 'error').length + ' error');
console.log('Weighted score: ' + pct + '%');
console.log('Baseline regressions: ' + regressions.length + (regressions.length ? ' (' + regressions.map((r) => r.id).join(', ') + ')' : ''));
console.log('Target gaps: ' + gaps.length + (gaps.length ? ' (' + gaps.map((r) => r.id).join(', ') + ')' : ''));
const evidenced = manual.filter((r) => hasEvidence(r.id)).length;
console.log('Panel coverage: ' + covered.length + '/' + PANEL.length + (missingCoverage.length ? ' missing ' + missingCoverage.join(',') : ''));
console.log('Manual checks: ' + manual.length + ', evidence: ' + evidenced + '/' + manual.length + (SHOW_MANUAL ? '' : ' (use --manual for the rubric)'));
if (SHOW_MANUAL) {
  for (const r of manual) {
    console.log('');
    console.log(r.id + ' ' + r.title + '  [' + r.baseline + ' -> ' + r.target + ']');
    (r.rubric || []).forEach((step, i) => console.log('  ' + (i + 1) + '. ' + step));
    console.log('  evidence: ' + r.evidence + (hasEvidence(r.id) ? ' [found]' : ' [missing]'));
  }
} else {
  for (const r of manual) {
    console.log('  ' + r.id + ' ' + r.title + '  [' + r.baseline + ' -> ' + r.target + ']' + (hasEvidence(r.id) ? ' [evidence]' : ' [no evidence]'));
  }
}

const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: process.cwd(), encoding: 'utf8' });
const payload = {
  generatedAt: new Date().toISOString(),
  loom: LOOM,
  cwd: process.cwd(),
  commit: commit.status === 0 ? commit.stdout.trim() : null,
  summary: {
    automated: auto.length,
    pass: auto.filter((r) => r.status === 'pass').length,
    partial: auto.filter((r) => r.status === 'partial').length,
    fail: auto.filter((r) => r.status === 'fail').length,
    error: auto.filter((r) => r.status === 'error').length,
    weightedScore: pct,
    regressions: regressions.map((r) => r.id),
    targetGaps: gaps.map((r) => r.id),
    manual: manual.length,
    manualEvidence: evidenced,
    panelCoverage: { covered: covered.length, required: PANEL.length, missing: missingCoverage },
  },
  cases: results,
};
if (OUT) {
  const path = resolve(OUT);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(payload, null, 2) + '\n');
  console.log('Wrote ' + path);
}

if (STRICT_MANUAL && manual.some((r) => !hasEvidence(r.id))) process.exit(1);
if (STRICT && (gaps.length || missingCoverage.length)) process.exit(1);
if (regressions.length) process.exit(1);
process.exit(0);
