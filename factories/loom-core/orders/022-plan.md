# Plan for ord_000022: pre-spend budget, stop rules and exception cards (item 5)

Planner output. All costs are ESTIMATES. Order: `022-pre-spend-budget.yaml`; RFC: `docs/rfcs/RFC-4-pre-spend-budget.md` (approved 2026-11-29); catalog: `implement-runtime-feature`.

## WIP and dependencies

- WIP: 3 total, build 2, inspect 2, package 1. ord_000020 and ord_000021 are accepted; this is the only active order (1 of 3).
- Depends on ord_000021 (RFC approved) and item 4's audit module (merged).
- Item 6 (resume after a crash) and later stay blocked until this implementation is verified.
- Ceiling 10, price 12, 240 hour SLA. This is the item 5 implementation budget, not the RFC's 3.

## Acceptance checks

- [ ] C1 CostEvent schema accepts `reserved`, `settled` and `released`, with phase, and enforces the conditional reservationId/amount rules; examples and negatives cover it.
- [ ] C2 No agent invocation when the reservation would exceed the ceiling; outcome `stopped-budget-reservation`; card written; ledger actuals unchanged by the refused call.
- [ ] C3 Every successful agent call writes one reserved and one settled CostEvent with a matching reservationId; ledger actuals are updated once; only settled events count as spend.
- [ ] C4 Iteration limit, wall clock and no-progress (same failing assertion twice) stop as recorded outcomes with cards; exit 3.
- [ ] C5 Exception cards are next to the order with rule, gate, attempt, cost, budget left, next action, self-hash, and no secrets.
- [ ] C6 Existing cost/state/CLI tests pass except the approved iteration-limit change; full gates pass.
- [ ] C7 Spec diff limited to CostEvent schema/examples; no policy, CI, CODEOWNERS or settings changes.

## Design

### CostEvents

- `CostEvent` gets optional `status` (`reserved`/`settled`/`released`), `reservationId` and `phase`.
- Absent `status` means `settled` (old events). A reservation has no reservationId and amount > 0; a settlement and a release require the reservation id; a release has amount 0.
- The event file is `factories/<factory>/audit/cost-events.ndjson`, using the existing item 4 chained append. Chain metadata stays outside the CostEvent payload.
- Accounting: spent = ledger actuals; held = reserved events without a terminal event; headroom = ceiling - spent - held. Only settled amounts become ledger actuals.
- One terminal event per reservation; the writer rejects a duplicate settlement/release.

### Reservation protocol

1. `phase:before` for an agent phase (not `gates`): read the order and held events, compute the estimate (default `LOOM_MAX_USD_PER_PHASE` or 2; override `LOOM_ESTIMATE_UNITS_PER_PHASE`).
2. If spent + held + estimate exceeds the ceiling, set `stop = budget-reservation`; the engine must skip the executor and return a zero-cost skipped step.
3. Otherwise append a reserved event and attach its id to the phase event.
4. `phase:after`: append a settled event with the actual units and id; call `recordCost` once; if the order is over the ceiling, stop `over-ceiling`.
5. A design stop or zero-cost phase still releases a hold if one exists; a crash leaves a visible hold for item 6.

### Stop rules

- **iteration:** the machine still exhausts, but the run outcome becomes `stopped-iteration-limit`; state stopped; exit 3.
- **wall clock:** enforce the existing `budget.maxWallMinutes` at phase start and after a phase; stop `wall-clock`.
- **no progress:** after a gates phase, compare the failing gate names and normalized evidence to the previous failure; the second identical failure sets `stop = no-progress`.
- **budget:** reservation refusal as above.
- Existing over-ceiling, needs-human (policy ask), and phase-failed remain; phase-failed is still an error.

### Exception card

- Path `factories/<factory>/orders/<order-id>.exception-<timestamp>-<suffix>.yaml`, kind `x-ExceptionCard` (validator skips x- kinds).
- Rule, failing gate, attempt, cost, budget left, next action, run record path, evidence hash, self-hash. Redact with item 4's `sealRecord`; never write raw gate output.
- A new `exceptionCardPlugin` runs before `runRecordPlugin` so the run record captures the card path.
- `loom run` prints the card path and a plain next action; a designed stop exits 3.

## Files

- `spec/schemas/cost-event.schema.json`; cost-event examples and invalid fixtures.
- `runtime/bin/lib/cost-events.mjs` and `.d.mts` (new): append/read, accounting, duplicate check.
- `runtime/bin/lib/engine/plugins.mjs`: reservation/reconciliation, exception card, run record ordering; cost plugin factory for tests.
- `runtime/bin/lib/engine/index.mjs`: skip executor when `phase:before` stops; wall clock; no-progress; iteration outcome; budget fields.
- `runtime/bin/lib/engine-cli.mjs`: card/stop output; iteration outcome; exit 3.
- `runtime/bin/lib/audit-log.mjs` only if a helper is needed; no format change.
- `runtime/test/cost-events.test.ts` (new), `runtime/test/engine.test.ts`, `runtime/test/e2e.test.ts`, maybe `runtime/test/audit-log.test.ts`.
- `docs/design.md`, `docs/architecture.md`, `docs/audit-records.md`, `runtime/README.md` only where current claims change.
- This order, plan and ledger.

No new dependency, no GitHub Action, no policy change.

## Test matrix

| Area | Test |
|---|---|
| Schema | valid reserved/settled/released examples; invalid settled-without-id, released-nonzero, reserved-with-id |
| Writer | append, read, held accounting, duplicate settlement rejected; chain verifies |
| Refusal | ceiling 1, estimate 2, executor spy -> 0 calls, no reserved event, stopped-budget-reservation, card |
| Reconciliation | actual 0.4 vs hold 2 -> settled 0.4, ledger 0.4 once, held 0 |
| Overrun | actual above estimate -> ledger actual, over-ceiling stop, card |
| No progress | same gate evidence twice -> stop before next agent, card no-progress |
| Wall clock | fake clock beyond maxWallMinutes -> stop before call, card |
| Iteration | maxIterations exhausted -> stopped-iteration-limit, exit 3, card |
| Redaction | seeded secret in gate evidence absent from card/events |
| Regression | full runtime + root suites |

## Cost estimate (ESTIMATE) vs ceiling 10

| Stage | Estimate |
|---|---|
| plan | 0.4 |
| schema + examples | 1.2 |
| cost event store + tests | 1.8 |
| engine reservation/reconciliation | 2.0 |
| stop rules + cards | 2.0 |
| CLI/docs/inspection | 1.0 |
| Contingency | 0.6 |
| Total | 9.0 |

Stop rule: if the implementation is not green by 8.5 units, stop, report the remaining gap, and do not weaken a gate.

## Risks

1. **Double counting.** Settled-only sums plus ledger actuals must agree; tests assert both.
2. **Existing ceiling tests.** Default estimate 2 changes low-ceiling behavior. Tests should exercise the intended refusal, and an overrun test should use actual > estimate.
3. **Stranded holds.** A thrown executor or crash leaves a reservation; the card/run should show the hold, and item 6 owns resume. Do not auto-release.
4. **No-progress false positive.** Compare both gate name and normalized evidence; a changed message is progress.
5. **Formatting churn.** Use targeted edits; do not let the CLI rewrite the whole ledger/order YAML.
6. **Spec change.** The schema diff is approved for this order but must stay additive; old examples must still validate.
7. **Exit-code change.** max-iterations now exits 3; update the e2e expectation and docs, do not leave a stale FAIL branch.

## Ledger

Set `ord_000022` to `in-progress` at build start, `in-inspection` after green checks, and record actuals. Do not accept before a human merges the PR.

## Inspection record

Inspected 2026-11-29 against the acceptance checks, on branch `order/ord_000022-pre-spend-budget`.

- [x] C1 CostEvent accepts `reserved`, `settled` and `released` with `phase` and `reservationId`; direct Ajv tests reject settled-without-id, released-with-nonzero-amount and reserved-with-id. The three invalid conditional fixtures were removed: Ajv `allErrors` reports both the `if` failure and the `then` failure for each, so the repository's "exactly one reason" fixture harness cannot use them. The direct schema test keeps the negative coverage.
- [x] C2 Ceiling 1 with the default estimate 2 gives `stopped-budget-reservation`, zero executor calls, no cost event, unchanged ledger, exit 3, and a card. Covered by `runtime/test/engine.test.ts` and `runtime/test/founder-setup.test.ts`.
- [x] C3 Each agent phase writes a reserved and a settled event with a matching id; the ledger actual is recorded once; `heldCostUnits` returns 0 afterwards; only settled units count. The skipped critique after a failed gate does not reserve.
- [x] C4 Iteration limit, wall clock and the second identical failing assertion stop with `stopped-*`, exit 3, and a card. `phase-failed` remains an error, with no card and no `needsHuman` audit flag.
- [x] C5 Cards are `orders/<id>.exception-<stamp>-<suffix>.yaml`, kind `x-ExceptionCard`, with rule, failing gate, attempt, total cost, budget left, next action, run record path, evidence hash and self-hash. A seeded secret is absent. The card is written before the state change so the `set-state` audit line carries `needsHuman: true` and the card path; the run record carries both.
- [x] C6 `npm run test:tower` passes: typecheck, lint and 364 runtime tests in 27 files. `npm test` at the root passes (3/3 suites; kit 58, schema 22/22 valid and 20/20 invalid, journey 13). Relative-link check: 0 broken. `node spec/validate.mjs --instances factories/loom-core`: 35 checked, 4 skipped, 0 failures.
- [x] C7 Spec diff is limited to `spec/schemas/cost-event.schema.json` and `spec/examples/cost-event/valid/{reserved,settled,released}.json`. No policy, `.github`, CODEOWNERS or `.claude/settings.json` change.

Deviations and why:

1. The default estimate is 2 units, so the two existing founder tests that assumed a 1-unit ceiling allowed a call now assert the intended pre-spend refusal instead. The iteration test asserts the approved exit-code change from 1 to 3.
2. Invalid conditional spec fixtures were removed (see C1). The schema's conditional behavior is tested directly in `runtime/test/cost-event-schema.test.ts`.
3. A skipped critique does not reserve; `event.skipAgent` is set before `phase:before`. The plugin still skips gates. A zero-cost phase that did hold is settled at 0, not released, because the hold was written before the decision to skip.
4. A thrown executor or crash can still leave a held reservation; item 6 owns resume. It is visible in `cost-events.ndjson` and reduces headroom.

Cost: **9.0 units, ESTIMATE** against a 10-unit ceiling. No token meter was available, so this is the plan's stage estimate, not a metered figure. Iterations are not recorded for this order (the work was done in one conversation, not through a loop run); leave `iterations: null`.

Status after inspection: `in-inspection`; the PR is ready for maintainer review and merge. Do not mark accepted before the merge.
