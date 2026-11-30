# Plan: ord_000028 — signed receipts, trust and offline verification

Date: 2026-11-30. RFC-6 and D-016 are approved. This order implements step 2 only.

## Scope

In scope:

- `spec/schemas/receipt.schema.json` and `spec/schemas/receipt-envelope.schema.json`, plus examples.
- `runtime/bin/lib/jcs.mjs`, `runtime/bin/lib/receipt.mjs`, `runtime/bin/lib/receipt-cli.mjs`.
- `recordAcceptance` emits a signed DSSE envelope and checkpoint when a key is configured, an unsigned Statement otherwise, and never changes the legacy NDJSON line shape.
- `loom receipt keygen|sign|verify|list` and `loom receipt show`.
- Trust scaffold at `factories/loom-core/trust/receipt-keys.yaml`; protect `trust/` in the path guard and Claude settings.
- Tests for canonicalization, DSSE, trust validity, artifact/order/policy digests, tampering, legacy receipts and CLI exit codes.
- `docs/receipts.md`, `docs/audit-records.md` checkpoint note and `runtime/README.md`.

Out of scope: Sigstore/keyless, transparency logs, HSM/KMS, threshold signatures, identity proof, SLSA levels, payment proof, a web UI, a dependency, and rewriting old receipts.

## Design

### Artifact

- Commit/tree digest: `sha256(utf8(JCS(manifest)))`, where the manifest is `git ls-tree -r -z --full-tree <tree>` entries `{mode,type,object,path}` sorted by UTF-8 path bytes.
- Diff digest: `sha256(exact bytes)` of `git diff --binary --full-index --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/ <base>..<head>`.
- One subject. The subject name is `<repository>@<commit>` or `<repository>@<base>..<head>`. Repository credentials are stripped; a local repository uses a `file://` URL.
- A signed receipt refuses uncommitted code: it binds a commit, not uncommitted edits. Acceptance necessarily changes the order file and audit records, so those two folders are allowed; every other modified or untracked path refuses signing. A keyless unsigned Statement binds the same commit but does not require a clean tree, because it makes no signature claim. When the workspace has no git HEAD (for example `loom init --no-git`), acceptance still succeeds and warns that the Statement could not be written.

### Statement and predicate

The predicate is the RFC-6 object: `receipt`, `artifact`, `order`, `acceptanceTest`, `gates`, `cost`, `tooling`, `policy`, `run`, `audit`, `acceptedBy`, `acceptedAt`.

- `order.digest` is the exact order file bytes. `acceptanceTest.digest` is JCS of the parsed `acceptanceTest` object; `gateCount` must equal its `gates.length`.
- A gate result digest is JCS of `{gate,status,evidence}` after the audit redactor, not raw stdout. `manual` maps to `skipped`; `not-run` stays `not-run`.
- `policy.files` is the sorted set of exact policy files (currently `policy/harness.yaml`); `policy.digest` is JCS of that list.
- `cost` is labelled `estimated: true`; `ceiling` and `currency` come from the order.
- `tooling.model` is `LOOM_MODEL` or `not-recorded`; `tool` is `LOOM_TOOL` or `loom`; harness version comes from `runtime/package.json`.
- If no run record exists, the run is labelled `acceptance` and every order acceptance gate is `not-run` with a null output digest. This is honest, not a fake pass.

### Canonicalization and signature

`jcs.mjs` implements the restricted RFC 8785 subset: recurse, sort keys by UTF-16 code units, preserve arrays, reject undefined/functions/symbols/BigInt, non-finite numbers, lone surrogates, cycles and non-plain objects. It uses the ECMAScript number/string serialization and passes the RFC vectors used in the tests.

`pae = "DSSEv1 " + len(payloadType) + " " + payloadType + " " + len(payload) + " " + payload`; sign the bytes of that string with Ed25519. Envelope `payloadType` is `application/vnd.in-toto+json`; payload is base64url without padding; signature is standard base64. Verify before parsing, then validate the schema.

### Trust and keys

`factories/<factory>/trust/receipt-keys.yaml` holds public keys only: `keyid: sha256:<SPKI DER hash>`, `algorithm: ed25519`, base64url SPKI, owner, validity and optional revocation. A key is usable when `validFrom <= issuedAt <= validUntil` and it was not revoked before `issuedAt`. The keyid is a hint; every usable key is tried.

`loom receipt keygen --out <path>` writes PKCS#8 PEM with `0600` and refuses an existing file. Private keys stay outside the repository; no passphrase in v1. The production trust file is a scaffold with no keys; an agent must not mint the maintainer key. Tests generate ephemeral keys.

### Checkpoints

After the legacy line is appended, compute the chain head and length. With a key, sign an `x-AuditCheckpoint` Statement over `{file,head,length,at}`, write `audit/checkpoints/<head>.checkpoint.json`, and name its SHA-256 in the receipt. Without a key, no checkpoint and a warning. A missing checkpoint for a named receipt is a warning for one release; a supplied one must verify.

### Emission

`recordAcceptance` appends the legacy line first (unchanged shape), then builds the Statement. With a key: checkpoint, then signed envelope, then `audit/receipts/<order>-<run>.receipt.json`. Without: `audit/receipts/<order>-<run>.statement.json` plus a warning. A write failure after acceptance never pretends success.

### Verification

`loom receipt verify <receipt> --trust <f> --repo <dir> [--audit <f>] [--checkpoint <f>] [--json]`:

1. validate envelope, decode, verify PAE with every usable key, then parse and validate Statement;
2. recompute the artifact digest from the named commit/diff;
3. recompute order, acceptance-test and policy digests from the repository;
4. compare the audit head/length when `--audit` is supplied, and verify a supplied checkpoint;
5. print one line per check, exit 0 verified / 1 invalid / 2 usage or unsupported.

`loom receipt list <path>` loads legacy NDJSON and new files. Legacy lines print `legacy-unsigned`; no signature is implied.

## Acceptance mapping

| Gate | Test / evidence |
|---|---|
| C1 schemas | `spec/validate.mjs --examples`: 2 valid + 2 invalid fixtures per schema; 11 schemas total |
| C2 keygen | CLI and library tests: mode 0600, existing file refused, keyid matches SPKI |
| C3 sign | JCS restrictions, PAE vector, sign/verify and tamper tests; writes use `wx` (no partial overwrite) |
| C4 verify offline | temp git repo + key + receipt + audit + checkpoint; no network; exit 0 |
| C5 tamper | artifact, gate, cost and order mutations fail; CLI tamper exits 1 |
| C6 acceptance | e2e: legacy line unchanged and compact gates; keyed run writes envelope+checkpoint; keyless writes Statement + warning |
| C7 legacy/trust | list labels legacy; validity/revocation tests; private field refused; no false verified |
| C8 protection | path guard includes trust; settings deny; trust loader rejects private material |
| C9 docs | `docs/receipts.md` (custody, rotation, checkpoint export, limits), audit doc and README |
| C10 checks | runtime 396, typecheck, lint, root, schema examples/instances, links, diff check |

## Estimate and risks

Estimate 10.5 units against ceiling 12; one implementation pass plus inspection. Risks: JCS edge values (mitigated by restricted fields and vectors), git manifest/diff reproducibility (fixed commands; submodules and attributes documented), key custody (no production key generated), legacy compatibility (line shape untouched), and checkpoint deletion (documented availability limit). No dependency.

## Inspection record

Inspected 2026-11-30 by the implementing agent; human merge is the remaining approval. This is a self-inspection, not an independent inspector.

| Gate | Result | Evidence |
|---|---|---|
| C1 schemas | pass | `node spec/validate.mjs --examples` -> 11 schemas, 26 valid, 24 invalid, OK; `--instances factories/loom-core` -> 41 checked, 5 skipped, 0 failures. Schemas have no embedded examples, so the fixture counts are explicit. |
| C2 keygen | pass | `receipt.test.ts` writes a 0600 key outside the repo, refuses overwrite and a repo path, checks the keyid, and exercises the CLI. The Loom trust file is an empty scaffold; no production key was generated. |
| C3 sign | pass | JCS sorting/refusals (NaN, lone surrogate, undefined, BigInt), PAE byte vector, DSSE round trip; `writeNew` refuses to overwrite. JCS is a restricted RFC 8785 subset, not a general-purpose implementation. |
| C4 verify offline | pass | Temp git worktree and generated key: `loom receipt verify` -> VERIFIED with signature, schema, artifact, order, acceptanceTest, policy, gates, cost, audit and checkpoint checks; no network. |
| C5 tamper | pass | Re-signed artifact or order digest fails named `artifact`/`order`; changed gate or cost fails `signature`; CLI tamper exits 1. A trusted signer can still lie about a gate; the signature is not truth. |
| C6 acceptance | pass | Keyed temp-workspace e2e writes envelope+checkpoint; existing keyless e2e writes a Statement, warns, leaves `receipts.ndjson` and `latestRun.gates` unchanged, and writes no checkpoint. |
| C7 legacy/trust | pass | Legacy list label; expired/revoked-before-issue rejection; later revocation accepted; empty trust file; unknown private field refused. Old lines are never rewritten. |
| C8 protection | pass | `path-guard.mjs` includes `trust`; path test updated; `harness.yaml` asks for human approval; `.claude/settings.json` denies Edit/Write under `factories/**/trust/**`. These are policy changes the user approved. |
| C9 docs | pass | `docs/receipts.md`, `docs/audit-records.md`, `runtime/README.md`; checkpoint export and the no-SLSA/Sigstore/HSM/threshold/identity limits are explicit. Markdown link check: 0 broken. |
| C10 checks | pass | Runtime 396/396; typecheck; lint; root suite; schemas/examples/instances; links; `git diff --check`. |

### Not verified or deliberately out of scope

- No maintainer key was minted and no signed receipt/checkpoint is committed: the repository trust file stays empty, and signing was exercised only in temporary workspaces.
- No checkpoint or trust JSON Schema was added. RFC-6 defines the trust file and checkpoint predicate; a schema was not approved, so `loom validate` skips `x-ReceiptTrust` as an unknown x-kind.
- A trusted key holder can sign a false gate or cost; receipts bind bytes, not truth. Tail truncation is detectable only while a later signed checkpoint is retained.
- No Sigstore, transparency log, HSM/KMS, threshold signatures, identity proof or SLSA level. Diff artifacts are supported by the verifier but acceptance emits commit artifacts.
- The RFC’s optional post-merge detached-signature mode is not implemented, per the approved scope.

### Residual risks

- JCS is a restricted subset. Receipts contain only strings, booleans, nulls, plain objects, arrays and finite integers, and the tests pin the risky values; arbitrary JSON is not supported.
- `git status` dirty detection is path-based and disables attributes only for the diff, not for the tree manifest. Submodules are bound as gitlinks.
- Verification needs the local commit/tree. A missing repository or deleted checkpoint is a warning (or a failed optional check), not proof of absence.
