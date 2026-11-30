# Audit records: hash chain and redaction

This page describes the audit records Loom writes today and what `loom audit verify` can and cannot prove. It is intentionally narrower than the target event model in [architecture.md](architecture.md#5-event-model).

## What is written

Each factory keeps audit records under `factories/<id>/audit/`, plus designed-stop cards next to the orders:

| File | Shape | Integrity field |
|---|---|---|
| `writes.ndjson` | one JSON object per line, one line per state-changing write | `prevHash` + `hash` per line |
| `receipts.ndjson` | one JSON object per line when a buyer accepts an order | `prevHash` + `hash` per line |
| `cost-events.ndjson` | one `CostEvent` per line: a hold, a settlement or a release | `prevHash` + `hash` per line |
| `runs/<order>-<time>.json` | one JSON snapshot per run | a self `hash` (not a cross-file chain) |
| `journal/<order>/steps.jsonl` | one intent or result per loop step, in order | `prevHash` + `hash` per line |
| `journal/<order>/snapshot.json` | the persisted xstate snapshot plus resume metadata | a self `hash` |
| `orders/<order>.exception-<time>-<suffix>.yaml` | one redacted `x-ExceptionCard` for a designed stop | a self `hash` |

Most of these are runtime-owned audit records. They are **not** `CostEvent` objects and do not implement the event envelope or the `cost-event` schema. `cost-events.ndjson` is the exception: each line is a `CostEvent` payload from the spec plus the chain fields, so a reader can strip `prevHash` and `hash` and validate it against `spec/schemas/cost-event.schema.json`. No `spec/` change was needed for the other files; their fields are additive, and an older line without them still parses.

## The chain

Before a line is written, the writer:

1. redacts it (see below),
2. removes any caller-supplied `hash` and `prevHash`,
3. computes `hash = sha256(canonicalJson(record without hash))`, where `record` includes `prevHash`, and
4. writes one compact JSON line with `prevHash` and `hash` after the existing fields.

`canonicalJson` sorts object keys recursively, preserves array order, omits object properties whose value is `undefined`, and uses UTF-8. The digest is lowercase hex. Existing fields are not renamed or reordered semantically; readers still parse old lines.

The first chained line in a new file has `"prevHash": null`. Every later line sets `prevHash` to the previous line's `hash`, so changing a line breaks either its own `hash` or the next line's `prevHash`.

### Legacy lines

Files written before this change contain lines without `hash` or `prevHash`. They still load. `loom audit verify` reports them as legacy warnings and exits 0 if the rest of the file is sound. The first new line commits to the **last** legacy line by hashing it; earlier lines in a wholly legacy prefix are not individually committed. Once a chained line exists, an unchained line after it is an error.

### Cost events and exception cards

A `CostEvent` line moves through `status: reserved` (the estimate is held before an agent call), then `settled` (the actual, with the reservation id) or `released` (no spend). Only a settled amount is spend; a reserved amount reduces headroom until it is closed. The writer refuses a duplicate settlement or a settlement with no matching reservation, and it does not rewrite old lines without `status` (they count as settled). The chain covers cost events exactly as it covers writes and receipts, so `loom audit verify` checks them too.

### Journal and resume

`journal/<order>/steps.jsonl` is an append-only step log. An agent phase writes an `x-StepIntent` with the idempotency key **before** the executor is invoked and an `x-StepResult` after it; a gate phase has a result only, because it is not an agent call. The key is a hash of the order id, iteration, step name and an input digest (phase, context packs and iteration; history is excluded because redaction can rewrite raw detail). A step with an intent and no result is the unsafe crash window: the agent may have run and its output was lost. `loom resume` stops with `resume-unsafe`, writes an exception card and leaves the order stopped; it never guesses and re-invokes that step. A result without a later snapshot is safe to replay because the result is the record.

`journal/<order>/snapshot.json` holds `actor.getPersistedSnapshot()` and the run metadata (order, factory, run id, loop, executor, start time, protected-file baseline). It is written atomically on every machine transition so a killed process leaves a resume point. `loom resume` replays the journal from the start, returns recorded results without invoking the executor or charging again, and continues at the first step with no record. History passed to a live step after a replay comes from the redacted journal: `summary`, `verdict` and gate statuses survive, while raw `detail` is a hash marker. The resume input digest therefore excludes history, so redaction cannot make a completed step look different.

A designed stop (budget reservation, over ceiling, no progress, wall clock, iteration limit, needs-human, policy deny or resume-unsafe) writes an `x-ExceptionCard` YAML file next to the order. It carries the rule, failing gate, attempt, cost, budget left, the run record path, a digest of the failed evidence and a self `hash`; raw gate output and secrets are not copied into it. The card is not an Outcome Order and is not walked by `loom audit verify` today; a reader can still verify its self `hash` and the run record it names.

### Append safety

Appends take a short-lived `<file>.lock` (`O_EXCL`, 60-second stale threshold) so two writers do not interleave a line. Before writing, the writer checks the whole existing file; a malformed last line, a last line whose own hash fails, a broken middle link, or a `prevHash` without a `hash` refuses the append and tells the operator to run `loom audit verify`. The lock is removed in a `finally` block; it is not a transaction across files.

## Verifying

```sh
loom audit verify                       # ./.loom
loom audit verify factories/loom-core  # a factory folder
loom audit verify .loom/factories/acme/audit
loom audit verify .loom/factories/acme/audit/writes.ndjson
```

The command walks `.ndjson`, `.jsonl` and `.json` files under the target, verifies each one, prints `OK` or the first `file:line: reason`, and exits:

- **0**: every chain and snapshot is valid (legacy warnings are allowed),
- **1**: a broken link or hash mismatch was found, or no audit files exist under the path,
- **2**: the path does not exist.

Run records are checked as self-hashed snapshots, not as a chain. A run snapshot without a hash is reported as legacy.

## Redaction

Redaction happens **in process, before hashing and before writing**, for `writes.ndjson`, `receipts.ndjson`, `cost-events.ndjson`, the journal, run snapshots and exception cards. The stored record therefore commits to the redacted bytes; raw tool arguments, tool output and matched secret strings are not in the file.

- Fields whose normalized name is `token`, `secret`, `password`, `passwd`, `credential`, `authorization`, `apiKey`, `privateKey`, `accessKey`, `clientSecret`, `signingKey`, or exactly `key` are replaced with `{ redacted: true, kind: "secret", sha256, ref }`.
- Raw content fields such as `args`, `arguments`, `input`, `output`, `stdout`, `stderr`, `content` and `detail` are replaced with `{ redacted: true, kind: "tool-argument-or-output", sha256, ref }`, even when the value is a string. `ref` is `sha256:` plus the first 12 hex characters, for correlation without the value.
- Strings are scanned for common credential shapes: PEM private keys, JWTs, `sk-`/`sk-ant-`, GitHub `ghp_`/`github_pat_`, AWS `AKIA`/`ASIA`, Google `AIza`, Slack `xox`, Stripe `sk_live_`/`rk_live_`, npm, PyPI, GitLab, and `Bearer`/`Basic` tokens. Matches become `[redacted:sha256:<12 hex>]`. Assignments such as `TOKEN=...`, `password=...` and `Authorization: ...` are also replaced.

Redaction applies to new writes. Existing legacy records are not rewritten or retroactively redacted. This is best-effort defense in depth, not a guarantee that every possible secret is found. A secret in an unrecognized free-text field that does not match a pattern can remain; field names that are not on the list are not guessed. Do not put secrets in audit records on purpose. The chain protects integrity, not confidentiality of content that redaction failed to identify.

## Limits

- **Tail truncation is not detected by the hash chain alone.** Removing the last line (or last records) leaves a chain that still verifies. When a receipt is signed, it names a signed checkpoint for the chain head; verify the receipt with `--audit` and `--checkpoint` to compare the local log with that checkpoint. A receipt for an unsigned acceptance cannot detect tail deletion, and deleting a checkpoint removes that evidence (see [receipts.md](receipts.md)).
- **A whole-file rewrite can rebuild a valid chain.** An attacker who can write the file can recompute every hash. The chain detects accidental edits and naive middle-line tampering, not a determined writer with the same file access. Signatures and an external head are future work.
- **Legacy prefixes are weak.** Only the last legacy line is committed by the first new line.
- **Run snapshots, journal snapshots and exception cards are not linked to the NDJSON chains.** They have a self hash but no `prevHash`.
- **A crash can leave an open reservation.** The reserved line remains, reduces headroom, and is visible. `loom resume` replays the journal but does not auto-close a hold; a human can settle or release it deliberately.
- **Signer identity is self-declared in the legacy line.** The signed receipt proves possession of a trusted key and binds `acceptedBy` to those bytes, but it does not prove a human identity. Nothing here settles payment. See [receipts.md](receipts.md).
- **Most audit lines are not spec events.** The event envelope and most `cost-event` fields in `spec/` describe a future model; `writes.ndjson`, receipts and run snapshots are a local, additive runtime record. `cost-events.ndjson` is the exception: its payload is the spec `CostEvent` shape.

## Proposed CI secret scan (not added)

A workflow change needs human approval and is **not** part of this change. The proposal is a job that runs on pull requests and scans only audit NDJSON for high-confidence credential patterns, failing the job if a finding is not already a `[redacted:...]` marker. For example (not applied):

```yaml
# proposal only; adding this needs maintainer approval
secret-scan-audit-ndjson:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - name: Scan audit NDJSON
      run: |
        set -eu
        hits="$(grep -RInE '(sk-(ant-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)' --include='*.ndjson' . || true)"
        if [ -n "$hits" ]; then printf '%s\n' "$hits"; exit 1; fi
```

The maintainer chooses the final scanner, pinned version and configuration; adding an action or dependency needs review. The scan is a backstop for redaction bugs, not a substitute for not writing secrets.

## Tests

`runtime/test/audit-log.test.ts` covers canonical bytes, chain fields, a middle-line edit, legacy lines, tail truncation, malformed tails, seeded secrets in fields and strings, run-snapshot hashing, shared arrays, and file discovery. `runtime/test/audit-cli.test.ts` covers valid files, a named broken line, legacy warnings, and exit codes 0/1/2. `runtime/test/journal.test.ts` covers the journal chain, pending/result lookup and snapshot hashing; `runtime/test/engine-resume.test.ts` covers replay, a killed process and the resume-unsafe stop.
