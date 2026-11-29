# Plan for ord_000021: pre-spend budget RFC (item 5, approval gate)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `021-pre-spend-budget-rfc.yaml`. Catalog item: `write-adr` (doc-only route). Placeholder budget units; nothing is billed.

## Status checks

- WIP (operations.yaml): 3 total, plan 2, build 2, inspect 2, package 1. ord_000020 is accepted; no other order is in progress. This RFC is 1 of 3, within limit.
- Dependencies: item 4 (ord_000020) is accepted; item 5 depends on it. Items 6 and later depend on item 5, so they stay blocked until this RFC is approved and implemented.
- Ceiling: order ceiling 3 overrides the write-adr catalog ceiling 2. This is deliberately the RFC scope, not the item 5 implementation ceiling of 10. A later implementation order needs its own 10-unit quote.
- Protected paths: no change under `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS or `.claude/settings.json`.

## Why this stops at an RFC

Item 5 asks for a reservation **before** an agent call and a reconciliation **after** it, both recorded as cost events. `spec/schemas/cost-event.schema.json` has no reservation, settlement, hold id, phase or needs-human state, and it sets `additionalProperties: false`. Adding those fields changes the spec. The prompt says: if cost events need new spec objects, write the RFC draft and stop for approval; do not edit `spec/`.

Exception cards also imply a needs-human state. The ledger can gain a state without a schema, but the OutcomeOrder `status` enum cannot; that is a second spec decision. The RFC therefore covers both and asks for one decision.

No runtime code is written in this order. A prototype before approval would either bake in an unapproved CostEvent shape or add a second cost ledger that drifts from the spec.

## Acceptance checks (restated)

- [ ] C1 RFC has problem, goals, options with trade-offs, recommended design, compatibility, security limits and approval questions.
- [ ] C2 The proposed CostEvent fields and exception-card shape are explicit; no `spec/` edit is made.
- [ ] C3 Every item 5 acceptance condition maps to a planned test, including no agent invocation when the reservation would exceed the ceiling, a repeated failing assertion stopping with a card, and both reservation and reconciliation appearing as cost events.
- [ ] C4 Diff is limited to the RFC, order, plan, ledger and decisions index; protected paths untouched.
- [ ] C5 `npm test`, `npm run validate`, markdown links and `git diff --check` pass.
- [ ] C6 Maintainer approves the RFC before implementation starts.

## Route

| Station | Work center | What happens |
|---|---|---|
| plan | planner | This file; branch created |
| build | builder | Write the RFC and the decisions-index proposal; no code |
| inspect | inspector (read-only) | C1 to C5, verdict, minimal fixes |
| release | maintainer | C6: approve, revise or reject the RFC; no implementation yet |

No package station: this is an RFC, not a shipped feature. The PR stays unmerged until the approval decision, because merging it as an accepted design would bypass C6.

## Files touched

- `docs/rfcs/RFC-4-pre-spend-budget.md` (new)
- `factories/loom-core/orders/021-pre-spend-budget-rfc.yaml`
- `factories/loom-core/orders/021-plan.md`
- `factories/loom-core/orders/ledger.yaml` (add ord_000021, state stopped pending approval, actuals)
- `factories/loom-core/context/decisions-index.md` (one **proposed** D-012 row; not accepted)

Not touched: spec/, factories/loom-core/policy/, .github/, CODEOWNERS, .claude/settings.json, runtime code. No dependency is added.

## Design summary (details in the RFC)

- Extend `CostEvent` additively with `status` (`reserved`/`settled`/`released`), `reservationId` and `phase`; old events without `status` count as settled. A reservation is held but not spent; only settled events count toward cost.
- Reserve an estimated per-phase cost before the agent call. Refuse and stop as `stopped-budget-reservation` when the estimate plus held reservations would exceed the order ceiling; the executor is not called.
- Reconcile after the call: append a settled event with the actual and the reservation id, update ledger actuals once, and release the unused hold.
- Stop rules: existing `maxIterations`, existing loop `maxWallMinutes`, no-progress (same failing gate and normalized evidence twice), and reservation refusal. A stop is a recorded outcome, not an exception; existing needs-human exit 3 stays.
- Exception card next to the order with failing gate, attempt, cost, budget left, rule and suggested next action; redacted and self-hashed with the item 4 module.
- A needs-human state for the order; the RFC asks whether to add `needs-human` or reuse `stopped`.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.3 | Read spec, engine, cost tests and item 5 prompt |
| build RFC | 1.0 | Design options, protocol, compatibility, test map |
| inspect | 0.2 | Mechanical C1 to C5 plus a read |
| release note | 0.2 | PR body and approval questions |
| Contingency | 0.3 | One clarification pass |
| Total expected | 2.0 | Under the 3 ceiling |

Stop rule: if build plus inspection reaches 2.5, package the RFC as-is and report the gap rather than expand it.

## Risks

1. **Over-design.** The RFC could become the implementation. Keep it a decision document; no code, no schema.
2. **Double counting.** If reservations counted as spend, cost per outcome would inflate. The RFC makes settled-only accounting explicit and tests it.
3. **Crash window.** A reservation without a settlement is an unsafe state. The RFC surfaces it to a human instead of silently re-running; item 6 owns resume.
4. **State churn.** Adding `needs-human` changes the order enum and existing exit expectations. The RFC asks for a decision and does not assume one.
5. **False confidence in estimates.** The reservation is an estimate, not a meter. The RFC labels it and keeps provider usage as the source of truth.
6. **Scope creep into item 6.** Journaling and idempotent resume are out of scope; the RFC names the interface only.

## Ledger

Add ord_000021 in `stopped` with a note that the RFC is open for approval; no implementation. On approval, create a new implementation order with the item 5 ceiling; do not flip this order to accepted as if the feature shipped.

## Inspection record

Inspected 2026-11-29. Verdict: **PASS; C6 approved.** The maintainer said "proceed" on 2026-11-29, accepting the six RFC decisions. No spec, policy, runtime or CI file changed in this RFC order.

| Check | Command | Result |
|---|---|---|
| C1/C2 RFC completeness and explicit gaps | read `docs/rfcs/RFC-4-pre-spend-budget.md` | PASS: problem, options, recommended design, compatibility, security, six approval questions, test map, no spec edit |
| C3 acceptance mapping | read section 8 | PASS: no-invocation, repeated-assertion stop, two cost events, existing cost tests, stop rules, needs-human, chain/redaction |
| C4 scope | `git diff --stat` and `git status --short` | PASS: RFC, order, plan, ledger and one proposed decisions row; protected paths untouched |
| Root tests | `npm test` | PASS: 3 suites, 13 journey checks, 0 failed |
| Runtime tests | `npm test -w runtime` | PASS: 25 files, 350 tests, 0 failed (existing cost tests included) |
| Typecheck / lint | `npm run typecheck -w runtime`, `npm run lint -w runtime` | PASS, no output errors |
| Factory schemas | `node spec/validate.mjs --instances factories/loom-core` | PASS: 34 checked, 4 skipped x- kinds, 0 failures |
| Relative links | CI's Python link check | PASS: 304 checked, 0 broken |
| Whitespace | `git diff --check` | PASS |

Cost used: **2.0 units (ESTIMATE)**, one iteration, under the 3-unit RFC ceiling. Nothing is measured or billed.

Residual risk: the RFC recommends reusing `stopped` rather than adding a state, because that keeps the existing exit 3 and avoids a second spec change. If the maintainer requires the literal `needs-human` state, that is approval question 2 and changes the estimate. No implementation starts until C6 is answered.
