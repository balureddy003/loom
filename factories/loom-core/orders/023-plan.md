# Plan for ord_000023: journaled steps and resume (item 6)

Planner output. All costs are ESTIMATES. Order: `023-journaled-steps-resume.yaml`; catalog: `implement-runtime-feature`. Depends on ord_000022 (merged in PR #47).

## WIP and dependencies

- WIP: 3 total, build 2, inspect 2, package 1. ord_000022 is accepted, so this is the only active order.
- The journal builds on item 4's hash chain and item 5's cost settlement; a resumed run must not reserve or settle a replay.
- Item 7 (approvals) stays blocked until this is verified.
- Ceiling 15, price 18, 360 hour SLA.

## Acceptance checks

- [x] C1 Each run writes `audit/journal/<order>/snapshot.json` and `steps.jsonl`; the journal is hash-chained; the snapshot is self-hashed and holds the xstate persisted snapshot plus enough metadata to resume.
- [x] C2 Every agent phase has an intent before the call and a result after it, with one idempotency key over order id, iteration, step name and input digest. Gate phases are result-only steps.
- [x] C3 A killed run leaves an intent; `loom resume` replays completed steps without calling the agent for them, continues at the next step, and reaches a normal terminal state.
- [x] C4 An intent without a result makes `loom resume` stop with `resume-unsafe`, write an exception card and leave the order stopped for a human; it does not invoke the agent.
- [x] C5 The store is a small `JournalStore` interface with a local file backend; the engine uses the interface, not file paths. No new dependency.
- [x] C6 Existing runs (workspaces without a journal) still work; full runtime/root/typecheck/lint/schema/link checks pass; no spec, policy, CI, CODEOWNERS or settings change.
- [x] C7 The unsafe crash window (intent written, agent call may have happened, result not written) is documented and surfaced, not papered over.

## Design

### Store

- `audit/journal/<order>/steps.jsonl`: append-only records through `appendAuditRecord`, so item 4's `prevHash`/`hash` chain applies.
- `audit/journal/<order>/snapshot.json`: `sealRecord({ kind, specVersion, order, factory, runId, loop, executor, startedAt, protectedBefore, state: actor.getPersistedSnapshot(), hash })`; written atomically on every machine transition.
- `JournalStore` is the interface: `readSnapshot`, `writeSnapshot`, `append`, `readSteps`, `pendingFor(position)`, `resultFor(key)`. `fileJournalStore` is the local implementation. A durable backend can implement the same methods later.
- Paths are runtime x- records under `audit/`; `loom validate` ignores them, and no spec schema is added.

### Records and keys

- Intent: `{ kind: "x-StepIntent", order, factory, runId, iteration, step, inputDigest, idempotencyKey, at }`. The field is `idempotencyKey`, not `key`, because item 4 redacts any field named `key`.
- Result: the same position fields plus `{ kind: "x-StepResult", result: { summary, costUnits, costSource, verdict, detail, blocked, actions }, resultStep: { ... }, verdict, stop }`.
- `inputDigest = digestValue({ order, iteration, step, phase, packs })`; `idempotencyKey = digestValue({ order, iteration, step, inputDigest })`. History is excluded because audit redaction rewrites raw `detail`, which would make every step after the first redacted one look like a different input. The mutable order ledger is not in the digest.
- A position is `{ order, iteration, step }`. A pending intent is an intent with no result at that position; `resultFor(idempotencyKey)` is exact-key replay.

### Resume

- `loom resume <order>` requires state `in-progress` and a snapshot whose state is not final. It uses the same executor/gates/plugin options as `run`.
- It starts a fresh machine at iteration 1, phase 0 and walks the same loop. Before each phase it looks up the journal:
  - result for this key: return it without hooks or an executor call (no new cost);
  - pending intent at this position: set `stop = resume-unsafe` before `phase:before`, skip the agent, and let the normal stop path write the card;
  - no record: normal phase, with a new intent before the agent call and a result after it.
- Replayed gate results restore the `gatesFailed` state and the last failure signature, so critique skipping and no-progress behave as they did live.
- The original `startedAt` comes from the snapshot, so the run record and journal ids stay stable. `run:before` is skipped on resume (the order is already in-progress); the cost plugin still learns the run from the first phase event.
- The crash window is explicit: an intent without a result may mean the agent ran and its output was lost. Loom refuses to guess; a human decides whether to retry. A result without a snapshot is safe to replay.

### CLI and docs

- `loom resume <id>` with `--executor`, `--agent-cmd`, `--accept-on`, `--harness`, `--sandbox`; it prints the same summary and card path as `loom run`.
- Exit codes stay 0 accepted, 1 error, 3 designed stop. `resume-unsafe` is a designed stop with exit 3.
- Document the journal, the crash window and the need to pass the same executor.

## Files

- `runtime/bin/lib/journal.mjs` and `.d.mts` (new).
- `runtime/bin/lib/engine/index.mjs`: journal wiring, replay/pending handling, resume entry.
- `runtime/bin/lib/engine/machine.mjs`: snapshot callback/restore hook if needed.
- `runtime/bin/lib/engine/plugins.mjs`: expose the run object to the cost plugin on a resumed phase; card rule for `resume-unsafe`.
- `runtime/bin/lib/engine-cli.mjs` and `runtime/bin/loom.mjs`: resume command.
- `runtime/test/journal.test.ts` (new), `runtime/test/engine-resume.test.ts` (new), `runtime/test/loom-cli.test.ts`, `runtime/test/safety.test.ts` if imports change.
- `runtime/README.md`, `docs/quickstart.md`, `docs/audit-records.md` only where current claims change.
- This order, plan and ledger.

No new dependency; no GitHub Action; no policy or spec change.

## Test matrix

| Area | Test |
|---|---|
| Store | intent/result append, hash chain verifies, pending and exact-key lookup, per-order isolation |
| Snapshot | self-hash verifies; final state refuses resume; no snapshot says how to start |
| Normal run | intent before and result after every agent phase; gate result-only; no duplicate key for one phase |
| Resume replay | completed plan/act are not called again; a new phase runs; ledger and cost events are not duplicated |
| Pending intent | seeded intent without result -> resume-unsafe, no executor call, card written, exit 3 |
| Killed process | child killed during act: intent has no result, `resume` stops `resume-unsafe` and calls no agent. Child killed during a gate: plan and act results replay, the gate runs, and the loop reaches in-inspection. |
| Regression | normal `loom run` still works; old workspace without journal; full suites |

## Cost estimate (ESTIMATE) vs ceiling 15

| Stage | Estimate |
|---|---|
| plan | 0.5 |
| store + snapshot + tests | 3.5 |
| engine replay/resume | 3.5 |
| CLI + crash test + polish | 3.0 |
| Contingency | 1.5 |
| Total | 12.0 |

Stop rule: if not green by 13.5 units, stop and report the gap; do not weaken a gate.

## Risks

1. **Double cost on replay.** Replayed steps must bypass `phase:before` and `phase:after`, so no hold or ledger actual is created. Tests assert cost totals and event counts.
2. **Lost gate state.** Replayed gate results must restore `gatesFailed` and the no-progress signature; otherwise critique/no-progress changes after resume.
3. **Snapshot churn.** Write atomically on every transition; a crash may leave a stale snapshot. The journal is the replay source; the snapshot supplies metadata and final-state detection.
4. **Pending intent ambiguity.** Never auto-retry. A pending step is a human decision and a card.
5. **Executor mismatch.** The snapshot records the executor label, but a command line cannot be reconstructed. Resume must receive the same executor; document it and print the label.
6. **Old workspaces.** Missing journal means a normal run, not an error. `loom resume` with no snapshot says to use `loom run`.
7. **Tests that count files.** New audit files may appear in temp workspaces; adjust only assertions that are about the audit fixture, never weaken behavior.

## Ledger

Set `ord_000023` to `in-progress` at build start, `in-inspection` after green checks, and record actuals. Do not accept before the PR merges.

## Inspection record

Inspected 2026-11-30 against the acceptance checks, on branch `order/ord_000023-journaled-resume`. This is a self-inspection; the read-only inspector was not run as a separate agent.

- [x] C1 A normal `runOrder` writes one intent and one result for each agent phase, `steps.jsonl` verifies through the item 4 chain, and `snapshot.json` self-hash verifies. `runtime/test/engine-resume.test.ts` and `runtime/test/journal.test.ts`.
- [x] C2 Intent is written immediately before the agent executor, after `phase:before`, so a budget refusal leaves no false intent. Gates and a skipped critique have a result only. The key is `sha256({ order, iteration, step, inputDigest })`; `idempotencyKey` avoids item 4 secret redaction.
- [x] C3 `runtime/test/e2e.test.ts` kills the CLI during a gate. On resume, plan and act are replayed without an agent call, the gate runs, critique accepts, the order ends in-inspection, and `loom audit verify` passes. `runtime/test/engine-resume.test.ts` replays a seeded completed plan and calls only act and critique.
- [x] C4 `runtime/test/engine-resume.test.ts` seeds an act intent with no result, then resumes: zero executor calls, `stopped-resume-unsafe`, a card, order stopped, intent still pending. The CLI e2e test kills the process after the act intent and gets exit 3 plus the card path.
- [x] C5 `JournalStore` and `fileJournalStore` live in `runtime/bin/lib/journal.mjs` with types in `.d.mts`; the engine calls the interface. No dependency was added; `xstate` was already present.
- [x] C6 `npm run test:tower` passes: typecheck, lint and **375 tests in 29 files**. `npm test` at the root passes (3/3 suites; kit 58, schema 22/22 valid and 20/20 invalid, journey 13). `node spec/validate.mjs --instances factories/loom-core`: **36 checked, 4 skipped, 0 failures**. Relative-link check: 0 broken. `git diff --check`: clean. No `spec/`, policy, `.github/`, CODEOWNERS or `.claude/settings.json` change.
- [x] C7 `docs/audit-records.md`, `docs/quickstart.md` and `runtime/README.md` state the intent-without-result window, the same-executor requirement, the redacted replay history and the fact that resume does not close an open cost hold.

Deviations and why:

1. The input digest excludes history. Item 4 redacts raw `detail` before writing, so a history-dependent digest would not match after a crash; the first redacted step would poison every later key. The executor still receives history on a live step, reconstructed from redacted journal records.
2. A replayed step bypasses `phase:before` and `phase:after`, so it creates no reservation, settlement or ledger actual. A crash after a reservation but before a result leaves that hold open; resume does not silently settle or release it.
3. There is no cross-process resume lock. Two simultaneous `loom resume` processes could race; the append lock keeps each journal line valid but does not elect one runner. This is a known limitation, not tested concurrently.
4. `loom audit verify` now treats `.jsonl` as NDJSON and includes it in file discovery, so journal chains are verified. `.jsonl` previously parsed as a JSON snapshot and would have failed.
5. The kill tests use `SIGKILL` on POSIX. The suite is not asserted on native Windows; the rest of the runtime already has POSIX-oriented tests.

Cost: **12.0 units, ESTIMATE** against a 15-unit ceiling. No token meter was available, so this is the plan stage estimate, not a metered figure. Iterations are not recorded for this order (the work was done in one conversation, not through a loop run); leave `iterations: null`.

Status: merged in PR #49 on 2026-11-30 and marked accepted. Cost remains 12.0 units, ESTIMATE.
