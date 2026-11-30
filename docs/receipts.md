# Signed receipts

Loom can turn the acceptance record into a signed receipt that a third party verifies offline. The design was approved in [RFC-6](rfcs/RFC-6-signed-receipts.md) (order `ord_000027`); the runtime implementation is order `ord_000028`. This page is the operator guide, not a new specification.

A receipt is an [in-toto Statement v1](https://in-toto.io/Statement/v1) with one subject and a Loom predicate. It is wrapped in a [DSSE](https://github.com/secure-systems-lab/dsse) envelope signed with Ed25519. The digest of the artifact, the order file, the acceptance test, the policy files, the gate results, the cost record and the audit chain head are all bound by that signature.

This is **not** SLSA provenance. It makes no SLSA level, Sigstore/keyless, transparency-log, HSM, threshold-signature or identity claim. The signer identity is a public key in a trust file, not a proven human identity.

## Files

| Path | What it is |
|---|---|
| `factories/<factory>/audit/receipts.ndjson` | The legacy receipt line. It is unchanged and is labelled `legacy-unsigned`; it is not a signature. |
| `factories/<factory>/audit/receipts/<order>-<run>.receipt.json` | A signed DSSE envelope. |
| `factories/<factory>/audit/receipts/<order>-<run>.statement.json` | An unsigned Statement written when no key is configured. It is not a signature. |
| `factories/<factory>/audit/checkpoints/<head>.checkpoint.json` | A signed audit chain-head checkpoint. |
| `factories/<factory>/trust/receipt-keys.yaml` | Public keys only. An empty `keys: []` is valid but verifies nothing. |
| `~/.loom/keys/<name>.pem` (example) | The Ed25519 private key. It must stay outside the repository and mode `0600`. |

Old `receipts.ndjson` lines keep their existing fields. Nothing rewrites them. `loom receipt list` reports them as `legacy-unsigned`; `loom receipt verify` never returns verified for one.

## Acceptance

`loom state <order> accepted` always appends the legacy line. If `--receipt-key` (or `LOOM_RECEIPT_KEY`) is set, it also:

1. computes the audit chain head and length from `audit/writes.ndjson`;
2. signs a checkpoint over `{file, head, length, at}`;
3. builds the Statement from the order, the latest run and the checked-out repository;
4. signs the DSSE envelope and writes it under `audit/receipts/`.

Without a key it writes an unsigned Statement when the workspace has a git HEAD, and prints `warning: signed receipt: no key configured ...`. If the workspace has no git HEAD (for example `loom init --no-git`), acceptance still succeeds but warns that the Statement could not be written. It never invents a signature. If signing fails after the order was accepted, the command says so and leaves the legacy line in place; fix the cause and run `loom receipt sign` on a Statement, or issue a new acceptance receipt by hand.

The signed artifact is the `HEAD` commit. Acceptance changes the order status and audit files, so the writer allows uncommitted changes only under `factories/<factory>/orders/` and `factories/<factory>/audit/`. Uncommitted code, docs or policy files refuse signing. The trust file must be committed before acceptance.

Run acceptance from a clone with `--root`/`--factory` resolving to the workspace:

```sh
loom state ord_000028 accepted --by "Maintainer" --receipt-key ~/.loom/keys/receipt.pem --model "model-name"
```

`--model` is optional. Without it, `LOOM_MODEL` is used, then `not-recorded`. `--by` is a self-declared label, not authentication.

## Create a key

Generate a private key outside the repository. The command refuses to overwrite an existing file and refuses a path inside the repository:

```sh
loom receipt keygen --out ~/.loom/keys/receipt.pem --repo /path/to/loom --owner "Maintainer name"
chmod 600 ~/.loom/keys/receipt.pem
```

It prints the key id (`sha256:` plus the SHA-256 of the public SPKI DER) and a trust-entry YAML block. Put **only** that block under `factories/loom-core/trust/receipt-keys.yaml`:

```yaml
kind: x-ReceiptTrust
specVersion: 0.1.0
factory: loom-core
keys:
  - keyid: sha256:...
    algorithm: ed25519
    publicKey: ...   # SPKI DER, base64url
    owner: Maintainer name
    validFrom: 2026-11-30T00:00:00Z
    validUntil: 2027-11-30T00:00:00Z
```

The repository starts with an empty trust file. An agent must not generate or custody the maintainer key; that is a human step. The private key never goes into a receipt, log, PR or trust file, and `trust/` is a protected path.

## Verify

Offline verification needs only the receipt, the trust file and a local clone with the named commit:

```sh
loom receipt verify factories/loom-core/audit/receipts/ord_000028-....receipt.json \
  --trust factories/loom-core/trust/receipt-keys.yaml \
  --repo . \
  --audit factories/loom-core/audit/writes.ndjson \
  --checkpoint factories/loom-core/audit/checkpoints/<head>.checkpoint.json
```

`--audit` and `--checkpoint` are optional; without them the command warns that it did not check local availability. Exit codes: `0` verified, `1` invalid, `2` usage or unreadable input. `--json` prints the checks and the Statement.

The checks, in order:

1. the envelope schema, DSSE signature and canonical JCS payload;
2. the Statement schema;
3. the artifact digest recomputed from `git ls-tree` (commit/tree) or `git diff --binary` (diff);
4. the order file digest and the acceptance-test digest/gate count;
5. every policy file and the policy-set digest;
6. gate and cost fields (bound by the signature; they are not re-run);
7. the audit head/length when `--audit` is supplied;
8. the checkpoint signature and predicate when `--checkpoint` is supplied.

A missing checkpoint named by a receipt is a warning for one release. A supplied checkpoint must verify. Deleting the audit tail is detectable when a later signed checkpoint names the missing head; a receipt alone cannot detect every deletion.

## Export a checkpoint

A checkpoint is an ordinary DSSE envelope file. Copy it, with the receipt and trust file, to the place the verifier will read; nothing else is needed:

```sh
mkdir -p evidence/ord_000028
cp factories/loom-core/audit/receipts/<receipt>.receipt.json evidence/ord_000028/
cp factories/loom-core/audit/checkpoints/<head>.checkpoint.json evidence/ord_000028/
cp factories/loom-core/trust/receipt-keys.yaml evidence/ord_000028/
```

Export the checkpoint **before** the audit log is rotated. A receipt alone names the checkpoint digest; it does not carry the checkpoint bytes. When the checkpoint is not exported, `--checkpoint` can be omitted and the verifier warns that it did not check audit availability. Do not edit the exported copies: re-serializing a DSSE envelope breaks its signature.

## Inspect legacy records

```sh
loom receipt list factories/loom-core/audit/receipts.ndjson
loom receipt show factories/loom-core/audit/receipts/ord_000028-....receipt.json
```

`list` prints `legacy-unsigned`, `statement-unsigned` or `signed-unverified`. `show` does not check a signature and says so; use `verify` for a verdict.

## Trust, rotation and revocation

A key is usable at an issue instant when `validFrom <= issuedAt <= validUntil` and `revokedAt` is absent or later than `issuedAt`. Revoking a key today does not invalidate a good receipt issued earlier, which is the point of recording time in the Statement. Remove a key from the file only after its receipts no longer need verification.

The key id is a lookup hint, not a trust decision: the verifier tries every usable key against the DSSE PAE bytes. A private key that matches a public key is still the only way to produce a valid signature. A trust file with no keys cannot verify anything.

Key rotation: generate a new key outside the repo, add the new public key with its own validity window, keep the old public key until its last receipt expires, then remove the old entry. Never edit a key id to point at a different key.

## Bounds

- No Sigstore, keyless signing, transparency log, timestamp authority, HSM/KMS, threshold signatures or human identity proof.
- No SLSA level claim. The predicate says what Loom checked; it does not claim a build platform.
- `audit/checkpoints/` can be deleted, so a receipt cannot prove that an old audit tail still exists unless a later checkpoint was preserved elsewhere.
- Gate evidence is a digest of redacted evidence; raw tool output and secrets are not copied into the receipt.
- A trusted signer can sign a false Statement. The signature proves integrity and key possession, not truthfulness.
- Submodule contents are not expanded; their gitlink object ids are bound by the tree manifest. Git attributes are disabled for the diff (`core.attributesFile=/dev/null`).

## Tests

`runtime/test/receipt.test.ts` covers JCS restrictions, the DSSE PAE, key generation and modes, trust validity and revocation, signing, tamper detection, offline verification, checkpoints and legacy labels. `runtime/test/e2e.test.ts` covers the acceptance emission path. `node spec/validate.mjs --examples` validates both new schemas.
