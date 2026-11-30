// `loom receipt ...`: keygen, sign, verify, list and show. Exit 0 verified/ok, 1 invalid, 2 usage.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { listReceipts, loadPrivateKey, ReceiptError, showReceipt, signStatement, validateReceiptStatement, verifyReceipt, writePrivateKey } from "./receipt.mjs";

const fail = (e, out, err, json) => {
  const checks = Array.isArray(e?.checks) ? e.checks : [];
  if (json) out.write(JSON.stringify({ ok: false, error: e?.message ?? String(e), check: e?.check ?? null, checks }, null, 2) + "\n");
  else {
    for (const c of checks) out.write(`OK   ${c.name}${c.detail ? `: ${c.detail}` : ""}\n`);
    err.write(`FAIL ${e?.check ?? "receipt"}: ${e?.message ?? e}\n`);
  }
  return e?.code === "bad-input" ? 2 : 1;
};

export function receiptKeygenCmd(o, out = process.stdout, err = process.stderr) {
  try {
    const repoRoot = resolve(o.repo ?? process.cwd());
    const now = new Date();
    const result = writePrivateKey({ out: o.out, repoRoot, now });
    const until = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const trustEntry = { keyid: result.keyid, algorithm: "ed25519", publicKey: result.publicKey, owner: o.owner ?? "maintainer", validFrom: result.createdAt, validUntil: until };
    if (o.json) {
      out.write(JSON.stringify({ path: result.path, keyid: result.keyid, publicKey: result.publicKey, createdAt: result.createdAt, trustEntry }, null, 2) + "\n");
      return 0;
    }
    out.write(`private key: ${result.path} (mode 0600, keep it outside the repository)\nkeyid: ${result.keyid}\npublic key (SPKI DER base64url): ${result.publicKey}\ntrust entry YAML:\n  - keyid: ${trustEntry.keyid}\n    algorithm: ed25519\n    publicKey: ${trustEntry.publicKey}\n    owner: ${trustEntry.owner}\n    validFrom: ${trustEntry.validFrom}\n    validUntil: ${trustEntry.validUntil}\n`);
    return 0;
  } catch (e) {
    err.write(`loom: ${e.message}\n`);
    return 1;
  }
}

function writeNewFile(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  try {
    writeFileSync(path, text, { flag: "wx", mode: 0o644 });
  } catch (e) {
    if (e && e.code === "EEXIST") throw new ReceiptError(`${path} already exists; refusing to overwrite`, "exists");
    throw e;
  }
}

export function receiptSignCmd(statementPath, o, out = process.stdout, err = process.stderr) {
  try {
    if (!o.key) throw new ReceiptError("--key is required", "bad-input");
    if (!o.out) throw new ReceiptError("--out is required", "bad-input");
    const statement = JSON.parse(readFileSync(resolve(statementPath), "utf8"));
    validateReceiptStatement(statement);
    const key = loadPrivateKey(o.key);
    const envelope = signStatement(statement, key.pem);
    const path = resolve(o.out);
    writeNewFile(path, JSON.stringify(envelope, null, 2) + "\n");
    if (o.json) out.write(JSON.stringify({ ok: true, path, keyid: key.keyid }, null, 2) + "\n");
    else out.write(`signed receipt: ${path} (key ${key.keyid})\n`);
    return 0;
  } catch (e) {
    err.write(`loom: ${e.message}\n`);
    return 1;
  }
}

export function receiptVerifyCmd(receiptPath, o, out = process.stdout, err = process.stderr) {
  if (!o.trust) {
    err.write("loom: --trust <file> is required; verification needs a public-key trust file\n");
    return 2;
  }
  try {
    const result = verifyReceipt({
      receiptPath: resolve(receiptPath),
      trustPath: resolve(o.trust),
      repo: resolve(o.repo ?? process.cwd()),
      auditPath: o.audit ? resolve(o.audit) : null,
      checkpointPath: o.checkpoint ? resolve(o.checkpoint) : null,
    });
    if (o.json) {
      out.write(JSON.stringify({ ok: true, checks: result.checks, warnings: result.warnings, statement: result.statement }, null, 2) + "\n");
      return 0;
    }
    for (const c of result.checks) out.write(`OK   ${c.name}${c.detail ? `: ${c.detail}` : ""}\n`);
    for (const w of result.warnings) err.write(`warning: ${w}\n`);
    out.write(`receipt verified: ${result.statement.predicate.receipt.id}\n`);
    return 0;
  } catch (e) {
    return fail(e, out, err, o.json);
  }
}

export function receiptListCmd(path, o, out = process.stdout, err = process.stderr) {
  try {
    const target = resolve(path ?? o.root ?? "./.loom");
    const rows = listReceipts(target);
    if (o.json) { out.write(JSON.stringify(rows, null, 2) + "\n"); return 0; }
    for (const r of rows) {
      if (r.error) out.write(`${r.label}\t${r.file}:${r.line ?? "?"}\t${r.error}\n`);
      else out.write(`${r.label}\t${r.orderId ?? "-"}\t${r.acceptedAt ?? "-"}\t${r.acceptedBy ?? "-"}\t${basename(r.file)}\n`);
    }
    return 0;
  } catch (e) {
    err.write(`loom: ${e.message}\n`);
    return 2;
  }
}

export function receiptShowCmd(path, o, out = process.stdout, err = process.stderr) {
  try {
    const shown = showReceipt(resolve(path));
    if (o.json) { out.write(JSON.stringify(shown, null, 2) + "\n"); return 0; }
    out.write(`${shown.label} ${shown.signed ? "(signature not checked; run receipt verify)" : "(no signature)"}\n`);
    out.write(JSON.stringify(shown.statement, null, 2) + "\n");
    return 0;
  } catch (e) {
    err.write(`loom: ${e.message}\n`);
    return 2;
  }
}
