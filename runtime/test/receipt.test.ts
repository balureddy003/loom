// Signed receipts, trust, DSSE, JCS, checkpoints and offline verification (ord_000028).
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { appendAuditRecord } from "../bin/lib/audit-log.mjs";
import { canonicalJson } from "../bin/lib/jcs.mjs";
import { auditState, buildReceiptStatement, createCheckpoint, generateReceiptKey, listReceipts, loadPrivateKey, parseTrust, pae, signStatement, usableKeys, verifyEnvelope, verifyReceipt, writePrivateKey } from "../bin/lib/receipt.mjs";

const repo = join(__dirname, "..", "..");
const bin = join(repo, "runtime/bin/loom.mjs");
const scratch = mkdtempSync(join(tmpdir(), "loom-receipt-"));
const gitEnv = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@e.x", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@e.x" };
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const fresh = () => mkdtempSync(join(scratch, `case-${n++}-`));
const git = (cwd: string, ...a: string[]) => {
  const r = spawnSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, ...gitEnv } });
  if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const loom = (cwd: string, ...a: string[]) => spawnSync(process.execPath, [bin, ...a], { cwd, encoding: "utf8", env: { ...process.env, ...gitEnv } });
const trustText = (key: { keyid: string; publicKey: string }, opts: { from?: string; until?: string; revokedAt?: string } = {}) =>
  `kind: x-ReceiptTrust\nspecVersion: 0.1.0\nfactory: f\nkeys:\n  - keyid: ${key.keyid}\n    algorithm: ed25519\n    publicKey: ${key.publicKey}\n    owner: test\n    validFrom: ${opts.from ?? "2026-01-01T00:00:00Z"}\n    validUntil: ${opts.until ?? "2027-01-01T00:00:00Z"}\n${opts.revokedAt ? `    revokedAt: ${opts.revokedAt}\n` : ""}`;

function fixture() {
  const dir = fresh();
  const fdir = join(dir, ".loom/factories/f");
  mkdirSync(join(fdir, "orders"), { recursive: true });
  mkdirSync(join(fdir, "policy"), { recursive: true });
  mkdirSync(join(fdir, "audit"), { recursive: true });
  const file = "000001-test.yaml";
  const order = "kind: OutcomeOrder\nspecVersion: 0.1.0\nid: ord_000001\nfactory: f\ncatalogItem: test\nmode: make-to-order\noutcome: test\nacceptanceTest:\n  gates:\n    - tests pass\n  buyerSignoff: true\nprice: { amount: 5, currency: USD }\ncostCeiling: { amount: 3, currency: USD }\nsla: { maxCycleHours: 1 }\nwarranty: { days: 1, remedy: rework }\nbillOfContext: []\nstatus: inspecting\n";
  writeFileSync(join(fdir, "orders", file), order);
  writeFileSync(join(fdir, "policy", "harness.yaml"), "kind: HarnessPolicy\nspecVersion: 0.1.0\nid: f\ndefaultEffect: deny\nrules: []\nsandbox: { type: process, network: none, fsRoots: [\".\"] }\nsecrets: []\nbudgets: { maxCostUsdPerRun: 1, maxWallMinutes: 1 }\ngates: []\nobservability: { traceLevel: tool-calls, redact: [] }\n");
  git(dir, "init", "-q");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "fixture");
  return { dir, fdir, file, orderDoc: parseYaml(order) };
}

function build(x: ReturnType<typeof fixture>, keyPem: string | null, audit = { head: null as string | null, length: 0 }, checkpoint: { path: string; digest: string; at: string } | null = null) {
  const issuedAt = "2026-11-30T12:00:00Z";
  const built = buildReceiptStatement({
    repo: x.dir, fdir: x.fdir, file: x.file, orderDoc: x.orderDoc, orderId: "ord_000001", costUnits: 1.5, ceiling: 3, currency: "USD",
    run: { runId: "run-1", startedAt: issuedAt, finishedAt: issuedAt, gates: [{ gate: "tests pass", status: "pass", evidence: "ok" }] },
    acceptedBy: "Tester", acceptedAt: issuedAt, issuedAt, audit, checkpoint, model: "m",
  });
  return { ...built, issuedAt, envelope: keyPem ? signStatement(built.statement, keyPem) : null };
}

describe("JCS and DSSE", () => {
  it("sorts keys, preserves arrays and refuses values RFC 8785 does not allow", () => {
    expect(canonicalJson({ b: 1, a: [2, true, null] })).toBe('{"a":[2,true,null],"b":1}');
    expect(() => canonicalJson({ x: Number.NaN })).toThrow(/finite/);
    expect(() => canonicalJson({ x: "\ud800" })).toThrow(/surrogate/);
    expect(() => canonicalJson({ x: undefined })).toThrow(/undefined/);
    expect(() => canonicalJson({ x: 1n })).toThrow(/bigint/);
    expect(canonicalJson({ n: 1e21 })).toBe('{"n":1e+21}');
  });
  it("constructs the DSSE PAE exactly", () => {
    expect(pae("application/vnd.in-toto+json", Buffer.from("{}")).toString("utf8")).toBe("DSSEv1 28 application/vnd.in-toto+json 2 {}");
  });
});

describe("keys and trust", () => {
  it("writes a 0600 PKCS#8 key, refuses overwrite and refuses a key inside the repo", () => {
    const out = join(fresh(), "key.pem");
    const made = writePrivateKey({ out, repoRoot: repo });
    expect(statSync(out).mode & 0o077).toBe(0);
    expect(made.keyid).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(loadPrivateKey(out, { repoRoot: repo }).keyid).toBe(made.keyid);
    expect(() => writePrivateKey({ out, repoRoot: repo })).toThrow(/already exists/);
    expect(() => writePrivateKey({ out: join(repo, "bad.pem"), repoRoot: repo })).toThrow(/outside/);
  });
  it("rejects a key outside its validity window and a key revoked before issue", () => {
    const key = generateReceiptKey();
    const issue = "2026-11-30T12:00:00Z";
    expect(usableKeys(parseTrust(trustText(key, { until: "2026-01-02T00:00:00Z" })), issue)).toHaveLength(0);
    expect(usableKeys(parseTrust(trustText(key, { revokedAt: "2026-11-01T00:00:00Z" })), issue)).toHaveLength(0);
    expect(usableKeys(parseTrust(trustText(key, { revokedAt: "2026-12-01T00:00:00Z" })), issue)).toHaveLength(1);
  });
  it("accepts an empty trust file and refuses private material", () => {
    expect(parseTrust("kind: x-ReceiptTrust\nspecVersion: 0.1.0\nfactory: f\nkeys: []\n").keys).toHaveLength(0);
    expect(() => parseTrust("kind: x-ReceiptTrust\nspecVersion: 0.1.0\nfactory: f\nkeys:\n  - { keyid: sha256:bad, algorithm: ed25519, publicKey: abc, owner: x, validFrom: 2026-01-01T00:00:00Z, validUntil: 2027-01-01T00:00:00Z, privateKey: no }\n")).toThrow(/unsupported field/);
  });
});

describe("signed receipt", () => {
  it("signs, verifies offline and catches artifact, gate, cost and order tampering", () => {
    const x = fixture();
    const key = generateReceiptKey();
    const trust = parseTrust(trustText(key));
    const trustPath = join(fresh(), "trust.yaml");
    writeFileSync(trustPath, trustText(key));
    const built = build(x, key.privateKeyPem);
    const envelopePath = join(x.fdir, "audit", "receipts", "r.receipt.json");
    mkdirSync(join(x.fdir, "audit", "receipts"), { recursive: true });
    writeFileSync(envelopePath, JSON.stringify(built.envelope));
    const verified = verifyReceipt({ receiptPath: envelopePath, trustPath, repo: x.dir });
    expect(verified.ok).toBe(true);
    expect(verified.warnings.join(" ")).toContain("no --audit");
    expect(verifyEnvelope(built.envelope!, trust).signer.keyid).toBe(key.keyid);

    const envelope = JSON.parse(readFileSync(envelopePath, "utf8"));
    const payload = JSON.parse(Buffer.from(envelope.payload, "base64url").toString("utf8"));
    payload.predicate.gates[0].status = "fail";
    const tampered = { ...envelope, payload: Buffer.from(JSON.stringify(payload)).toString("base64url") };
    writeFileSync(join(scratch, "gate.json"), JSON.stringify(tampered));
    expect(() => verifyReceipt({ receiptPath: join(scratch, "gate.json"), trustPath, repo: x.dir })).toThrow(/signature/);

    const cost = JSON.parse(JSON.stringify(payload));
    cost.predicate.cost.units = 0;
    const costBad = { ...envelope, payload: Buffer.from(JSON.stringify(cost)).toString("base64url") };
    writeFileSync(join(scratch, "cost.json"), JSON.stringify(costBad));
    expect(() => verifyReceipt({ receiptPath: join(scratch, "cost.json"), trustPath, repo: x.dir })).toThrow(/signature/);

    const artifactBad = JSON.parse(JSON.stringify(built.statement));
    artifactBad.subject[0].digest.sha256 = "0".repeat(64);
    const artifactEnvelope = signStatement(artifactBad, key.privateKeyPem);
    writeFileSync(join(scratch, "artifact.json"), JSON.stringify(artifactEnvelope));
    expect(() => verifyReceipt({ receiptPath: join(scratch, "artifact.json"), trustPath, repo: x.dir })).toThrow(/artifact/);

    const orderBad = JSON.parse(JSON.stringify(built.statement));
    orderBad.predicate.order.digest = "0".repeat(64);
    writeFileSync(join(scratch, "order.json"), JSON.stringify(signStatement(orderBad, key.privateKeyPem)));
    expect(() => verifyReceipt({ receiptPath: join(scratch, "order.json"), trustPath, repo: x.dir })).toThrow(/order/);
  });

  it("verifies a signed checkpoint and rejects a mismatched one", () => {
    const x = fixture();
    const key = generateReceiptKey();
    const trustPath = join(fresh(), "trust.yaml");
    writeFileSync(trustPath, trustText(key));
    appendAuditRecord(join(x.fdir, "audit", "writes.ndjson"), { action: "test", target: "x" });
    const state = auditState(readFileSync(join(x.fdir, "audit", "writes.ndjson"), "utf8"));
    const checkpoint = createCheckpoint({ fdir: x.fdir, head: state.head, length: state.length, at: "2026-11-30T12:00:00Z", keyPem: key.privateKeyPem })!;
    const built = build(x, key.privateKeyPem, state, checkpoint.checkpoint);
    const receiptPath = join(x.fdir, "audit", "receipts", "cp.receipt.json");
    mkdirSync(join(x.fdir, "audit", "receipts"), { recursive: true });
    writeFileSync(receiptPath, JSON.stringify(built.envelope));
    expect(verifyReceipt({ receiptPath, trustPath, repo: x.dir, auditPath: join(x.fdir, "audit", "writes.ndjson"), checkpointPath: checkpoint.path }).ok).toBe(true);
    expect(() => verifyReceipt({ receiptPath, trustPath, repo: x.dir, auditPath: join(x.fdir, "audit", "writes.ndjson"), checkpointPath: join(scratch, "missing.json") })).toThrow(/checkpoint/);
  });
});

describe("acceptance and legacy", () => {
  it("emits a signed envelope and checkpoint from loom state, and keeps the legacy line", () => {
    const dir = fresh();
    expect(loom(dir, "init", ".", "--id", "ff", "--test-command", "node -e process.exit(0)").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "T", "--outcome", "O", "--gate", "tests pass", "--ceiling", "5", "--price", "8").status).toBe(0);
    git(dir, "add", "."); git(dir, "commit", "-qm", "order");
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    expect(loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "1").status).toBe(0);
    git(dir, "add", "."); git(dir, "commit", "-qm", "run");
    const keyOut = join(fresh(), "key.pem");
    const keyRun = loom(dir, "receipt", "keygen", "--out", keyOut, "--repo", dir, "--json");
    expect(keyRun.status).toBe(0);
    expect(statSync(keyOut).mode & 0o077).toBe(0);
    expect(loom(dir, "receipt", "keygen", "--out", keyOut, "--repo", dir).status).toBe(1);
    const key = JSON.parse(keyRun.stdout);
    const trustDir = join(dir, ".loom/factories/ff/trust");
    mkdirSync(trustDir, { recursive: true });
    writeFileSync(join(trustDir, "receipt-keys.yaml"), trustText(key.trustEntry));
    git(dir, "add", "."); git(dir, "commit", "-qm", "trust");
    const accepted = loom(dir, "state", "ord_000001", "accepted", "--by", "Tester", "--receipt-key", keyOut);
    expect(accepted.status).toBe(0);
    expect(accepted.stdout).toContain("signed receipt:");
    const files = readdirSync(join(dir, ".loom/factories/ff/audit/receipts"));
    const receiptFile = files.find((f) => f.endsWith(".receipt.json"))!;
    const checkpointFile = readdirSync(join(dir, ".loom/factories/ff/audit/checkpoints")).find((f) => f.endsWith(".checkpoint.json"))!;
    const verify = loom(dir, "receipt", "verify", join(dir, ".loom/factories/ff/audit/receipts", receiptFile), "--trust", join(trustDir, "receipt-keys.yaml"), "--repo", dir, "--audit", join(dir, ".loom/factories/ff/audit/writes.ndjson"), "--checkpoint", join(dir, ".loom/factories/ff/audit/checkpoints", checkpointFile));
    expect(verify.status).toBe(0);
    expect(verify.stdout).toContain("result: VERIFIED");
    const receiptText = JSON.parse(readFileSync(join(dir, ".loom/factories/ff/audit/receipts", receiptFile), "utf8"));
    receiptText.signatures[0].sig = `${receiptText.signatures[0].sig.slice(0, -2)}AA`;
    const tamperedPath = join(fresh(), "tampered.receipt.json");
    writeFileSync(tamperedPath, JSON.stringify(receiptText));
    expect(loom(dir, "receipt", "verify", tamperedPath, "--trust", join(trustDir, "receipt-keys.yaml"), "--repo", dir).status).toBe(1);
    const legacy = JSON.parse(readFileSync(join(dir, ".loom/factories/ff/audit/receipts.ndjson"), "utf8").trim());
    expect(legacy.orderId).toBe("ord_000001");
    expect(legacy.latestRun.gates).toEqual([{ gate: "tests", status: "pass" }]);
    const listed = listReceipts(join(dir, ".loom/factories/ff/audit/receipts.ndjson"));
    expect(listed[0]?.label).toBe("legacy-unsigned");
  }, 30000);
});
