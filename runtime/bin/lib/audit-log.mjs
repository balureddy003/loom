// Hash-chained audit records and in-process redaction (order ord_000020).
// The chain is tamper-evident, not tamper-proof: an attacker who can rewrite a whole file can rebuild it.
// Tail truncation is invisible to verify until a signed checkpoint records the expected head.
import { closeSync, constants, lstatSync, openSync, readFileSync, readdirSync, unlinkSync, writeSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

const LOCK_STALE_MS = 60_000;
const LOCK_WAIT_MS = 2_000;
const HASH = /^[a-f0-9]{64}$/;

export class AuditLogError extends Error {
  constructor(message, code = "audit") {
    super(message);
    this.name = "AuditLogError";
    this.code = code;
  }
}

const isObject = (v) => v !== null && typeof v === "object";

/** Stable JSON: object keys sorted, undefined object properties omitted. Primitives use JSON.stringify. */
export function canonicalJson(value) {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
}

/** SHA-256 of a string's bytes, or of an object's canonical bytes. Hex. */
export function digestValue(value) {
  const text = typeof value === "string" ? value : canonicalJson(value);
  return createHash("sha256").update(text).digest("hex");
}
export const shortRef = (hash) => String(hash).slice(0, 12);

const RAW_FIELDS = new Set(["args", "arguments", "toolargs", "toolarguments", "input", "output", "stdout", "stderr", "tooloutput", "toolresult", "content", "detail"]);
const normField = (key) => String(key).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

function sensitiveField(key) {
  const n = normField(key);
  if (n === "key") return true;
  if (/(token|secret|password|passwd|credential)$/.test(n)) return true;
  if (/(apikey|privatekey|publickey|accesskey|clientsecret|signingkey)$/.test(n)) return true;
  return n === "authorization" || n.startsWith("authorization");
}

const marker = (secret) => `[redacted:sha256:${shortRef(digestValue(secret))}]`;
const alreadyRedacted = (value) => String(value).includes("[redacted:sha256:");
const refFor = (value, kind) => {
  const hash = digestValue(value);
  return { redacted: true, kind, sha256: hash, ref: `sha256:${shortRef(hash)}` };
};

// Common credential shapes. They are deliberately conservative: an audit record is not a secret scanner.
const PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\bsk-(?:ant-)?[A-Za-z0-9_-]{12,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/g,
  /\bnpm_[A-Za-z0-9]{20,}\b/g,
  /\bpypi-[A-Za-z0-9_-]{20,}\b/g,
  /\bglpat-[A-Za-z0-9_-]{20,}\b/g,
  /\bxapp-[A-Za-z0-9-]{20,}\b/g,
];

function redactString(input) {
  let text = String(input);
  for (const re of PATTERNS) text = text.replace(re, (m) => marker(m));
  text = text.replace(/\bBearer\s+([A-Za-z0-9._~+/=-]{12,})/gi, (m, token) => `Bearer ${marker(token)}`);
  text = text.replace(/\bBasic\s+([A-Za-z0-9+/=]{8,})/gi, (m, token) => `Basic ${marker(token)}`);
  text = text.replace(/\b([A-Z][A-Z0-9_]*(?:TOKEN|KEY|SECRET|PASSWORD|AUTHORIZATION))\s*[:=]\s*["']?([A-Za-z0-9_./+=-]{4,})["']?/g, (m, key, value) => {
    if (alreadyRedacted(value)) return m;
    const at = m.lastIndexOf(value);
    return at < 0 ? m : `${m.slice(0, at)}${marker(value)}${m.slice(at + value.length)}`;
  });
  text = text.replace(/\b(token|api[_-]?key|secret|password|authorization)\s*[:=]\s*["']?([^\s"',}]{4,})/gi, (m, key, value) => {
    if (alreadyRedacted(value)) return m;
    const at = m.lastIndexOf(value);
    return at < 0 ? m : `${m.slice(0, at)}${marker(value)}${m.slice(at + value.length)}`;
  });
  return text;
}

function redact(value, key, seen) {
  if (value === null || value === undefined) return value;
  if (isObject(value) && value.redacted === true && typeof value.ref === "string") return value;
  if (key && RAW_FIELDS.has(normField(key))) return refFor(value, "tool-argument-or-output");
  if (key && sensitiveField(key)) return refFor(value, "secret");
  if (typeof value === "string") return redactString(value);
  if (!isObject(value)) return value;
  if (seen.has(value)) return "[redacted:cycle]";
  seen.add(value);
  if (Array.isArray(value)) {
    const out = value.map((v) => redact(v, null, seen));
    seen.delete(value);
    return out;
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined) continue;
    if (isObject(v) && v.redacted === true && typeof v.ref === "string") { out[k] = v; continue; }
    if (RAW_FIELDS.has(normField(k))) { out[k] = refFor(v, "tool-argument-or-output"); continue; }
    if (sensitiveField(k)) { out[k] = refFor(v, "secret"); continue; }
    out[k] = redact(v, k, seen);
  }
  seen.delete(value);
  return out;
}

/** Return a deep copy with secrets and raw tool content replaced by SHA-256 hashes and short refs. */
export function redactSecrets(value) {
  return redact(value, null, new WeakSet());
}

const withoutHash = (record) => {
  const copy = { ...record };
  delete copy.hash;
  return copy;
};
const withoutChain = (record) => {
  const copy = { ...record };
  delete copy.hash;
  delete copy.prevHash;
  return copy;
};

/** Self-hash one JSON snapshot (run records). Redaction runs first, so the hash commits to the stored bytes. */
export function sealRecord(record) {
  const safe = redactSecrets(withoutHash(record));
  return { ...safe, hash: digestValue(safe) };
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function withAuditLock(path, fn) {
  const lock = `${path}.lock`;
  const deadline = Date.now() + LOCK_WAIT_MS;
  let fd = null;
  while (fd === null) {
    try {
      fd = openSync(lock, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
    } catch (e) {
      if (e?.code !== "EEXIST") throw new AuditLogError(`cannot lock ${path}: ${e?.message ?? e}`, "locked");
      try {
        const st = lstatSync(lock);
        if (Date.now() - st.mtimeMs > LOCK_STALE_MS) { unlinkSync(lock); continue; }
      } catch (e2) {
        if (e2?.code === "ENOENT") continue;
        throw e2;
      }
      if (Date.now() >= deadline) throw new AuditLogError(`another writer holds ${lock}; try again in a moment`, "locked");
      sleep(20);
    }
  }
  try {
    return fn();
  } finally {
    try { closeSync(fd); } catch { /* already closed */ }
    try { unlinkSync(lock); } catch (e) { if (e?.code !== "ENOENT") throw e; }
  }
}

function readText(path) {
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch (e) {
    if (e?.code === "ENOENT") return null;
    throw e;
  }
  try { return readFileSync(fd, "utf8"); } finally { closeSync(fd); }
}

function lastRecord(path) {
  const text = readText(path);
  if (text === null || text.length === 0) return null;
  const lines = text.split("\n");
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  const raw = lines[lines.length - 1];
  let record;
  try { record = JSON.parse(raw); } catch (e) { throw new AuditLogError(`cannot append to ${path}: its last line is not valid JSON (${e.message})`, "corrupt"); }
  if (!isObject(record) || Array.isArray(record)) throw new AuditLogError(`cannot append to ${path}: its last line is not an object`, "corrupt");
  if (Object.hasOwn(record, "hash")) {
    if (!HASH.test(record.hash)) throw new AuditLogError(`cannot append to ${path}: the last line has an invalid hash`, "corrupt");
    if (digestValue(withoutHash(record)) !== record.hash) throw new AuditLogError(`cannot append to ${path}: the last line fails its hash check; run loom audit verify`, "corrupt");
  } else if (Object.hasOwn(record, "prevHash")) {
    throw new AuditLogError(`cannot append to ${path}: the last line has prevHash but no hash`, "corrupt");
  }
  return record;
}

/** Append one redacted, chained NDJSON record. Returns the object that was written. */
export function appendAuditRecord(path, entry) {
  if (!isObject(entry) || Array.isArray(entry)) throw new AuditLogError("an audit record must be an object");
  return withAuditLock(path, () => {
    const last = lastRecord(path);
    const existing = readText(path);
    if (existing) {
      const check = verifyAuditText(existing, path);
      if (!check.ok) throw new AuditLogError(`cannot append to ${path}: line ${check.line} is broken (${check.reason}); run loom audit verify`, "corrupt");
    }
    const prevHash = last ? last.hash ?? digestValue(last) : null;
    const safe = redactSecrets(withoutChain(entry));
    const hash = digestValue({ ...safe, prevHash });
    const line = { ...safe, prevHash, hash };
    const prefix = existing && !existing.endsWith("\n") ? "\n" : "";
    const fd = openSync(path, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0), 0o644);
    try { writeSync(fd, `${prefix}${JSON.stringify(line)}\n`); } finally { closeSync(fd); }
    return line;
  });
}

function fail(file, line, reason) {
  return { ok: false, file, line, reason, legacy: 0 };
}

/** Verify one NDJSON chain. The first failure is returned with its 1-based line number. */
export function verifyAuditText(text, file = "<memory>") {
  const raw = String(text).split("\n");
  while (raw.length && raw[raw.length - 1] === "") raw.pop();
  let prev = null;
  let chained = false;
  let legacy = 0;
  const warnings = [];
  for (let i = 0; i < raw.length; i++) {
    const line = i + 1;
    if (raw[i].trim() === "") return fail(file, line, "blank line (a removed or split record)");
    let record;
    try { record = JSON.parse(raw[i]); } catch (e) { return fail(file, line, `not valid JSON (${e.message})`); }
    if (!isObject(record) || Array.isArray(record)) return fail(file, line, "not a JSON object");
    const hasHash = Object.hasOwn(record, "hash");
    const hasPrev = Object.hasOwn(record, "prevHash");
    if (hasHash) {
      if (typeof record.hash !== "string" || !HASH.test(record.hash)) return fail(file, line, "hash is not a 64-character lowercase SHA-256");
      if (digestValue(withoutHash(record)) !== record.hash) return fail(file, line, "hash mismatch (the record was changed)");
      if (!hasPrev) return fail(file, line, "hash without prevHash");
      if (record.prevHash !== prev) return fail(file, line, `prevHash does not match line ${line - 1}`);
      chained = true;
    } else {
      if (hasPrev) return fail(file, line, "prevHash without hash");
      if (chained) return fail(file, line, "unchained record after a chained record");
      legacy++;
      warnings.push(`${file}:${line}: legacy record (no hash); not covered until a later line commits to it`);
    }
    prev = hasHash ? record.hash : digestValue(record);
  }
  return { ok: true, file, lines: raw.length, legacy, warnings };
}

/** Verify one JSON snapshot: a self hash, or a legacy warning. */
export function verifyAuditJson(text, file = "<memory>") {
  let record;
  try { record = JSON.parse(String(text)); } catch (e) { return fail(file, 1, `not valid JSON (${e.message})`); }
  if (!isObject(record) || Array.isArray(record)) return fail(file, 1, "not a JSON object");
  if (!Object.hasOwn(record, "hash")) return { ok: true, file, lines: 1, legacy: 1, warnings: [`${file}: legacy snapshot (no hash); not covered by a chain`] };
  if (typeof record.hash !== "string" || !HASH.test(record.hash)) return fail(file, 1, "hash is not a 64-character lowercase SHA-256");
  if (digestValue(withoutHash(record)) !== record.hash) return fail(file, 1, "hash mismatch (the snapshot was changed)");
  return { ok: true, file, lines: 1, legacy: 0, warnings: [] };
}

export function verifyAuditFile(path) {
  let text;
  try { text = readText(path); } catch (e) { return fail(path, 0, `unreadable (${e?.code ?? e?.message ?? e})`); }
  if (text === null) return fail(path, 0, "file disappeared");
  return path.endsWith(".ndjson") || path.endsWith(".jsonl") ? verifyAuditText(text, path) : verifyAuditJson(text, path);
}

function isDir(path) {
  try { return lstatSync(path).isDirectory(); } catch { return false; }
}

function walk(dir, out) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    let st;
    try { st = lstatSync(path); } catch { continue; }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(path, out);
    else if (st.isFile() && (name.endsWith(".ndjson") || name.endsWith(".jsonl") || name.endsWith(".json"))) out.push(path);
  }
}

/** Find audit files under a workspace root, factory folder, audit folder or one file. */
export function findAuditFiles(target) {
  const base = resolve(target);
  let st;
  try { st = lstatSync(base); } catch { throw new AuditLogError(`no such path: ${target}`, "missing"); }
  if (st.isFile()) return [base];
  if (!st.isDirectory()) throw new AuditLogError(`not a file or folder: ${target}`, "missing");
  const out = [];
  const direct = join(base, "audit");
  if (isDir(direct)) walk(direct, out);
  if (isDir(join(base, "factories"))) {
    for (const id of readdirSync(join(base, "factories")).sort()) {
      const audit = join(base, "factories", id, "audit");
      if (isDir(audit)) walk(audit, out);
    }
  }
  if (out.length === 0 && base.endsWith("audit")) walk(base, out);
  return [...new Set(out)].sort();
}

/** Verify every audit file under `target`. Returns { ok, files, error? }. */
export function verifyAudit(target) {
  const files = findAuditFiles(target);
  if (files.length === 0) throw new AuditLogError(`no .ndjson or .json audit files under ${target}`, "empty");
  const results = files.map((f) => verifyAuditFile(f));
  const bad = results.find((r) => !r.ok);
  return { ok: !bad, files: results, error: bad ?? null };
}
