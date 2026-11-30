# RFC-6: Signed receipts a third party can verify

- **Status:** Accepted and implemented by ord_000028. The production trust file is an empty scaffold; no production key exists.
- **Date:** 2026-11-30
- **Order:** ord_000027 (RFC, item 10 step 1); implementation in ord_000028 (item 10 step 2).
- **Approval:** maintainer approved all six step-2 decisions on 2026-11-30 (see `orders/027-plan.md`).
- **Depends on:** item 4 (hash-chained audit log, PR #43); the existing acceptance receipt in `runtime/bin/lib/write.mjs`; RFC-5 for the draft-schema convention.
- **Spec edit:** `spec/schemas/receipt.schema.json` and `spec/schemas/receipt-envelope.schema.json` are implemented, with examples and validation.

## 1. Problem

Today an accepted order writes one receipt line to `factories/<factory>/audit/receipts.ndjson` through `recordAcceptance` in `runtime/bin/lib/write.mjs`. The line contains the order id and title, the outcome, the acceptance gates, a **self-declared** `acceptedBy`, the note “signer is self-declared; there is no authentication”, the cost estimate and ceiling, and the latest run’s outcome and gate statuses. Item 4 hash-chains the line with `prevHash` and `hash`.

That is useful local evidence, not a receipt a third party can verify. It does not bind the delivered artifact, the exact acceptance-test bytes, the gate output, the model/tool/harness versions, the Cedar policy set or the audit chain head. It has no signature. A local writer can edit the line and recompute the chain, and the chain itself cannot detect tail truncation.

The gap is not “add a signature somewhere”. A verifier needs to know **what** was signed, **how** to recompute it from exported files, **which key** is trusted, and **which claims are out of scope**. This RFC proposes that object and stops before code.

## 2. What exists, and what does not

**Exists:**

- `recordAcceptance` writes the legacy NDJSON receipt and refuses to move an order to accepted if the audit folder cannot accept the line.
- `appendAuditRecord` redacts before hashing, writes `prevHash`/`hash`, and `loom audit verify` checks a chain. The first chained line has `prevHash: null`.
- The runtime is ESM on Node and already uses `node:crypto`; Ed25519 and SHA-256 are available without a dependency.
- Draft schemas outside `spec/` are an established pattern (`docs/rfcs/approval.schema.draft.json` for RFC-5).

**Does not exist:**

- No receipt schema, no signed receipt, no verification command, no public-key trust file and no signed audit checkpoint.
- No artifact digest procedure in the receipt. The legacy line names the latest run file, not the delivered git object.
- No policy-set digest, no acceptance-test digest and no gate-output digest.
- No key lifecycle, revocation or checkpoint format.

**Facts the design must respect:**

- The current receipt is self-declared. A signature can prove possession of a key, not that the named human is the person who accepted.
- The item 4 chain is tamper-evident only to a writer who cannot recompute it. A whole-file rewrite rebuilding every hash verifies. A signed checkpoint or a receipt that commits to the head is required to detect that.
- `spec/` changes need human approval. This RFC proposes the object; it does not create it.
- A repository key trust file is a local trust root, not a public identity system. Nothing here is a substitute for Sigstore, a transparency log or an HSM.

## 3. Goals and non-goals

**Goals**

1. Produce a portable receipt as an in-toto Statement v1 with a versioned Loom `predicateType`, wrapped in a DSSE envelope and signed with Ed25519.
2. Bind the delivered git artifact, order file, acceptance test, gate results, cost estimate, model/tool/harness versions, Cedar policy set, run id/times, accepting human and audit chain head.
3. Verify offline from exported files: the receipt, the trust file, the artifact (or a local git object), and optional audit files. No network, no hosted service.
4. Keep today’s unsigned receipts valid and readable; the new layer is additive, never a rewrite.
5. Add no dependency. Use `node:crypto` for Ed25519 and a small, tested RFC 8785 JCS serializer.
6. Make the limits boring and explicit: no SLSA level, no Sigstore/keyless, no identity proof, no payment proof.

**Non-goals**

- Proving that the accepting human is a real person or that the key belongs to them. `acceptedBy` stays self-declared; a signature proves key possession.
- SLSA provenance, a SLSA level, reproducible builds, hermetic builds, or conformance to any in-toto predicate specification. Only the Statement v1 shape is used.
- Sigstore keyless, Fulcio, Rekor, a transparency log, an HSM, a KMS, or a hosted verification service.
- General key management, SSO, multi-tenant identity, threshold signatures or a web of trust.
- Payment settlement, invoices or proof that a cost estimate is true.
- Rewriting or deleting old receipts. The legacy NDJSON file and its chain stay as they are.
- A general-purpose JCS library or support for arbitrary JSON. The canonicalizer is restricted to the values this receipt uses.

## 4. Options

### Option A — in-toto Statement + DSSE + Ed25519 (recommended)

The receipt payload is an in-toto Statement v1. The DSSE envelope carries the exact statement bytes and one or more Ed25519 signatures. Public keys live in a repo trust file; private keys stay outside the repo.

**Pros:** standard-looking interchange without a new dependency; the signature covers the exact bytes; the statement is readable; subject and predicate are separated; the envelope can be verified with a short `node:crypto` implementation; old receipts can coexist.

**Cons:** adds a schema and a canonicalization surface; a repo trust file is a weak trust root; the predicate is Loom-specific; the receipt is only as good as the data the runtime collected.

### Option B — sign a flat Loom receipt JSON

**Pros:** simplest possible shape; fewer layers to explain.

**Cons:** invents another container while the project already uses the in-toto vocabulary in its audit story; no subject/predicate separation; no standard envelope for multiple signatures; harder for another tool to consume. Rejected for v1.

### Option C — GPG or minisign

**Pros:** mature signature tools; users may already have keys.

**Cons:** external binaries, platform-specific invocation and keyring behaviour; the item explicitly says `node:crypto` and no dependency; harder to test deterministically in CI. Rejected.

### Option D — Sigstore keyless

**Pros:** strong identity and transparency when it works.

**Cons:** network services, OIDC identity, a trust root and a policy surface far outside this order. Explicitly out of scope. Rejected for v1.

### Option E — no signature, only a better unsigned receipt

**Pros:** no key management.

**Cons:** does not meet “a receipt a third party can verify”; a writer can rewrite it. Rejected.

## 5. Recommended design (Option A)

### 5.1 The two exported files

A signed receipt is exported as one JSON file containing a DSSE envelope:

```text
factories/<factory>/audit/receipts/<order>-<run>.receipt.json
```

The envelope payload is the UTF-8 JCS serialization of the Statement. The Statement can be shown by `loom receipt show`, but the signed bytes are the envelope payload; a verifier must verify the envelope before parsing it. This is the DSSE requirement: never re-parse after verification to pull out a different body.

The legacy `audit/receipts.ndjson` line is still written at acceptance. It is not replaced, and its hash chain is not recomputed. A new signed receipt is additional evidence.

### 5.2 Statement shape

```json
{
  "_type": "https://in-toto.io/Statement/v1",
  "subject": [
    {
      "name": "https://github.com/balureddy003/loom@<commit>",
      "digest": { "sha256": "<artifact digest>" }
    }
  ],
  "predicateType": "https://loom.dev/attestation/receipt/v1",
  "predicate": {
    "receipt": { "id": "rcpt_<id>", "issuedAt": "<date-time>" },
    "artifact": {
      "kind": "commit",
      "repository": "https://github.com/balureddy003/loom",
      "commit": "<commit>",
      "digestProcedure": "loom-git-tree-manifest-v1"
    },
    "order": { "id": "ord_000027", "path": "factories/loom-core/orders/027-signed-receipt-rfc.yaml", "digest": "<sha256>" },
    "acceptanceTest": { "digest": "<sha256>", "gateCount": 7, "digestProcedure": "loom-acceptance-gates-v1" },
    "gates": [
      { "id": "schema-validity", "status": "pass", "outputDigest": "<sha256>", "at": "<date-time>" }
    ],
    "cost": { "estimated": true, "units": 2.0, "ceiling": 12, "currency": "XXX" },
    "tooling": { "model": "<model>", "tool": "claude-code", "toolVersion": "<version>", "harness": "loom-runtime", "harnessVersion": "<version>" },
    "policy": {
      "engine": "cedar",
      "digest": "<sha256>",
      "digestProcedure": "loom-policy-set-v1",
      "files": [ { "path": "factories/loom-core/policy/harness.yaml", "sha256": "<sha256>" } ]
    },
    "run": { "id": "ord_000027-<startedAt>", "startedAt": "<date-time>", "finishedAt": "<date-time>" },
    "audit": { "head": "<sha256-or-null>", "length": 0, "checkpoint": null },
    "acceptedBy": "<self-declared name>",
    "acceptedAt": "<date-time>"
  }
}
```

The example uses placeholders. The schema is authoritative for required fields and formats.

### 5.3 Subject and artifact digest

There is exactly **one** subject in a Loom receipt v1. Multiple subjects would make “the delivered artifact” ambiguous. The subject `name` is a human-readable repository/commit (or diff) identifier; the subject `digest.sha256` is the artifact digest. The predicate’s `artifact` object says how to reproduce it.

#### Commit or tree: `loom-git-tree-manifest-v1`

1. Resolve the commit or tree to a tree object with `git rev-parse --verify <ref>^{tree}`.
2. Read entries with:

   ```sh
   git ls-tree -r -z --full-tree <tree>
   ```

3. Parse each NUL-separated record as `<mode> <type> <object>\t<path>`. Require the path to be valid UTF-8; fail closed on a non-UTF-8 path.
4. Build one object per entry, `{ "mode": ..., "type": ..., "object": ..., "path": ... }`, and sort the array by the UTF-8 bytes of `path`.
5. Compute `sha256(utf8(JCS(entries)))`.

This digest covers the tree content (file names, modes and blob/tree object ids), not the commit message, author, timestamp or parent. A submodule appears as a gitlink object id; its contents are **not** covered by this digest. That limit is explicit.

The commit hash is recorded in `artifact.commit` and in the subject name because a human needs it; it is not the SHA-256 subject digest. A verifier fetches the same commit locally and recomputes the manifest. No network is required by `verify`.

#### Diff: `loom-git-diff-v1`

For a diff receipt, compute the exact bytes of:

```sh
git -c core.attributesFile=/dev/null diff --binary --full-index --no-ext-diff --no-textconv \
  --src-prefix=a/ --dst-prefix=b/ <base>..<head>
```

and use `sha256(bytes)`. `artifact.base` and `artifact.head` are required. The procedure deliberately fixes prefixes and disables external diff and text conversion; `.gitattributes` filters that change bytes are a known residual risk. The verifier must use the same command and git version family, or refuse to verify a diff it cannot reproduce.

`artifact.kind` is `commit`, `tree` or `diff`; `digestProcedure` is the matching constant. `repository` is the canonical repository URL, without a trailing `.git` and without credentials. Query strings and fragments are rejected by the validator even though the schema accepts a string, because a receipt must not carry a token.

### 5.4 Predicate fields

| Field | Meaning | Procedure / limit |
|---|---|---|
| `receipt.id` | `rcpt_` plus an id unique for this order and run | Generated once; a retry must not silently mint a second signed receipt for the same acceptance |
| `receipt.issuedAt` | When the envelope was signed | UTC date-time; self-declared |
| `artifact.kind` | `commit`, `tree` or `diff` | See 5.3 |
| `artifact.repository` | Canonical repository URL | No credentials; not fetched by `verify` |
| `artifact.commit` | Commit being delivered | Required for `commit`/`tree` |
| `artifact.base`, `artifact.head` | Diff endpoints | Required for `diff` |
| `artifact.digestProcedure` | Reproducible procedure name | `loom-git-tree-manifest-v1` or `loom-git-diff-v1` |
| `order.id` | `ord_000001` form | Schema pattern |
| `order.path` | Relative order file path | No absolute path, no `..` |
| `order.digest` | SHA-256 of the exact order file bytes | Reproduce from the commit; comments and line endings count |
| `acceptanceTest.digest` | SHA-256 of JCS of the parsed `acceptanceTest` object | Includes `gates` order and `buyerSignoff`; no prose outside that object |
| `acceptanceTest.gateCount` | Number of acceptance gates | Must equal `gates.length` in the order; a writer check, not a JSON Schema comparison |
| `gates[].id` | Gate id from `policy/gates.yaml` | No free-form gate names |
| `gates[].status` | `pass`, `fail`, `skipped`, `not-run` | Runner result, not an agent claim |
| `gates[].outputDigest` | SHA-256 of JCS of the redacted normalized gate result, or null when there is no output | Raw output is not embedded; this binds what the runner recorded |
| `gates[].at` | When the gate result was produced | Optional; UTC |
| `cost.estimated` | Always `true` in v1 | A cost is a self-declared estimate; there is no invoice proof |
| `cost.units` | Estimated units spent | Number, at least 0 |
| `cost.ceiling` | Order ceiling, or null when unset | Number or null |
| `cost.currency` | Three-letter currency/placeholder code | `XXX` is the repo placeholder |
| `tooling.model` | Model named by the run | Self-declared |
| `tooling.tool`, `toolVersion` | Executor name and version | e.g. `claude-code`, `2.1.332` |
| `tooling.harness`, `harnessVersion` | Loom runtime name and version | e.g. `loom-runtime`, `0.1.2` |
| `policy.engine` | Always `cedar` in v1 | No other policy engine is claimed |
| `policy.digest` | SHA-256 of JCS of `files` | Aggregate policy-set digest |
| `policy.files[]` | Sorted `{path, sha256}` for the harness policy and any files it imports | Exact file bytes; no secrets |
| `run.id` | Runtime run id | Must match the run record used |
| `run.startedAt`, `finishedAt` | Run bounds | UTC; self-declared |
| `run.iteration`, `run.attempt` | Optional loop iteration/attempt | Integers, when known |
| `audit.head` | Hash of the last chained audit line, or null if no audit line exists | Hex SHA-256; not the file digest |
| `audit.length` | Number of lines in the audited file | Writer check against the file |
| `audit.checkpoint` | Optional `{path, digest, at}` for a signed checkpoint | Path is relative to the factory folder |
| `acceptedBy` | Self-declared accepting human | **Not authenticated** |
| `acceptedAt` | When acceptance was recorded | UTC; self-declared |

`acceptanceTest.gateCount` equals `gates.length` in the order file. The runtime enforces this because JSON Schema cannot compare the two arrays. `policy.files` is sorted by path; a different order changes the digest.

### 5.5 DSSE envelope and signature

```json
{
  "payloadType": "application/vnd.in-toto+json",
  "payload": "<base64url of the JCS statement bytes>",
  "signatures": [
    { "keyid": "sha256:<public-key-digest>", "sig": "<base64 signature>" }
  ]
}
```

**Signing:**

1. Serialize the Statement with JCS to UTF-8 bytes `B`.
2. Build `PAE = "DSSEv1 " + len("application/vnd.in-toto+json") + " " + "application/vnd.in-toto+json" + " " + len(B) + " " + B`, using the byte lengths in ASCII decimal.
3. `sig = Ed25519.sign(PAE, privateKey)`.
4. `payload = base64url(B)` without padding; `sig` is standard base64. The schema accepts standard or URL-safe base64 for both, as DSSE permits; the writer emits URL-safe payload and standard signature for readability.

**Verifying:** decode the payload but **do not parse it before signature verification**. Verify the PAE over the exact decoded bytes against every trusted key whose validity window includes `issuedAt`; accept when at least one trusted signature verifies. `keyid` narrows the candidates but is not the trust decision. Then parse and validate the Statement schema.

The envelope schema is [`docs/rfcs/receipt-envelope.schema.draft.json`](receipt-envelope.schema.draft.json). It requires `payloadType`, `payload`, at least one signature and a `keyid`. DSSE permits an absent keyid; Loom requires it so the trust file can report which key was used, while still trying all trusted keys.

### 5.6 Canonical JSON (RFC 8785-style)

The statement and the digest inputs use a small JCS serializer, implemented in the runtime in step 2, not a dependency. It must:

- sort object keys by UTF-16 code units, recursively;
- preserve array order;
- emit no insignificant whitespace;
- use the ECMAScript JSON number serialization, rejecting `NaN`, `Infinity` and `-Infinity`;
- reject `undefined`, functions, symbols, BigInt and lone surrogates;
- reject strings that are not valid Unicode;
- escape control characters as JCS requires.

The implementation must pass the RFC 8785 test vectors and a cross-check that `parse(serialize(x))` is deep-equal for the restricted domain. If a full JCS implementation is too large or a vector disagrees, the RFC says **stop and flag a dependency decision**; do not claim JCS while shipping ad-hoc JSON.

This is a restricted claim. The receipt never carries floats that need exponent rewriting beyond ECMAScript’s normal output; a future field that does must add vectors first.

### 5.7 Trust file and key lifecycle

Public keys live in:

```text
factories/<factory>/trust/receipt-keys.yaml
```

Shape (not a spec object in step 1):

```yaml
kind: x-ReceiptTrust
specVersion: 0.1.0
factory: loom-core
keys:
  - keyid: sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
    algorithm: ed25519
    publicKey: <base64url of SPKI DER>
    owner: "Balu Reddy <reddy003@gmail.com>"
    validFrom: "2026-11-30T00:00:00Z"
    validUntil: "2027-11-30T00:00:00Z"
    revokedAt: null
```

- `keyid = "sha256:" + lowercase hex sha256(SPKI DER)`. It is a hint; verification tries every trusted key whose validity covers `issuedAt`.
- Private keys live outside the repository, in a `0600` file such as `~/.loom/keys/<keyid>.pem`. `loom receipt keygen` writes the private key and prints the public key; it never writes a private key into the repo or a log.
- A key is usable for a receipt when `validFrom <= issuedAt <= validUntil` and `revokedAt` is absent or after `issuedAt`. A key revoked later still verifies an earlier receipt; revocation is not retroactive. This is a local policy, not a public revocation service.
- The trust file is the trust root. It is not itself signed in v1. A local writer who can replace it can add a key and forge. Step 2 should add `factories/<factory>/trust/` to the protected paths so the agent cannot write it; that policy change needs separate approval.

### 5.8 Audit chain-head checkpoints

The receipt predicate records `audit.head` and `audit.length` for the audit file, usually `writes.ndjson`. A separate signed checkpoint binds the same head and length to a log path:

```text
factories/<factory>/audit/checkpoints/<head>.checkpoint.json
```

A checkpoint is a DSSE envelope over an `x-AuditCheckpoint` Statement:

```json
{
  "_type": "https://in-toto.io/Statement/v1",
  "subject": [{ "name": "audit/writes.ndjson", "digest": { "sha256": "<head>" } }],
  "predicateType": "https://loom.dev/attestation/audit-checkpoint/v1",
  "predicate": { "file": "audit/writes.ndjson", "head": "<head>", "length": 42, "at": "<date-time>" }
}
```

`loom audit verify` still verifies the chain. `loom receipt verify` additionally walks the exported audit file, recomputes the last hash and line count, and compares them with the receipt and checkpoint. A tail truncation changes `length` or `head` and fails. A whole-file rewrite that rebuilds the chain still has a different head from the signed checkpoint; deleting the checkpoint is detected only if the receipt names it, and deleting both is an availability attack that no local-only scheme prevents.

Receipts do not require a checkpoint to exist in v1; `audit.checkpoint` may be null. Step 2 should emit one at acceptance by default, and the receipt should name it. Whether a missing checkpoint is a warning or a failure is an approval question.

### 5.9 CLI and offline verification

```sh
loom receipt keygen --out ~/.loom/keys/receipt.pem
loom receipt sign --order ord_000027 --key ~/.loom/keys/receipt.pem
loom receipt list
loom receipt show <receipt.json>
loom receipt verify --receipt <receipt.json> --trust <trust.yaml> --repo <path> [--audit <file>] [--checkpoint <file>] [--json]
```

- `verify` never uses the network. It resolves the commit in `--repo` (or a supplied tree/diff fixture), recomputes the artifact digest, checks the order/acceptance/policy digests against the same commit, verifies the DSSE signature and validates both schemas.
- Exit codes: **0** verified, **1** invalid/tampered/missing evidence, **2** usage or unsupported environment (for example a diff it cannot reproduce). The verdict is the exit code, never a printed “OK” from an agent.
- `list` reads legacy NDJSON receipts and new envelope files. A legacy line is labelled `legacy-unsigned` and is not presented as verified. `show` refuses to parse a payload before the signature is checked.

### 5.10 Compatibility and file layout

- `audit/receipts.ndjson` continues unchanged. `recordAcceptance` still appends its chained line. A signed receipt is written in addition when the signer is configured.
- New files: `audit/receipts/<order>-<run>.receipt.json`; checkpoints: `audit/checkpoints/<head>.checkpoint.json`. Both are runtime-owned audit data, ignored by the agent write policy, and never carry private keys.
- Old receipts still load in `loom receipt list`, and `loom audit verify` is unchanged. “Old receipts still load” does **not** mean an old line becomes verified; it stays `legacy-unsigned`.
- The new spec object is versioned by `predicateType` (`.../receipt/v1`) and `predicate.receipt` id. A breaking change becomes `v2`; fields are not silently renamed.
- A signed receipt is opt-in for the first release. If no key is configured, acceptance still writes the legacy line and says `signed receipt: not configured`; it must not write a fake or unsigned envelope.

## 6. Draft schemas

[`receipt.schema.draft.json`](receipt.schema.draft.json) is a JSON Schema 2020-12 draft for the Statement. It requires the exact `_type` and `predicateType`, exactly one subject with a SHA-256 digest, and the predicate fields in 5.4. Every object is `additionalProperties: false` so a typo is a validation error. It is not loaded by `spec/validate.mjs`.

[`receipt-envelope.schema.draft.json`](receipt-envelope.schema.draft.json) is a JSON Schema 2020-12 draft for the DSSE envelope. It requires `application/vnd.in-toto+json`, a base64 payload and at least one signature with a `sha256:` keyid. It validates the container only; the signature is verified by code, not by JSON Schema.

The schemas deliberately do not include the private key, the raw gate output, the transcript or the full audit log. Those are separate files or are never stored. A receipt is evidence, not a copy of the workspace.

## 7. Threat analysis

| Threat | Control | Residual risk |
|---|---|---|
| Artifact swapped after acceptance | Subject digest over the tree manifest or diff bytes; verifier recomputes from the named commit and refuses a mismatch | A submodule’s contents are not covered; a diff is sensitive to git/attribute differences; a malicious repo can lie about its own files |
| Gate result edited | Gate status and output digest are inside the signed predicate; a change breaks the signature | The digest binds the normalized result, not raw stdout; a dishonest runner can sign a false result. The signature does not make the runner honest |
| Cost under-reported | Cost is signed and labelled `estimated: true` | There is no invoice or meter proof; a signer can lie. The label is the control |
| Order or acceptance test edited | Order file digest and acceptance-test digest are signed | The verifier must have the same file bytes; a rewrite before signing is invisible |
| Policy weakened before signing | Policy-set file digests and aggregate digest are signed | The verifier sees what was signed, not whether the policy was good. A human must review the policy |
| Private key stolen | Key outside the repo; `0600`; revocation and validity windows | A thief can forge until the key is revoked; no HSM, no threshold |
| Trust file replaced | Proposed protected `trust/` path; review of the trust file in git | A local writer who can edit the trust file can add a key. The trust file is not signed in v1 |
| Human identity spoofed | `acceptedBy` and key owner are visible | The key proves possession, not personhood; names are self-declared |
| Receipt replayed on another order | Signed order id, run id, subject digest and receipt id | No online revocation list; a verifier must check the order/run it expects |
| Audit tail truncated | Signed receipt carries head and length; signed checkpoint binds the same head | Deleting the checkpoint and receipt, or never exporting them, defeats local detection |
| Audit chain rebuilt | Checkpoint and receipt commit to a head; a rebuilt chain has a different head | A writer with the signing key can sign a rebuilt head. The signature is not an external anchor |
| DSSE payload confused with parsed JSON | Verify PAE over exact bytes before parsing; never re-parse for a different body | Implementation bugs remain; tests mutate payload and signature |
| Keyid confusion | Try every trusted key in the validity window; keyid is only a hint | A malicious key with a copied keyid still fails signature verification |
| Canonicalization mismatch | Restricted JCS with published vectors; reject unsupported values | A value outside the tested domain can still serialize differently across languages; v1 fields are restricted |
| Old receipt presented as verified | `list` labels legacy lines; `verify` has no signature to check and exits 2 | A human can still misread a legacy line; the label must be prominent |
| Secret in a receipt field | No raw tool output, transcript or key; paths and names only; redaction before signing | A malicious `acceptedBy`, model name or order title can contain a secret; the writer must bound and scan text fields |

## 8. Acceptance-test mapping (after approval)

| Item 10 step 2 acceptance condition | Planned test |
|---|---|
| A receipt verifies offline from exported files | Fixture repo, receipt, trust file, audit file and checkpoint in a temp directory; disable network in the test; `loom receipt verify` exits 0 and checks each digest |
| Changing one byte of the artifact digest fails | Mutate the subject digest (or the artifact tree) without re-signing; verify exits 1 and names the artifact check |
| Changing one gate result fails | Mutate a gate status/output digest in the payload without re-signing; signature verification fails before any gate is trusted |
| Changing the cost fails | Mutate `cost.units` or `ceiling`; signature verification fails; a re-signed receipt with a different cost is accepted only if the key is trusted, which is the honest limit |
| Old receipts still load | A legacy NDJSON receipt is listed as `legacy-unsigned`; `loom audit verify` still passes; `verify` refuses to call it signed |
| Key validity and revocation | A receipt signed outside `validFrom`/`validUntil`, or by a key revoked before `issuedAt`, is rejected; a later revocation keeps an earlier receipt valid |
| Checkpoint detects tail truncation | Drop the last audit line; head/length mismatch fails; the checkpoint signature still verifies over the original head |
| Schema valid and invalid cases | Add valid fixtures and one broken fixture per required field after the spec edit; Ajv 2020 validates them |
| Canonicalization | RFC 8785 vectors plus a cross-language-style expected byte string; unsupported values are rejected |
| No secrets in output | Scan receipt, log output and error messages for fixture secrets; no private key in any repo file |
| No network | Run `verify` with a network-blocking test double; it still succeeds from local files |
| Existing checks | full runtime suite, typecheck, lint, root tests, spec validate, links, `git diff --check` |

## 9. Approval questions

1. **New spec object:** approve a `Receipt` Statement schema and a DSSE envelope schema under `spec/` (after this RFC), with `predicateType` `https://loom.dev/attestation/receipt/v1`. The implementation edits `spec/` only after this approval. **Recommended: yes.**
2. **Artifact digest:** approve the `loom-git-tree-manifest-v1` manifest for commits/trees and `loom-git-diff-v1` exact diff bytes for diffs; one subject; repository URL without credentials. **Recommended: yes.**
3. **Signature and canonicalization:** approve DSSE + Ed25519 via `node:crypto`, with a small in-repo JCS serializer and no dependency. If JCS vectors fail, stop and ask before adding a library. **Recommended: yes.**
4. **Trust file:** approve `factories/<factory>/trust/receipt-keys.yaml` with public keys only, `keyid = sha256(SPKI)`, validity and revocation. Approve adding `trust/` to the protected paths in step 2; that is a policy change and needs a separate yes. **Recommended: yes.**
5. **Checkpoints:** approve signed `audit/checkpoints/<head>.checkpoint.json` files and a receipt field naming one. Should acceptance require a checkpoint, or warn when it is missing for the first release? **Recommended: emit by default; warning, not failure, for one release.**
6. **Compatibility:** approve keeping the legacy `receipts.ndjson` line and labelling old lines `legacy-unsigned`; a signed receipt is additive and opt-in until the key setup is documented. **Recommended: yes.**
7. **Key handling:** approve `loom receipt keygen` writing a `0600` PKCS#8 private key outside the repo, no passphrase in v1, and no key in environment variables, logs or the receipt. **Recommended: yes.**
8. **Scope cut:** approve no Sigstore, no transparency log, no HSM, no threshold signatures, no SLSA level and no claim of in-toto predicate conformance beyond the Statement layer. **Recommended: yes.**

Until these are answered, step 2 is blocked. A “proceed” that only accepts the RFC direction is not approval to edit `spec/`, change policy or emit signatures.

## 10. Implementation sequence (after approval, separate order)

1. **Spec change:** add the approved Statement and envelope schemas, valid/invalid fixtures and schema docs. No other `spec/` change.
2. **JCS and DSSE:** implement and test canonicalization, PAE, Ed25519 sign/verify, base64url, and rejection of malformed envelopes.
3. **Trust:** `loom receipt keygen`, trust-file validation, key selection by validity, revoke/retire rules and a protected `trust/` path (policy approval).
4. **Emit:** extend `recordAcceptance` to write the signed envelope and checkpoint alongside the legacy line; no key configured means no fake envelope.
5. **Verify:** implement `loom receipt verify`, `list` and `show`; verify before parse; recompute artifact/order/acceptance/policy/gate digests; check audit head/length and checkpoint.
6. **Compatibility:** keep old receipts loading as `legacy-unsigned`; add a migration note, not an automatic rewrite.
7. **Docs and inspection:** receipt format, key custody, export/verify examples, threat limits; full checks and a manual offline verification.

## 11. Decision record

Pending. This draft is not approved. It does not claim SLSA, Sigstore, a transparency log or a verified human identity.
