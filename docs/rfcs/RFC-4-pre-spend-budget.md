# RFC-4: Pre-spend reservations, stop rules and exception cards

- **Status:** Approved 2026-11-29 for implementation. The six decisions are recorded in section 9.
- **Date:** 2026-11-29
- **Order:** ord_000021 (RFC), then the item 5 implementation order.
- **Approval:** maintainer instruction "proceed" in the build thread on 2026-11-29, following the draft and its six questions. This is a self-declared in-thread approval, not a cryptographic signature.
- **Depends on:** item 4 (hash-chained audit records, accepted as PR #43); RFC-2 (event envelope and CostEvent payload) for the eventual event-log shape; RFC-3 for any order-state enum change.
- **Spec edit:** approved as part of the item 5 implementation: additive `CostEvent` fields only. No policy or CI change.

## 1. Problem

The engine records cost after a phase. `recordCost` adds the phase's reported units to the order ledger and stops only when the total is already over the ceiling. The Claude Code adapter also passes `--max-budget-usd` capped to the money left, but Claude checks its budget between turns, so one phase can overshoot by about a turn. A run can therefore start a phase with less headroom than the phase may spend.

There is no reservation before the call, no reconciliation event after it, and no structured exception card. The loop stops on its iteration limit, a cost/policy/phase stop, or a gate failure, but not on wall-clock time or a repeated failure. `stopped` is the existing "a human must act" state; the order status enum has no explicit needs-human value.

The CostEvent schema has no way to say "this amount is held, not spent", no hold id, and no phase. Its `additionalProperties: false` means a runtime reservation cannot be a valid CostEvent without a schema change:

```json
{
  "kind": "CostEvent",
  "specVersion": "0.1.0",
  "id": "01...",
  "ts": "2026-11-29T00:00:00Z",
  "factory": "loom-core",
  "order": "ord_000021",
  "category": "inference",
  "amount": 2,
  "currency": "XXX",
  "source": "estimated"
}
```

That is a valid **estimated spend** event, but it cannot distinguish a hold from a completed estimate. This is why item 5 stops at an RFC.

## 2. Goals and non-goals

**Goals**

1. Reserve an estimated cost before each agent invocation, and refuse the invocation if the reservation would exceed the order ceiling.
2. After the call, reconcile the reservation with actual usage; write both the reservation and the settlement as cost events, labelled as estimates where they are estimates.
3. Stop on the iteration limit, wall-clock limit, no-progress (same failing assertion twice), and an over-ceiling reservation. A stop is a recorded outcome, not an exception.
4. Write an exception card next to the order with the failing gate, attempt, cost, budget left, rule and suggested next action.
5. Leave the order in an explicit needs-human state, keep the existing exit code 3 for stops, and add no new dependency.

**Non-goals**

- Journaling every step and resuming after a crash (item 6).
- A signed or externally verifiable receipt (item 10).
- Calibrating budget units to USD, or replacing provider billing.
- OpenTelemetry export, a hosted cost service, or a new event store.
- Auto-releasing a stale hold or guessing a crashed phase's actual cost.

## 3. Current state and the gap

| Concern | Today | Gap |
|---|---|---|
| Pre-spend check | adapter caps a phase to money left | no hold; a phase can get the whole remainder and overshoot |
| Post-spend | `recordCost` adds actuals after the phase | no reservation id, no reconciliation event, no release |
| CostEvent | required fields only; `source` is metered/estimated/imported | no reserved/settled distinction, no hold id, no phase |
| Stop rules | iteration limit, cost/policy/phase stop, gate failure | wall-clock ignored, repeated failure not detected, no card |
| Needs human | `stopped`; policy `ask` exits 3 | no explicit needs-human value or exception artifact |
| Cost tests | ledger actuals and audit lines | no reservation/settlement tests or no-invocation test |

## 4. Options

### Option A — extend CostEvent (recommended)

Add three optional fields to `cost-event.schema.json`:

- `status`: `reserved` | `settled` | `released`; absent means `settled` for old events.
- `reservationId`: the `id` of the reservation event; required for `settled` and `released`, forbidden/ignored for `reserved`.
- `phase`: `plan` | `act` | `critique` | `improve` | `gates`; optional, for reconciling one invocation.

A reservation event has `status: "reserved"`, `source: "estimated"`, and `amount` equal to the held estimate. A settlement has `status: "settled"`, the actual `amount`, and `reservationId`. A cancellation has `status: "released"`, `amount: 0`, and `reservationId`. The reservation is not counted as spend; only settled events are summed. Held reservations reduce headroom until settled or released.

**Pros:** one object and one history, matches the item 5 wording ("both as cost events"), and a reader can audit what was held before the call.
**Cons:** changes the CostEvent schema, adds a lifecycle to a record that was defined as consumption, and requires a rule for exactly-one settlement per hold.

### Option B — separate CostReservation object

Create a new `CostReservation` object for holds, and emit a normal CostEvent for actual spend.

**Pros:** keeps CostEvent purely about consumption.
**Cons:** the acceptance test asks for both reservation and reconciliation as cost events; it creates two stores and two queries; more spec surface, not less. Rejected for this order.

### Option C — runtime-only hold ledger, no spec change

Keep holds in `audit/cost-holds.ndjson` and emit only actual CostEvents.

**Pros:** no spec change, faster.
**Cons:** the reservation is not portable or inspectable as a cost event, and a later spec change would migrate a private format. It does not satisfy the item 5 acceptance wording. Rejected.

## 5. Recommended design (Option A)

### 5.1 Event shapes

```json
{
  "kind": "CostEvent",
  "specVersion": "0.1.0",
  "id": "01J...RESERVE",
  "ts": "2026-11-29T12:00:00.000Z",
  "factory": "loom-core",
  "order": "ord_000021",
  "station": "build",
  "loop": "build-feature",
  "iteration": 2,
  "agent": "claude:sonnet",
  "category": "inference",
  "phase": "act",
  "amount": 2,
  "currency": "XXX",
  "source": "estimated",
  "status": "reserved"
}
```

```json
{
  "kind": "CostEvent",
  "specVersion": "0.1.0",
  "id": "01J...SETTLE",
  "ts": "2026-11-29T12:01:10.000Z",
  "factory": "loom-core",
  "order": "ord_000021",
  "station": "build",
  "loop": "build-feature",
  "iteration": 2,
  "agent": "claude:sonnet",
  "category": "inference",
  "phase": "act",
  "amount": 1.35,
  "currency": "XXX",
  "source": "metered",
  "status": "settled",
  "reservationId": "01J...RESERVE"
}
```

If the adapter only has an estimate after the call, `source` is `estimated` and the record still says so. An unchanged old event without `status` is treated as settled; its amount still counts.

Schema rules to add:

- `status` is optional; enum as above; default semantics `settled`.
- `reservationId` is a non-empty string; required when `status` is `settled` or `released`; absent when `reserved`.
- `phase` is optional; enum of the five phase names.
- A reservation's `amount` is more than 0; a release's is 0; a settlement's is 0 or more.
- The writer enforces exactly one terminal event per reservation; a duplicate settlement is rejected, not summed.

### 5.2 Accounting

For an order:

- **spent** = sum of `status` absent or `settled` amounts.
- **held** = sum of `reserved` amounts that have no `settled` or `released` terminal event.
- **headroom** = ceiling - spent - held.

A new phase may start only when `estimate <= headroom`. If not, no executor call is made; the run records `stopped-budget-reservation` and writes a card. If it starts, the writer appends the reservation before the call and passes its id to the engine. After the call, the writer appends the settlement and updates the ledger's actuals **once**. The unused part of the hold is released implicitly by the settlement; no separate release event is needed for a normal call. A release event is used when the call is cancelled before it can report an actual (for example a signal or a pre-call refusal after a hold was written).

This preserves the existing ledger behaviour: actuals are still actual/estimated spend, not held amounts. The UI/CLI can show "spent + held" from the events without changing the ledger schema.

### 5.3 Reservation timing

```text
phase:before
  estimate = adapter estimate for this phase (default 2 units; env/config)
  if spent + held + estimate > ceiling:
      append no reservation
      stop = budget-reservation
      do NOT call executor
  else:
      append reservation(status=reserved, amount=estimate)
      call executor
phase:after
  actual = result.costUnits (or 0 if none)
  append settlement(status=settled, amount=actual, reservationId)
  recordCost(actual) once
  if spent > ceiling: stop = over-ceiling
```

The estimate is deliberately conservative, not a forecast. The default is the existing per-phase USD cap (`LOOM_MAX_USD_PER_PHASE`, default 2, unit USD approximates one budget unit as in `operations.yaml`). A missing or invalid cap falls back to 2; a negative or zero cap is a configuration error, not a free pass. The adapter may expose `estimateUnits`; the engine does not infer it from token counts it does not have.

If the process dies after the reservation and before the settlement, the hold remains. `loom audit verify` still checks the file; a human sees a reserved event with no terminal event. Item 6 owns automatic resume; this RFC deliberately does not re-run a step whose actual is unknown.

### 5.4 Storage and chain

Proposed path: `<root>/factories/<factory>/audit/cost-events.ndjson`, one line per event, using the item 4 append lock and hash chain. Each line is the CostEvent plus the runtime chain fields:

```json
{ "kind": "CostEvent", "...": "...", "prevHash": "...", "hash": "..." }
```

`prevHash` and `hash` are **not** CostEvent fields. They are the runtime audit envelope from item 4; a validator strips them before checking the CostEvent schema. This is the same separation item 4 documents for audit NDJSON versus `CostEvent`.

The future event log (RFC-2) can carry the same object in its `data` field. Until then this file is runtime-owned and local; no new store or network call is introduced.

### 5.5 Stop rules

- **iteration limit:** existing loop `budget.maxIterations`. On exhaustion, record `stopped-iteration-limit`, write a card, put the order in the needs-human state, and exit 3. This changes today's `max-iterations` exit 1 behaviour; that is an approval question.
- **wall clock:** existing loop `budget.maxWallMinutes` (currently parsed but not enforced). Check before a phase and after the run; a breach records `stopped-wall-clock`. No new loop field is needed.
- **no progress:** normalize the failing gate name plus its evidence; if the same failing assertion appears in two consecutive completed gate runs, stop before the next agent call as `stopped-no-progress`. "Same assertion" is conservative: same gate and same normalized evidence; a changed message is progress.
- **budget:** no invocation when the reservation would exceed headroom; `stopped-budget-reservation`.
- **existing:** `stopped-over-ceiling`, `stopped-needs-human` (policy ask), and `phase-failed` remain. `phase-failed` is still an error, not a designed stop.

Each designed stop writes one exception card. The run record gains `stopRule`, `budgetHeld`, `budgetSpent`, and `exceptionCard`; the ledger keeps the existing `stopped` state (see 5.6).

### 5.6 Needs-human state

Two choices:

- **A (recommended for compatibility):** reuse `stopped` as the needs-human state. It already means "a human must act", it already exits 3 for designed stops, and no order-status enum change is needed. Add `needsHuman: true` and the card path to the run record and audit line, and print the card path in `loom run`.
- **B (explicit state):** add `needs-human` to the ledger state and to the order `status` enum. This is clearer in filters, but it is a second spec change and changes `STATE_STATION`/state transitions.

The RFC recommends A first, because item 5 says "keep the existing needs-human exit code behaviour" and `stopped` is already documented that way. B can be a later state-model RFC. If the maintainer wants B, add it to this approval rather than silently changing the enum.

### 5.7 Exception card

Path: `factories/<factory>/orders/<order-id>.exception-<UTC timestamp>.yaml`, next to the order. The `x-` kind is skipped by `spec/validate.mjs`, so it does not pretend to be an OutcomeOrder.

```yaml
kind: x-ExceptionCard
specVersion: 0.1.0
id: exc_01J...
order: ord_000021
factory: loom-core
runId: ord_000021-2026-11-29T12-00-00-000Z
createdAt: "2026-11-29T12:01:10.000Z"
attempt: 2
rule: no-progress
failingGate: npm-test
costUnits: 4.6
budgetLeft: 5.4
suggestedNextAction: "Fix the failing assertion in test/foo.test.ts before rerunning; the same evidence has appeared twice."
runRecord: audit/runs/ord_000021-....json
evidence: "sha256:..."
hash: "..."
```

Fields required: `id`, `order`, `factory`, `runId`, `createdAt`, `attempt`, `rule`, `costUnits`, `budgetLeft`, `suggestedNextAction`, `runRecord`, `evidence` (a hash/ref, not raw gate output), and `hash`. `failingGate` may be null for budget/wall-clock stops. The card is redacted with the item 4 `redactSecrets`/seal path before writing; a card is not an audit NDJSON file, so it does not add itself to the chain. The matching audit write already records the stop.

The card is a **runtime artifact**, not a spec object; no schema is required for approval. If it later becomes portable evidence, RFC-3 or a new RFC can standardize it.

## 6. Compatibility and migration

- Old CostEvent files/lines have no `status`; they count as settled. No rewrite.
- Old runs have no cards or `stopRule`; they stay readable.
- Old loops without `maxWallMinutes` keep running; the wall-clock rule is inactive.
- The ledger keeps its actuals shape; held amounts live only in the new event file.
- `stopped` orders keep working; if option B is approved, a migration adds the new enum and a state mapping.
- The `audit/cost-events.ndjson` file is new; `loom audit verify` verifies it through the same NDJSON chain discovery, so no new suffix is required.
- The schema change is additive but still a spec change because `additionalProperties: false`; old validators will reject new events. The implementation keeps `specVersion: 0.1.0` and documents the additive fields instead of claiming an old reader can parse them.

## 7. Security and abuse limits

- Reservations are **advisory to the client**: a buggy or malicious adapter can report a lower actual than it spent. The runtime cannot meter the provider. Provider invoices remain the only authoritative source; the event says `source`.
- A hold can be stranded by a crash or a killed process. The RFC surfaces it; it does not auto-release, because auto-release could let a second phase spend the same headroom. A human (or item 6's resume with a known result) resolves it.
- An attacker who can write audit files can still rewrite the chain; item 4 documents that limit. Signed checkpoints remain item 10.
- Seeded secrets in gate evidence, card fields or event metadata must be redacted; tests must assert absence before release.
- A reservation estimate that is too low recreates the overshoot. The implementation must record the overrun and never claim the ceiling was hard-enforced below the estimate. The approved default is the existing per-phase cap (2 units), overridable for tests and tighter budgets.

## 8. Acceptance-test mapping

| Item 5 acceptance condition | Planned test |
|---|---|
| A run whose next reservation would exceed the ceiling does not invoke the agent | fake executor counts calls; ceiling 1, estimate 2; assert 0 calls, outcome `stopped-budget-reservation`, card written |
| A loop that fails the same assertion twice stops and writes a card | gate returns identical failure evidence twice; assert stop after the second, no third invocation, card `rule: no-progress` |
| Reservation and reconciliation both appear as cost events | read `cost-events.ndjson`; assert one `reserved` and one `settled` with matching `reservationId`; ledger actuals increased once |
| Existing cost tests pass | run the full runtime suite; preserve `recordCost` ceiling and receipt tests |
| Stop rules | fake clock for wall-clock; loop with `maxIterations: 1`; each writes a card and exits 3 |
| Needs-human state | assert the order is `stopped` (option A) or `needs-human` (option B) and the card path is printed |
| Chain/redaction | `loom audit verify` over the new file; seeded secret absent from events and card |

## 9. Decisions (approved 2026-11-29)

1. **CostEvent fields:** approved Option A. Add optional `status` (`reserved`/`settled`/`released`), `reservationId` and `phase`; only settled events count as spend; exactly one terminal event per reservation. No separate object.
2. **Needs-human state:** approved option A. Reuse `stopped`, add `needsHuman: true` to the run record and audit line, and keep exit 3. Do not add a new order-status enum value.
3. **Iteration limit:** approved. `max-iterations` becomes the designed `stopped-iteration-limit` outcome, writes a card and exits 3 instead of 1.
4. **Storage:** approved `audit/cost-events.ndjson` with item 4 chain metadata outside the CostEvent. Do not wait for the RFC-2 envelope.
5. **Estimate default:** approved existing `LOOM_MAX_USD_PER_PHASE` (default 2 units), overridable with `LOOM_ESTIMATE_UNITS_PER_PHASE` for tests and tighter budgets. A missing or invalid value falls back to 2; zero or negative is a configuration error.
6. **Exception card:** approved runtime `x-ExceptionCard` sidecar next to the order. No new spec schema for the card.

## 10. Implementation sequence (one order, one PR)

1. **Spec change:** add the fields and conditional rules to `cost-event.schema.json`, update the one valid/invalid fixture pair, and document the additive fields. This is part of the item 5 PR, with the approval above.
2. **Runtime writer:** reservation/settlement/release append and accounting in the existing audit module; tests for duplicate settlement and settled-only sums.
3. **Engine plugin:** `phase:before` reservation, `phase:after` reconciliation, no-call refusal; estimate configuration.
4. **Stop rules and cards:** wall clock, no-progress, iteration outcome, card writer, run/CLI output, exit 3.
5. **Docs and inspection:** update cost docs, architecture "Today" notes, and the order acceptance record.

One order and one reviewable PR keeps the item 5 ceiling at 10 units. The spec diff is gated by the approval above; it is not a silent change.

## 11. Decision record

Approved 2026-11-29 for implementation. Item 6 stays blocked until the implementation is verified and merged, not merely because this RFC exists. The spec edit and runtime work are tracked by the item 5 implementation order.
