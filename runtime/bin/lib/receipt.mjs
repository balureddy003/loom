// Signed receipts: in-toto Statement v1, DSSE + Ed25519, trust keys, audit checkpoints and offline verification.
// RFC-6 / ord_000027, implemented by ord_000028. No dependency beyond Node and the repo's existing Ajv/YAML.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign as cryptoSign, verify as cryptoVerify } from "node:crypto";
import { chmodSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml } from "yaml";
import { canonicalBytes } from "./jcs.mjs";
import { digestValue, redactSecrets, verifyAuditText } from "./audit-log.mjs";
import { PKG_DIR, SPEC_DIR } from "./paths.mjs";

export const PAYLOAD_TYPE = "application/vnd.in-toto+json";
export const RECEIPT_PREDICATE = "https://loom.dev/attestation/receipt/v1";
export const CHECKPOINT_PREDICATE = "https://loom.dev/attestation/audit-checkpoint/v1";
export const TRUST_KIND = "x-ReceiptTrust";
const SHA256 = /^[a-f0-9]{64}$/;
const KEYID = /^sha256:[a-f0-9]{64}$/;
const B64 = /^[A-Za-z0-9+/_-]+={0,2}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const VERSION = JSON.parse(readFileSync(join(PKG_DIR, "package.json"), "utf8")).version;

export class ReceiptError extends Error {
  constructor(message, code = "receipt", check = null) {
    super(message);
    this.name = "ReceiptError";
    this.code = code;
    this.check = check;
  }
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const iso = (value, label) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) throw new ReceiptError(`${label} must be a valid date`, "bad-input");
  return d.toISOString();
};
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const safeRead = (p) => {
  const st = lstatSync(p);
  if (!st.isFile() || st.isSymbolicLink()) throw new ReceiptError(`${p} is not a regular file`, "unsafe-path");
  return readFileSync(p);
};
const canonicalPath = (p) => {
  const absolute = resolve(p);
  try { return realpathSync(absolute); } catch {
    try { return join(realpathSync(dirname(absolute)), basename(absolute)); } catch { return absolute; }
  }
};
const isInside = (root, p) => {
  const r = relative(canonicalPath(root), canonicalPath(p));
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
};
const checkText = (value, label, max = 200) => {
  if (typeof value !== "string" || value.trim().length === 0) throw new ReceiptError(`${label} is required`, "bad-input");
  if (value.length > max || CONTROL.test(value)) throw new ReceiptError(`${label} is too long or contains control characters`, "bad-input");
  return value.trim();
};

let validators = null;
function compileSchemas() {
  if (validators) return validators;
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const statement = ajv.compile(JSON.parse(readFileSync(join(SPEC_DIR, "schemas", "receipt.schema.json"), "utf8")));
  const envelope = ajv.compile(JSON.parse(readFileSync(join(SPEC_DIR, "schemas", "receipt-envelope.schema.json"), "utf8")));
  validators = { statement, envelope };
  return validators;
}

function errorsOf(validate) {
  return (validate.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message}`).join("; ");
}
export function validateReceiptStatement(statement) {
  const v = compileSchemas().statement;
  if (!v(statement)) throw new ReceiptError(`Statement does not match the receipt schema: ${errorsOf(v)}`, "schema", "schema");
  return statement;
}
export function validateReceiptEnvelope(envelope) {
  const v = compileSchemas().envelope;
  if (!v(envelope)) throw new ReceiptError(`envelope does not match the DSSE schema: ${errorsOf(v)}`, "schema", "schema");
  return envelope;
}

/** Decode standard or URL-safe base64, rejecting characters the schema would reject. */
export function decodeBase64(text, label = "base64") {
  if (typeof text !== "string" || !B64.test(text)) throw new ReceiptError(`${label} is not valid base64`, "schema");
  const bytes = Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (!bytes.length) throw new ReceiptError(`${label} is empty`, "schema");
  return bytes;
}

/** DSSE PAE bytes. Exported so a test can compare the published construction. */
export function pae(payloadType, payload) {
  const type = Buffer.from(payloadType, "utf8");
  return Buffer.concat([Buffer.from(`DSSEv1 ${type.length} `, "utf8"), type, Buffer.from(` ${payload.length} `, "utf8"), payload]);
}

const publicDer = (keyObject) => keyObject.export({ format: "der", type: "spki" });
export const keyidFor = (keyObject) => `sha256:${sha256(publicDer(keyObject))}`;

/** Ed25519 keypair as PKCS#8 PEM plus the public trust entry fields. */
export function generateReceiptKey() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ format: "pem", type: "pkcs8" });
  return { privateKeyPem: String(pem), publicKey: publicDer(publicKey).toString("base64url"), keyid: keyidFor(publicKey) };
}

export function loadPrivateKey(path, { repoRoot } = {}) {
  if (typeof path !== "string" || !path) throw new ReceiptError("a private key path is required", "bad-input");
  const absolute = resolve(path);
  if (repoRoot && isInside(repoRoot, absolute)) throw new ReceiptError("the private key must live outside the repository", "unsafe-key");
  const st = lstatSync(absolute);
  if (!st.isFile() || st.isSymbolicLink()) throw new ReceiptError(`${absolute} is not a regular file`, "unsafe-key");
  if ((st.mode & 0o077) !== 0) throw new ReceiptError("the private key must not be readable by group or others (mode 0600)", "unsafe-key");
  let key;
  try { key = createPrivateKey(safeRead(absolute)); } catch (e) { throw new ReceiptError(`cannot read the private key: ${e.message}`, "unsafe-key"); }
  if (key.asymmetricKeyType !== "ed25519") throw new ReceiptError("the private key must be Ed25519", "unsafe-key");
  const publicKey = createPublicKey(key);
  return { key, publicKey, keyid: keyidFor(publicKey), path: absolute, pem: safeRead(absolute).toString("utf8") };
}

/** Write a new private key with mode 0600. Refuses to overwrite and refuses a path inside the repository. */
export function writePrivateKey({ out, repoRoot, now } = {}) {
  const outPath = resolve(out);
  if (repoRoot && isInside(repoRoot, outPath)) throw new ReceiptError("the private key must live outside the repository", "unsafe-key");
  mkdirSync(dirname(outPath), { recursive: true, mode: 0o700 });
  const generated = generateReceiptKey();
  try {
    writeFileSync(outPath, generated.privateKeyPem, { flag: "wx", mode: 0o600 });
    chmodSync(outPath, 0o600);
  } catch (e) {
    if (e && e.code === "EEXIST") throw new ReceiptError(`${outPath} already exists; refusing to overwrite a key`, "exists");
    throw e;
  }
  return { ...generated, path: outPath, createdAt: iso(now ?? new Date(), "createdAt") };
}
/**
 * Parse a public-key trust file. No private material is allowed. A file with zero keys is valid and verifies nothing.
 * Returns { doc, keys } where each key has a parsed keyObject.
 */
export function parseTrust(text, { factory = null } = {}) {
  let doc;
  try { doc = parseYaml(text); } catch (e) { throw new ReceiptError(`trust file is not valid YAML: ${e.message}`, "trust"); }
  if (!plain(doc) || doc.kind !== TRUST_KIND) throw new ReceiptError(`trust file kind must be ${TRUST_KIND}`, "trust");
  if (doc.specVersion !== "0.1.0") throw new ReceiptError("trust file specVersion must be 0.1.0", "trust");
  if (factory && doc.factory !== factory) throw new ReceiptError(`trust file is for factory ${JSON.stringify(doc.factory)}, not ${factory}`, "trust");
  if (typeof doc.factory !== "string" || !doc.factory) throw new ReceiptError("trust file factory is required", "trust");
  if (!Array.isArray(doc.keys)) throw new ReceiptError("trust file keys must be an array", "trust");
  const seen = new Set();
  const keys = doc.keys.map((entry, i) => {
    if (!plain(entry)) throw new ReceiptError(`trust key ${i} must be an object`, "trust");
    const allowed = new Set(["keyid", "algorithm", "publicKey", "owner", "validFrom", "validUntil", "revokedAt"]);
    for (const k of Object.keys(entry)) if (!allowed.has(k)) throw new ReceiptError(`trust key ${i} has unsupported field ${JSON.stringify(k)}`, "trust");
    if (entry.algorithm !== "ed25519") throw new ReceiptError(`trust key ${i} algorithm must be ed25519`, "trust");
    if (typeof entry.keyid !== "string" || !KEYID.test(entry.keyid)) throw new ReceiptError(`trust key ${i} keyid must be sha256:<64 hex>`, "trust");
    if (typeof entry.publicKey !== "string" || !B64.test(entry.publicKey)) throw new ReceiptError(`trust key ${i} publicKey must be base64url`, "trust");
    let keyObject;
    try { keyObject = createPublicKey({ key: Buffer.from(entry.publicKey, "base64url"), format: "der", type: "spki" }); } catch (e) { throw new ReceiptError(`trust key ${i} publicKey is not SPKI DER: ${e.message}`, "trust"); }
    if (keyObject.asymmetricKeyType !== "ed25519") throw new ReceiptError(`trust key ${i} publicKey is not Ed25519`, "trust");
    if (keyidFor(keyObject) !== entry.keyid) throw new ReceiptError(`trust key ${i} keyid does not match its public key`, "trust");
    if (seen.has(entry.keyid)) throw new ReceiptError(`duplicate trust key ${entry.keyid}`, "trust");
    seen.add(entry.keyid);
    const owner = checkText(entry.owner, `trust key ${i} owner`, 200);
    let validFrom; let validUntil;
    try { validFrom = iso(entry.validFrom, `trust key ${i} validFrom`); validUntil = iso(entry.validUntil, `trust key ${i} validUntil`); } catch (e) { throw new ReceiptError(e.message, "trust"); }
    if (new Date(validUntil) < new Date(validFrom)) throw new ReceiptError(`trust key ${i} validUntil is before validFrom`, "trust");
    let revokedAt = null;
    if (entry.revokedAt !== undefined && entry.revokedAt !== null) revokedAt = iso(entry.revokedAt, `trust key ${i} revokedAt`);
    return { keyid: entry.keyid, owner, validFrom, validUntil, revokedAt, keyObject, publicKey: entry.publicKey };
  });
  return { doc, keys };
}

export function loadTrust({ path, factory = null }) {
  const text = safeRead(path).toString("utf8");
  return parseTrust(text, { factory });
}

/** Keys valid for an issued-at instant. A later revocation does not invalidate an earlier receipt. */
export function usableKeys(trust, issuedAt) {
  const at = new Date(iso(issuedAt, "issuedAt")).getTime();
  return trust.keys.filter((k) => {
    const from = new Date(k.validFrom).getTime();
    const until = new Date(k.validUntil).getTime();
    const revoked = k.revokedAt ? new Date(k.revokedAt).getTime() : null;
    return from <= at && at <= until && (revoked === null || revoked > at);
  });
}

export function signStatement(statement, privateKeyPem) {
  validateReceiptStatement(statement);
  let key;
  try { key = createPrivateKey(privateKeyPem); } catch (e) { throw new ReceiptError(`cannot read the private key: ${e.message}`, "unsafe-key"); }
  if (key.asymmetricKeyType !== "ed25519") throw new ReceiptError("the private key must be Ed25519", "unsafe-key");
  const payload = canonicalBytes(statement);
  const signature = cryptoSign(null, pae(PAYLOAD_TYPE, payload), key);
  return {
    payloadType: PAYLOAD_TYPE,
    payload: payload.toString("base64url"),
    signatures: [{ keyid: keyidFor(createPublicKey(key)), sig: signature.toString("base64") }],
  };
}

/** Verify an envelope with any key in the trust file; parse only after at least one signature verifies. */
export function verifyEnvelope(envelope, trust) {
  validateReceiptEnvelope(envelope);
  const payload = decodeBase64(envelope.payload, "payload");
  const verified = [];
  for (const sig of envelope.signatures) {
    let sigBytes;
    try { sigBytes = decodeBase64(sig.sig, "signature"); } catch { continue; }
    for (const key of trust.keys) {
      let ok = false;
      try { ok = cryptoVerify(null, pae(envelope.payloadType, payload), key.keyObject, sigBytes); } catch { ok = false; }
      if (ok) verified.push({ ...key, matchedKeyid: sig.keyid });
    }
  }
  if (!verified.length) throw new ReceiptError("no signature matches a trusted key", "signature", "signature");
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(payload); } catch { throw new ReceiptError("payload is not valid UTF-8", "payload"); }
  let statement;
  try { statement = JSON.parse(text); } catch (e) { throw new ReceiptError(`payload is not valid JSON: ${e.message}`, "payload"); }
  validateReceiptStatement(statement);
  if (canonicalBytes(statement).compare(payload) !== 0) throw new ReceiptError("payload is not canonical JCS", "canonical", "canonical");
  const issuedAt = statement.predicate.receipt.issuedAt;
  const usable = usableKeys(trust, issuedAt);
  const signer = verified.find((k) => usable.some((u) => u.keyid === k.keyid));
  if (!signer) throw new ReceiptError(`no trusted key is valid at issuedAt ${issuedAt}`, "trust", "trust");
  return { statement, payload, signer, verified };
}

// ---------------------------------------------------------------- git artifact

function git(args, cwd, { bytes = false } = {}) {
  const r = spawnSync("git", args, { cwd, encoding: bytes ? null : "utf8", maxBuffer: 128 * 1024 * 1024 });
  if (r.error) throw new ReceiptError(`git ${args.join(" ")} failed: ${r.error.message}`, "git");
  if (r.status !== 0) {
    const detail = String(r.stderr ?? "").trim().split("\n")[0] || `exit ${r.status}`;
    throw new ReceiptError(`git ${args.join(" ")} failed: ${detail}`, "git");
  }
  return r.stdout;
}

export function isGitRepo(path) {
  try { return git(["rev-parse", "--show-toplevel"], path).trim() !== ""; } catch { return false; }
}

export function repoRoot(path) {
  const top = git(["rev-parse", "--show-toplevel"], path).trim();
  if (!top) throw new ReceiptError("cannot find the git worktree root", "git");
  return canonicalPath(top);
}

export function gitDirty(repo) {
  const out = git(["status", "--porcelain", "-z"], repo);
  const records = out.split("\0").filter(Boolean);
  const paths = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const status = rec.slice(0, 2);
    let path = rec.slice(3);
    if (status.includes("R") || status.includes("C")) {
      path = records[++i] ?? path;
    }
    paths.push(path);
  }
  return paths;
}

export function dirtyOutside(repo, allowedPrefixes = []) {
  return gitDirty(repo).filter((p) => !allowedPrefixes.some((prefix) => p === prefix || p.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)));
}

export function repositoryFor(repo) {
  let raw = "";
  try { raw = git(["remote", "get-url", "origin"], repo).trim(); } catch { raw = ""; }
  if (!raw) return `file://${resolve(repo)}`;
  let out = raw.replace(/\/\/[^/@]+@/, "//");
  const scp = /^git@([^:]+):(.+)$/.exec(out);
  if (scp) out = `https://${scp[1]}/${scp[2]}`;
  out = out.replace(/^ssh:\/\/git@/, "https://").replace(/^git:\/\//, "https://");
  return out.replace(/\.git$/, "").replace(/\/$/, "");
}

export function resolveTree(repo, ref) {
  const tree = git(["rev-parse", "--verify", `${ref}^{tree}`], repo).trim();
  if (!/^[a-f0-9]{40,64}$/.test(tree)) throw new ReceiptError(`not a git tree: ${ref}`, "git");
  return tree;
}

/** SHA-256 of the JCS tree manifest. Submodule contents are not included; only the gitlink object id is. */
export function digestTree(repo, ref) {
  const tree = resolveTree(repo, ref);
  const raw = git(["ls-tree", "-r", "-z", "--full-tree", tree], repo, { bytes: true });
  const entries = [];
  for (const record of raw.toString("latin1").split("\0")) {
    if (!record) continue;
    const tab = record.indexOf("\t");
    if (tab < 0) throw new ReceiptError("unexpected git ls-tree record", "git");
    const head = record.slice(0, tab);
    const pathRaw = Buffer.from(record.slice(tab + 1), "latin1");
    const m = /^(\d{6}) (blob|tree|commit) ([a-f0-9]{40,64})$/.exec(head);
    if (!m) throw new ReceiptError(`unexpected git ls-tree header ${head}`, "git");
    let path;
    try { path = new TextDecoder("utf-8", { fatal: true }).decode(pathRaw); } catch { throw new ReceiptError("git path is not valid UTF-8", "git"); }
    entries.push({ mode: m[1], type: m[2], object: m[3], path });
  }
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.path, "utf8"), Buffer.from(b.path, "utf8")));
  return { tree, entries, digest: sha256(canonicalBytes(entries)) };
}

export function digestDiff(repo, base, head) {
  const bytes = git(["-c", "core.attributesFile=/dev/null", "diff", "--binary", "--full-index", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/", `${base}..${head}`], repo, { bytes: true });
  return { digest: sha256(bytes), bytes: bytes.length };
}

export function auditState(text) {
  const result = verifyAuditText(text);
  if (!result.ok) throw new ReceiptError(`audit chain does not verify: ${result.reason}`, "audit", "audit");
  const lines = String(text).split("\n").filter((l) => l !== "");
  if (!lines.length) return { head: null, length: 0 };
  const last = JSON.parse(lines[lines.length - 1]);
  return { head: last.hash ?? digestValue(last), length: lines.length };
}
// ---------------------------------------------------------------- statement

/**
 * Build the receipt Statement from an accepted order, the latest run (or null) and the audit state.
 * `repo` is the git worktree root. Throws rather than signing a partial or invented artifact.
 */
export function buildReceiptStatement({
  repo, fdir, file, orderDoc, orderId, costUnits, ceiling, currency, run = null,
  acceptedBy, acceptedAt, issuedAt, audit = { head: null, length: 0 }, checkpoint = null, repository = null,
  model = null, tool = null, toolVersion = null, allowDirtyPrefixes = [], requireClean = true,
}) {
  const id = checkText(orderId, "order id", 30);
  if (!/^ord_[0-9a-z]{6,}$/.test(id)) throw new ReceiptError("order id must look like ord_000001", "bad-input");
  if (!isGitRepo(repo)) throw new ReceiptError(`${repo} is not a git worktree; a signed receipt needs a commit`, "git");
  repo = canonicalPath(repo);
  fdir = canonicalPath(fdir);
  const worktree = repoRoot(repo);
  if (!isInside(worktree, fdir)) throw new ReceiptError("factory folder is outside the repository", "bad-input");
  if (requireClean) {
    const allowed = [relative(worktree, join(fdir, "orders")), relative(worktree, join(fdir, "audit")), ...allowDirtyPrefixes];
    const dirty = dirtyOutside(worktree, allowed);
    if (dirty.length) throw new ReceiptError(`working tree has uncommitted code (${dirty.slice(0, 5).join(", ")}); commit before signing`, "dirty");
  }
  const commit = git(["rev-parse", "HEAD"], worktree).trim();
  if (!/^[a-f0-9]{40,64}$/.test(commit)) throw new ReceiptError("cannot resolve HEAD to a commit", "git");
  const orderPath = join(fdir, "orders", file);
  if (!isInside(worktree, orderPath)) throw new ReceiptError("order file is outside the repository", "bad-input");
  const orderBytes = safeRead(orderPath);
  const orderRel = relative(worktree, canonicalPath(orderPath)).split("\\").join("/");
  if (!orderRel || orderRel.startsWith("..")) throw new ReceiptError("order path is outside the repository", "bad-input");
  const acceptance = orderDoc?.acceptanceTest;
  if (!plain(acceptance) || !Array.isArray(acceptance.gates) || !acceptance.gates.length) throw new ReceiptError("order has no acceptanceTest.gates", "bad-input");
  const artifact = digestTree(worktree, commit);
  const repositoryUrl = checkText(repository ?? repositoryFor(worktree), "repository", 2048);
  const policyPath = join(fdir, "policy", "harness.yaml");
  const policyRel = relative(worktree, canonicalPath(policyPath)).split("\\").join("/");
  const policyFiles = [{ path: policyRel, sha256: sha256(safeRead(policyPath)) }].sort((a, b) => a.path.localeCompare(b.path));
  const gates = normalizeGates(run?.gates, acceptance.gates);
  const runId = checkText(run?.runId ?? `${id}-acceptance`, "run id", 200);
  const startedAt = iso(run?.startedAt ?? acceptedAt, "run.startedAt");
  const finishedAt = iso(run?.finishedAt ?? acceptedAt, "run.finishedAt");
  const receiptId = `rcpt_${sha256(Buffer.from(`${id}\n${runId}\n${iso(issuedAt, "issuedAt")}`, "utf8")).slice(0, 32)}`;
  const cost = {
    estimated: true,
    units: typeof costUnits === "number" && Number.isFinite(costUnits) ? Math.max(0, costUnits) : 0,
    ceiling: typeof ceiling === "number" && Number.isFinite(ceiling) ? Math.max(0, ceiling) : null,
    currency: typeof currency === "string" && /^[A-Z]{3}$/.test(currency) ? currency : "XXX",
  };
  const statement = {
    _type: "https://in-toto.io/Statement/v1",
    subject: [{ name: `${repositoryUrl}@${commit}`, digest: { sha256: artifact.digest } }],
    predicateType: RECEIPT_PREDICATE,
    predicate: {
      receipt: { id: receiptId, issuedAt: iso(issuedAt, "issuedAt") },
      artifact: { kind: "commit", repository: repositoryUrl, commit, digestProcedure: "loom-git-tree-manifest-v1" },
      order: { id, path: orderRel, digest: sha256(orderBytes) },
      acceptanceTest: {
        digest: sha256(canonicalBytes(acceptance)),
        gateCount: acceptance.gates.length,
        digestProcedure: "loom-acceptance-gates-v1",
      },
      gates,
      cost,
      tooling: {
        model: checkText(model ?? process.env.LOOM_MODEL ?? "not-recorded", "tooling.model", 200),
        tool: checkText(tool ?? process.env.LOOM_TOOL ?? "loom", "tooling.tool", 100),
        toolVersion: checkText(toolVersion ?? process.env.LOOM_TOOL_VERSION ?? VERSION, "tooling.toolVersion", 100),
        harness: "loom-runtime",
        harnessVersion: VERSION,
      },
      policy: { engine: "cedar", digest: sha256(canonicalBytes(policyFiles)), digestProcedure: "loom-policy-set-v1", files: policyFiles },
      run: { id: runId, startedAt, finishedAt, ...(Number.isInteger(run?.iteration) ? { iteration: run.iteration } : {}), ...(Number.isInteger(run?.attempt) ? { attempt: run.attempt } : {}) },
      audit: { head: audit.head, length: audit.length, checkpoint },
      acceptedBy: checkText(acceptedBy, "acceptedBy", 200),
      acceptedAt: iso(acceptedAt, "acceptedAt"),
    },
  };
  validateReceiptStatement(statement);
  return { statement, artifact, orderRel, policyFiles, commit, repository: repositoryUrl };
}

function normalizeGates(runGates, acceptanceGates) {
  const source = Array.isArray(runGates) && runGates.length
    ? runGates.map((g) => ({ gate: g?.gate ?? g?.id, status: g?.status, evidence: g?.evidence }))
    : acceptanceGates.map((gate) => ({ gate: String(gate), status: "not-run", evidence: undefined }));
  return source.map((g, i) => {
    const gate = checkText(String(g.gate ?? `gate-${i + 1}`), "gate id", 100);
    const raw = String(g.status ?? "not-run").toLowerCase();
    const status = ["pass", "fail", "skipped", "not-run"].includes(raw) ? raw : raw === "manual" ? "skipped" : "not-run";
    let outputDigest = null;
    if (g.evidence !== undefined && g.evidence !== null && String(g.evidence) !== "") {
      const redacted = redactSecrets({ gate, status: raw, evidence: String(g.evidence) });
      outputDigest = sha256(canonicalBytes(redacted));
    }
    return { id: gate, status, outputDigest };
  });
}

// ---------------------------------------------------------------- checkpoint and files

function ensureDir(path) {
  let st = null;
  try { st = lstatSync(path); } catch { st = null; }
  if (st) {
    if (!st.isDirectory() || st.isSymbolicLink()) throw new ReceiptError(`${path} is not a plain directory`, "unsafe-path");
    return;
  }
  mkdirSync(path, { recursive: true, mode: 0o755 });
  st = lstatSync(path);
  if (!st.isDirectory() || st.isSymbolicLink()) throw new ReceiptError(`${path} is not a plain directory`, "unsafe-path");
}

function writeNew(dir, base, text) {
  ensureDir(dir);
  for (let n = 1; n < 1000; n++) {
    const name = n === 1 ? base : `${base.replace(/(\.[^.]+)$/, `-${n}$1`)}`;
    const path = join(dir, name);
    try {
      writeFileSync(path, text, { flag: "wx", mode: 0o644 });
      return path;
    } catch (e) {
      if (e && e.code === "EEXIST") continue;
      throw e;
    }
  }
  throw new ReceiptError(`could not find a free file name for ${base}`, "exists");
}

function signAny(statement, privateKeyPem) {
  const payload = canonicalBytes(statement);
  let key;
  try { key = createPrivateKey(privateKeyPem); } catch (e) { throw new ReceiptError(`cannot read the private key: ${e.message}`, "unsafe-key"); }
  if (key.asymmetricKeyType !== "ed25519") throw new ReceiptError("the private key must be Ed25519", "unsafe-key");
  return {
    payloadType: PAYLOAD_TYPE,
    payload: payload.toString("base64url"),
    signatures: [{ keyid: keyidFor(createPublicKey(key)), sig: cryptoSign(null, pae(PAYLOAD_TYPE, payload), key).toString("base64") }],
  };
}

/** Sign and write a checkpoint for an audit file head. Returns { path, digest, checkpoint } or null for an empty log. */
export function createCheckpoint({ fdir, head, length, at, keyPem }) {
  if (!head) return null;
  if (!SHA256.test(head)) throw new ReceiptError("audit head is not a SHA-256", "bad-input");
  const statement = {
    _type: "https://in-toto.io/Statement/v1",
    subject: [{ name: "audit/writes.ndjson", digest: { sha256: head } }],
    predicateType: CHECKPOINT_PREDICATE,
    predicate: { file: "audit/writes.ndjson", head, length: Number(length), at: iso(at, "checkpoint.at") },
  };
  const envelope = signAny(statement, keyPem);
  const text = JSON.stringify(envelope, null, 2) + "\n";
  const path = writeNew(join(fdir, "audit", "checkpoints"), `${head}.checkpoint.json`, text);
  const digest = sha256(Buffer.from(text, "utf8"));
  return { path, digest, checkpoint: { path: relative(fdir, path).split("\\").join("/"), digest, at: statement.predicate.at } };
}

/** Validate the receipt output folders before acceptance; a symlink or file in the way is refused. */
export function ensureReceiptDirs(fdir, { checkpoints = false } = {}) {
  ensureDir(join(fdir, "audit", "receipts"));
  if (checkpoints) ensureDir(join(fdir, "audit", "checkpoints"));
}

/** Emit a statement (no key) or a signed envelope (key) into audit/receipts/. Returns paths and warnings. */
export function emitReceipt({ fdir, statement, keyPem = null, label }) {
  const dir = join(fdir, "audit", "receipts");
  const base = safeLabel(label);
  if (keyPem) {
    const envelope = signStatement(statement, keyPem);
    const path = writeNew(dir, `${base}.receipt.json`, JSON.stringify(envelope, null, 2) + "\n");
    return { signed: true, path, envelope, warnings: [] };
  }
  const path = writeNew(dir, `${base}.statement.json`, JSON.stringify(statement, null, 2) + "\n");
  return { signed: false, path, statement, warnings: ["signed receipt: no key configured; wrote an unsigned Statement, not a signature"] };
}

export const safeLabel = (value) => String(value).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "receipt";
// ---------------------------------------------------------------- verification

function readJson(path, label) {
  let text;
  try { text = safeRead(path).toString("utf8"); } catch (e) { throw new ReceiptError(`cannot read ${label}: ${e.message}`, "io"); }
  try { return JSON.parse(text); } catch (e) { throw new ReceiptError(`${label} is not valid JSON: ${e.message}`, "parse"); }
}

export function verifyCheckpointFile({ path, trust, expected = null }) {
  const envelope = readJson(path, "checkpoint");
  validateReceiptEnvelope(envelope);
  const payload = decodeBase64(envelope.payload, "checkpoint payload");
  const verified = [];
  for (const sig of envelope.signatures) {
    let sigBytes;
    try { sigBytes = decodeBase64(sig.sig, "checkpoint signature"); } catch { continue; }
    for (const key of trust.keys) {
      let ok = false;
      try { ok = cryptoVerify(null, pae(envelope.payloadType, payload), key.keyObject, sigBytes); } catch { ok = false; }
      if (ok) verified.push(key);
    }
  }
  if (!verified.length) throw new ReceiptError("checkpoint signature does not match a trusted key", "signature", "checkpoint.signature");
  let statement;
  try { statement = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload)); } catch (e) { throw new ReceiptError(`checkpoint payload is invalid: ${e.message}`, "payload"); }
  if (canonicalBytes(statement).compare(payload) !== 0) throw new ReceiptError("checkpoint payload is not canonical JCS", "canonical", "checkpoint.canonical");
  const p = statement?.predicate;
  if (!plain(p) || statement.predicateType !== CHECKPOINT_PREDICATE || !Array.isArray(statement.subject) || statement.subject.length !== 1) throw new ReceiptError("checkpoint statement has the wrong shape", "checkpoint", "checkpoint.shape");
  if (!SHA256.test(p.head ?? "") || !Number.isInteger(p.length) || p.length < 1 || typeof p.file !== "string" || !p.file || p.file.includes("..")) throw new ReceiptError("checkpoint predicate is invalid", "checkpoint", "checkpoint.shape");
  if (expected) {
    if (expected.head && p.head !== expected.head) throw new ReceiptError("checkpoint head does not match the receipt", "checkpoint", "checkpoint.head");
    if (Number.isInteger(expected.length) && p.length !== expected.length) throw new ReceiptError("checkpoint length does not match the receipt", "checkpoint", "checkpoint.length");
  }
  const at = iso(p.at, "checkpoint.at");
  const usable = usableKeys(trust, at);
  if (!verified.some((k) => usable.some((u) => u.keyid === k.keyid))) throw new ReceiptError(`no trusted key is valid at checkpoint time ${at}`, "trust", "checkpoint.trust");
  return { statement, path, at };
}

/** Full offline verification. Throws a ReceiptError carrying `checks` up to the failing check. */
export function verifyReceipt({ receiptPath, trustPath, repo, auditPath = null, checkpointPath = null }) {
  const checks = [];
  const done = (name, detail = "") => { checks.push({ name, ok: true, detail }); };
  const fail = (name, message, code = "verify") => {
    const err = new ReceiptError(`${name}: ${message}`, code, name);
    err.checks = checks;
    throw err;
  };
  let trust;
  try { trust = loadTrust({ path: trustPath }); } catch (e) { fail("trust", e.message, "trust"); }
  if (!trust.keys.length) fail("signature", "the trust file has no keys", "signature");
  let envelope;
  try { envelope = readJson(receiptPath, "receipt"); } catch (e) { fail("envelope", e.message, "parse"); }
  if (!plain(envelope) || !Array.isArray(envelope.signatures)) fail("signature", "not a DSSE envelope (unsigned receipts are legacy-unsigned)", "signature");
  let verified;
  try { verified = verifyEnvelope(envelope, trust); } catch (e) { fail("signature", e.message, e.code); }
  done("signature", `key ${verified.signer.keyid}`);
  const statement = verified.statement;
  done("schema", "Statement v1 and predicate v1");
  const p = statement.predicate;
  const artifact = p.artifact;
  let artifactDigest;
  try {
    if (artifact.kind === "commit" || artifact.kind === "tree") {
      artifactDigest = digestTree(repo, artifact.commit).digest;
    } else if (artifact.kind === "diff") {
      artifactDigest = digestDiff(repo, artifact.base, artifact.head).digest;
    } else {
      fail("artifact", `unsupported kind ${artifact.kind}`, "artifact");
    }
  } catch (e) { fail("artifact", e.message, "artifact"); }
  if (statement.subject[0].digest.sha256 !== artifactDigest) fail("artifact", "subject digest does not match the checked-out files", "artifact");
  done("artifact", `sha256:${artifactDigest}`);
  const orderPath = join(repo, p.order.path);
  if (!isInside(repo, orderPath)) fail("order", "order path escapes the repository", "order");
  let orderBytes;
  try { orderBytes = safeRead(orderPath); } catch (e) { fail("order", e.message, "order"); }
  if (sha256(orderBytes) !== p.order.digest) fail("order", "order file digest does not match", "order");
  let orderDoc;
  try { orderDoc = parseYaml(orderBytes.toString("utf8")); } catch (e) { fail("acceptanceTest", `order YAML is invalid: ${e.message}`, "acceptance"); }
  if (!plain(orderDoc?.acceptanceTest) || !Array.isArray(orderDoc.acceptanceTest.gates)) fail("acceptanceTest", "order has no acceptanceTest.gates", "acceptance");
  if (sha256(canonicalBytes(orderDoc.acceptanceTest)) !== p.acceptanceTest.digest) fail("acceptanceTest", "acceptanceTest digest does not match", "acceptance");
  if (orderDoc.acceptanceTest.gates.length !== p.acceptanceTest.gateCount) fail("acceptanceTest", "gateCount does not match", "acceptance");
  done("order", p.order.path);
  done("acceptanceTest", `${p.acceptanceTest.gateCount} gate(s)`);
  for (const file of p.policy.files) {
    const policyPath = join(repo, file.path);
    if (!isInside(repo, policyPath)) fail("policy", "policy path escapes the repository", "policy");
    let bytes;
    try { bytes = safeRead(policyPath); } catch (e) { fail("policy", e.message, "policy"); }
    if (sha256(bytes) !== file.sha256) fail("policy", `${file.path} digest does not match`, "policy");
  }
  const policyDigest = sha256(canonicalBytes(p.policy.files));
  if (policyDigest !== p.policy.digest) fail("policy", "policy set digest does not match", "policy");
  done("policy", `${p.policy.files.length} file(s), engine ${p.policy.engine}`);
  done("gates", `${p.gates.length} result(s), bound by the signature`);
  done("cost", `${p.cost.units} unit(s) estimated, bound by the signature`);
  const warnings = [];
  if (auditPath) {
    let state;
    try { state = auditState(safeRead(auditPath).toString("utf8")); } catch (e) { fail("audit", e.message, "audit"); }
    if (p.audit.length !== state.length) fail("audit", `length is ${p.audit.length}, file has ${state.length}`, "audit");
    if ((p.audit.head ?? null) !== (state.head ?? null)) fail("audit", "head does not match", "audit");
    done("audit", `head ${state.head ?? "(empty)"}, length ${state.length}`);
  } else {
    warnings.push("audit: no --audit file supplied; the receipt head/length was not checked against a local log");
  }
  if (checkpointPath) {
    let cp;
    try { cp = verifyCheckpointFile({ path: checkpointPath, trust, expected: p.audit }); } catch (e) { fail("checkpoint", e.message, "checkpoint"); }
    if (p.audit.checkpoint) {
      let bytes;
      try { bytes = safeRead(checkpointPath); } catch (e) { fail("checkpoint", e.message, "checkpoint"); }
      if (sha256(bytes) !== p.audit.checkpoint.digest) fail("checkpoint", "file digest does not match the receipt", "checkpoint");
    }
    done("checkpoint", `head ${cp.statement.predicate.head}`);
  } else if (p.audit.checkpoint) {
    warnings.push("checkpoint: the receipt names one but --checkpoint was not supplied (one-release warning path)");
  }
  done("result", "VERIFIED");
  return { ok: true, checks, warnings, statement, signer: verified.signer, payload: verified.payload, envelope };
}

// ---------------------------------------------------------------- legacy/list/show

export function parseLegacyReceipts(text, file = "receipts.ndjson") {
  const out = [];
  const lines = String(text).split("\n");
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const rec = JSON.parse(line);
      out.push({ kind: "legacy", label: "legacy-unsigned", file, line: i + 1, orderId: rec.orderId ?? null, title: rec.title ?? null, acceptedAt: rec.at ?? null, acceptedBy: rec.acceptedBy ?? null, record: rec });
    } catch (e) {
      out.push({ kind: "legacy", label: "unreadable", file, line: i + 1, error: e.message });
    }
  });
  return out;
}

export function listReceipts(target) {
  const st = statSync(target);
  if (st.isDirectory()) {
    const out = [];
    for (const name of readdirSync(target).sort()) {
      const p = join(target, name);
      if (!statSync(p).isFile()) continue;
      if (name.endsWith(".ndjson")) out.push(...parseLegacyReceipts(readFileSync(p, "utf8"), p));
      else if (name.endsWith(".receipt.json") || name.endsWith(".statement.json")) out.push(describeReceiptFile(p));
    }
    return out;
  }
  if (target.endsWith(".ndjson")) return parseLegacyReceipts(readFileSync(target, "utf8"), target);
  return [describeReceiptFile(target)];
}

export function describeReceiptFile(path) {
  try {
    const doc = JSON.parse(safeRead(path).toString("utf8"));
    if (doc && doc.payloadType && Array.isArray(doc.signatures)) {
      const statement = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decodeBase64(doc.payload, "payload")));
      return { kind: "signed", label: "signed-unverified", file: path, orderId: statement?.predicate?.order?.id ?? null, receiptId: statement?.predicate?.receipt?.id ?? null, acceptedAt: statement?.predicate?.acceptedAt ?? null, acceptedBy: statement?.predicate?.acceptedBy ?? null };
    }
    if (doc && doc._type === "https://in-toto.io/Statement/v1") {
      return { kind: "statement", label: "statement-unsigned", file: path, orderId: doc?.predicate?.order?.id ?? null, receiptId: doc?.predicate?.receipt?.id ?? null, acceptedAt: doc?.predicate?.acceptedAt ?? null, acceptedBy: doc?.predicate?.acceptedBy ?? null };
    }
    return { kind: "unknown", label: "unreadable", file: path };
  } catch (e) {
    return { kind: "unknown", label: "unreadable", file: path, error: e.message };
  }
}

/** Display a receipt without claiming it is verified. */
export function showReceipt(path) {
  const doc = JSON.parse(safeRead(path).toString("utf8"));
  if (doc && doc.payloadType && Array.isArray(doc.signatures)) {
    const payload = decodeBase64(doc.payload, "payload");
    const statement = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload));
    return { signed: true, label: "signed-unverified", statement, envelope: doc };
  }
  if (doc && doc._type === "https://in-toto.io/Statement/v1") return { signed: false, label: "statement-unsigned", statement: doc, envelope: null };
  throw new ReceiptError("file is not a receipt Statement or DSSE envelope", "parse");
}
