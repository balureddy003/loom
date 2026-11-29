# ord_000020 — hash-chained audit log with redaction

Item 4 of the architecture-map roadmap. No dependency on an earlier item; it builds on the audit files that already exist.

## Context read

- `runtime/bin/lib/write.mjs`: `appendAudit`, `finish`, `recordAcceptance`; every write appends to `audit/writes.ndjson`, acceptance appends to `audit/receipts.ndjson`.
- `runtime/bin/lib/engine/plugins.mjs`: `runRecordPlugin` writes `audit/runs/<id>-<time>.json`; the run's steps contain agent summaries, detail and policy decisions.
- `spec/schemas/cost-event.schema.json`: defines a `CostEvent` object. The audit NDJSON lines are not `CostEvent`s (no `kind`/`specVersion`), so adding `prevHash`/`hash` to them does not change a spec shape. No RFC is required; nothing under `spec/` is edited.
- `docs/architecture.md` names the event log as a design target; it does not define its line shape.

## Design

### Canonical bytes and chain fields

- New `runtime/bin/lib/audit-log.mjs` owns canonical JSON, hashing, redaction, append and verify.
- Canonical JSON recursively sorts object keys, omits `undefined` properties, and uses `JSON.stringify` for primitives. This makes the hash independent of key insertion order and stable across Node versions.
- For an NDJSON line, `hash = sha256(canonicalJson(recordWithoutHash))`; `prevHash` is the `hash` of the previous line, or `null` for the first line in a new file.
- Redaction happens before hashing, so the chain commits to what was written, not to a secret that was discarded.
- Legacy lines have no `hash`/`prevHash`. They still parse and are reported as `legacy (not chained)` by verify. The first new line takes the digest of the last legacy line, so editing that last legacy line is detected once a later chained line exists. Earlier legacy lines in a wholly legacy prefix are not individually committed.
- Existing fields survive; the two fields are additive. A malformed existing last line refuses the append instead of forking the chain.
- Appends take `<file>.lock` with `O_EXCL`, retry briefly, and remove a lock older than 60 seconds. This serializes the read-last-line plus append window.

### `loom audit verify`

- New `auditVerifyCmd(path, out, err)` in `runtime/bin/lib/audit-cli.mjs`; `loom audit verify [path]` in `bin/loom.mjs`. The optional streams keep it testable without a subprocess.
- `[path]` may be a workspace root (contains `factories/`), a factory folder (contains `audit/`), an `audit/` folder, or a single NDJSON/JSON file. Default is `./.loom`; missing path is a usage error.
- For NDJSON, walk lines in order: parse, recompute, compare `hash`, compare `prevHash` with the previous digest. The first failure prints `file:line: <reason>` and the command exits 1. Legacy lines are warnings, not failures.
- For run JSON snapshots, if a `hash` field exists, recompute and compare; legacy snapshots without it are warnings. Runs are snapshots, not a linked chain; the docs say so.
- Valid output lists each file's line count and legacy count; exit 0. No files found is a clear error, not a silent pass.

### Redaction

- Applied to every audit line and every run snapshot before serialization; exported `redactSecrets` is the one path for future exporters.
- Sensitive field names: normalized keys equal to `key` or ending in token/secret/password/passwd/authorization/credential/apiKey/privateKey/accessKey/clientSecret, plus `authorization*`. Their whole value becomes `{ redacted: true, sha256, ref }`.
- Tool arguments/outputs: keys `args`, `arguments`, `toolArgs`, `toolArguments`, `input`, `output`, `stdout`, `stderr`, `toolOutput`, `toolResult`, `content`, `detail` become the same hash/ref object even when they look harmless. This is the explicit 'no raw tool content' rule.
- Strings anywhere else are scanned for provider patterns (OpenAI/Anthropic `sk-`, GitHub `ghp_`/`github_pat_`, AWS `AKIA`/`ASIA`, Google `AIza`, Slack `xox`, Stripe `sk_live_`, npm, PyPI, GitLab, JWTs, PEM private keys, `Bearer` tokens and `TOKEN=...` style assignments). Each match becomes `[redacted:sha256:<12 hex>]`.
- Hashes use SHA-256 of the original value's canonical bytes; the short reference is the first 12 hex characters. No reversible encoding and no raw fallback.
- Redaction is idempotent enough for its own marker: the marker does not match the credential patterns, and a sensitive field value that is already a ref object is left alone.

### Run snapshots

- `runRecordPlugin` redacts the run, adds a self `hash`, and writes pretty JSON as before. `recordPath` is not included in the hash.
- This catches modification of a snapshot but does not chain one run to the next; the NDJSON chain and signed checkpoints (future) are the audit trail.

## Acceptance mapping

1. Chain fields + legacy loading: audit-log unit tests, write library integration, e2e receipts, `loom audit verify` on old files.
2. Middle-line edit named: test edits line 2 of 3 and asserts exit 1 plus `writes.ndjson:2`.
3. Redaction: unit tests seed fake secrets in sensitive fields, raw tool fields and free text, append the record, and assert the literal is absent from the written NDJSON; run-snapshot tests assert raw `detail` becomes a hash/ref and that the snapshot still verifies. The 25-write API concurrency test now also verifies the resulting chain.
4. Secret-scanning CI proposal only in docs; no `.github/` edit.
5. Full gates and validators; honest limits in docs.

## Test plan

- New `runtime/test/audit-log.test.ts`: canonical order independence, hash/prevHash chain, legacy migration, middle edit, tail truncation not detected, redaction field names/patterns/tool content, idempotence, malformed last line, a broken middle line refusing the next append, run-snapshot self-hash, shared arrays, and file discovery.
- New `runtime/test/audit-cli.test.ts`: valid workspace/factory/audit folder/file, broken middle line names line, legacy warning, missing path exit 2, no audit files exit 1, run snapshot.
- Extend the existing 25-write API concurrency test to assert the resulting `writes.ndjson` verifies as one chain. No separate `write.lib`/`engine` test was added; those suites already exercise append and run-record creation through the same paths and pass.

## Limits to document

- The chain is tamper-evident only within one file; an attacker who can rewrite the whole file can rebuild a valid chain. Signed checkpoints (item 10) anchor it.
- Deleting the tail is undetected by verify until a signed checkpoint records the expected head.
- Only the last legacy line is committed by the first chained line; earlier lines in a wholly legacy prefix are not individually protected, and a wholly legacy file is not chained.
- Redaction is pattern-based, not a guarantee that every possible secret is found. It reduces exposure; it does not replace keeping secrets out of prompts and workspaces.
- A secret in a protected file outside `audit/` is not touched by this order.

## Implementation evidence (2026-11-29)

- `runtime/bin/lib/audit-log.mjs` and `.d.mts`: canonical JSON, SHA-256 chain, append lock, full-file check before append, redaction, run-snapshot seal, file discovery, verify.
- `runtime/bin/lib/audit-cli.mjs` and `.d.mts`: `loom audit verify [path]`, exit 0/1/2, first `file:line` failure, legacy warnings.
- `runtime/bin/lib/write.mjs` uses the chained append for `writes.ndjson` and `receipts.ndjson`; `engine/plugins.mjs` redacts and self-hashes run snapshots.
- `docs/audit-records.md` documents the chain, legacy behavior, redaction, the tail-truncation and whole-file-rewrite limits, the absence of signatures, and a proposed but not added secret-scanning CI job. `docs/architecture.md` and `runtime/README.md` point at it.
- 15 new tests, 350 runtime tests in 25 files, typecheck and lint pass. Root, spec and factory validation are run at packaging.
- No `spec/`, `policy/`, `.github/`, CODEOWNERS or `.claude/settings.json` changes. No spec RFC was needed because audit NDJSON lines are not `CostEvent` objects.

## Cost

Ceiling 10 units. Estimate 6.0 units of implementation and verification (runtime tests, CLI, docs). Actual recorded at 6.0 units, estimated; no new dependencies.
