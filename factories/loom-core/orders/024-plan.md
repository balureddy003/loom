# Plan for ord_000024: deferred approvals RFC (item 7, approval gate)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `024-deferred-approvals-rfc.yaml`. Catalog item: `write-adr` (doc-only route). Placeholder budget units; nothing is billed.

## Scope decision

Item 0 confirmed that Claude Code has a native `defer` permission decision and `claude -p --resume`, but could not verify the exact JSON output or session-id handling without a live deferred run. The maintainer chose the shrunken scope by replying "proceed" to the three options on 2026-11-30:

- use native defer for pause and resume; do **not** build a custom pause-and-queue engine;
- keep the custom layer where native defer does not help: an approval object bound to the exact tool input, expiry, a different human decider and file-backed evidence;
- still require an RFC and a draft Approval schema because item 7 is a spec change.

This order is the RFC only. It is not approval of the design and it does not implement step 2.

## Status checks

- WIP (operations.yaml): 3 total, plan 2, build 2, inspect 2, package 1. All earlier orders are accepted; no other order is in progress. This RFC is 1 of 3, within limit.
- Dependencies: item 1 (ord_000017, PR #40) and item 6 (ord_000023, PR #49) are accepted. Item 0 is recorded in `docs/engine-libraries.md`.
- Ceiling: order ceiling 3 overrides the write-adr catalog ceiling 2. This is deliberately the RFC scope; the item 7 implementation ceiling is 12, not this order.
- Protected paths: no change under `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS or `.claude/settings.json`.

## Why this stops at an RFC

An approval that a hook can trust must be a portable object with an id, an exact-input hash, an expiry, a decision and a decider. `spec/` has no such object, and `spec/` changes need human approval. The prompt says step 1 is the RFC and a proposed JSON Schema as drafts, and step 2 starts only after approval. Writing runtime code first would either hard-code an unapproved object or create a second approval store that drifts from the spec.

There is also a fact gap: item 0 documented native defer but could not verify the deferred JSON shape, session id or whether hooks re-fire on resume. The RFC proposes a probe as implementation gate 0, before any runtime change.

## Route

| Station | Work centre | What happens |
|---|---|---|
| plan | planner | This file; branch created |
| build | builder | RFC, draft schema, proposed decisions-index row; no code |
| inspect | inspector (read-only) | C1 to C5, verdict, minimal fixes |
| release | maintainer | C6: approve, revise or reject RFC-5; no implementation yet |

No package station: this is an RFC, not a shipped feature. The PR is a draft design record, not an accepted feature.

## Files touched

- `docs/rfcs/RFC-5-deferred-approvals.md` (new)
- `docs/rfcs/approval.schema.draft.json` (new, outside spec/)
- `factories/loom-core/orders/024-deferred-approvals-rfc.yaml` (new)
- `factories/loom-core/orders/024-plan.md` (new)
- `factories/loom-core/orders/ledger.yaml` (one row)
- `factories/loom-core/context/decisions-index.md` (one **proposed** D-013 row)

Not touched: `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS, `.claude/settings.json`, runtime code. No dependency is added.

## Design summary (details in the RFC)

- The hook keeps the policy result as the outer boundary: `deny` always wins; `allow` stays allow; `ask` becomes a deferred request, never an allow.
- On ask, the hook writes `factories/<factory>/approvals/pending/<id>.yaml` and returns `permissionDecision: "defer"`. The run records a deferred step, writes no other tool call, and exits 3 with the order stopped.
- The approval binds the exact tool input by `inputHash = sha256(canonicalJson(tool_input))`, plus tool name, action, normalized target, order, factory, run id and session id. Changed input is not covered.
- `loom approvals list|approve|deny` validates the file, refuses a decider equal to `requestedBy`, and writes an immutable decided file plus an audit line. `loom resume <order> --session <id>` reuses Claude's own `--resume`, not a custom replay of the deferred call.
- The approval is one-shot and time-boxed: a used marker is created atomically before the hook allows; expiry is checked at decision time and again at resume. Expired, denied or used approvals are refused before any tool call.
- The session transcript has to be persisted for native resume. The adapter must stop passing `--no-session-persistence`, point `CLAUDE_CONFIG_DIR` at a protected runtime directory and document retention; the RFC asks the maintainer to accept that disk-write and privacy cost.
- Journal: a new runtime `x-StepDeferred` marker at the same step position distinguishes a known defer from an intent with no result. Item 6's `resume-unsafe` path must not treat a defer as a lost call.

## Acceptance checks (restated)

- [x] C1 RFC has problem, goals, options with trade-offs, recommended design, compatibility, threat analysis and approval questions.
- [x] C2 Draft Approval schema has the required fields and conditional decision/decider rules; no spec/ edit.
- [x] C3 Every item 7 acceptance condition maps to a planned test.
- [x] C4 Item 0 native-defer facts and the remaining probe are explicit; scope shrink is recorded.
- [x] C5 Diff is limited to the RFC, schema draft, order, plan, ledger and decisions index; protected paths untouched; tests and links pass.
- [ ] C6 Maintainer approves RFC-5 before implementation starts.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.3 | Read item 0, item 1 hook, item 6 journal/resume and the RFC-4 format |
| build RFC + schema | 1.4 | Design options, threat analysis, test map and conditional schema |
| inspect | 0.2 | Mechanical C1 to C5 plus a read |
| release note | 0.2 | PR body and approval questions |
| Contingency | 0.4 | One clarification pass |
| Total expected | 2.5 | Under the 3 ceiling |

Stop rule: if build plus inspection reaches 2.8, package the RFC as-is and report the gap rather than expand it.

## Risks

1. **Native defer is documented but not probed here.** The output shape, session id and hook re-entry on resume are unverified. The RFC makes a live probe gate 0 and does not claim the feature works.
2. **Approval theater.** A hash alone is not reviewable. The RFC asks whether to store a redacted input preview, and requires the CLI to show the exact target and every redacted field.
3. **Self-approval.** `requestedBy` and `decider` are local names, not cryptographic identities. The RFC enforces difference in code but states plainly that a local operator can edit files; stronger identity is a later item.
4. **Session transcript leakage.** Persisting Claude sessions writes conversation data to disk. The RFC proposes a protected runtime directory and a retention choice; this is an approval question.
5. **TOCTOU.** The hash binds the input, but a symlink or file can change between approval and execution. The harness still evaluates the real path at execution; the approval never overrides a deny.
6. **Race.** Two resumes could race for one approval. The one-shot `wx` marker makes one win; item 6 still has no cross-process resume lock.
7. **Single-call limit.** Native defer is documented only for a turn with one tool call. The engine prompts for one call at a time, but a model can still emit two; if it does, the design must fail closed and report rather than invent a queue. Gate 0 must prove this case.
8. **Scope creep.** Gate-hardening, signed receipts and a full identity system stay out; each is a later order.

## Ledger

Add ord_000024 as `in-inspection` while RFC-5 awaits the maintainer's decision. On approval, create a separate implementation order with the item 7 ceiling; do not flip this order to accepted as if the feature shipped. After the RFC decision, a housekeeping PR records the outcome.

## Inspection record

- **Date:** 2026-11-30
- **Inspector:** self-inspection (RFC-only, read-only review of C1 to C5).
- **Verdict:** pass within the RFC scope. C6 remains blocked: this is a draft for the maintainer, not an approved design.

### Evidence

| Check | Command / evidence | Result |
|---|---|---|
| Root suite | `npm test` | PASS: 3 suites; kit 58, schema 22/22 valid and 20/20 invalid, journey 13 |
| Spec schemas | `npm run validate` | PASS: 9 schemas, embedded examples OK |
| Factory instances | `node spec/validate.mjs --instances factories/loom-core` | PASS: 37 checked, 4 skipped `x-` kinds, 0 failures |
| Draft schema | Ajv 2020-12 compile plus pending/approved/bad samples | PASS: pending and approved valid; null decider on approved rejected |
| Relative links | Python markdown link check | PASS: 306 checked, 0 broken |
| Whitespace | `git diff --check` | PASS |

### Acceptance checks

- C1 to C5 pass (see above).
- C6 is not passed: no implementation, no `spec/` edit and no runtime change is allowed until the maintainer answers the eight approval questions.

### Deviations and limits

- The draft schema is under `docs/rfcs/`, not `spec/`; `npm run validate` does not load it. It was compiled directly with Ajv and exercised with three samples.
- Native defer is documented but not probed here. The exact JSON shape, session id and hook re-entry on resume remain gate 0 of the implementation order.
- The proposed CLI uses `loom resume --session <id>` rather than a literal `--resume` flag, because the command name already collides. This is approval question 7.
- Approvals are proposed under `factories/<factory>/approvals/`, outside the agent-writable `orders/**` path. This is a security requirement and a decision the maintainer can reject.
- No exception card is proposed for the expected approval wait; the pending approval and run record are the artifacts. This is approval question 8.
- Cost is **2.5 units, ESTIMATE**, one iteration, under the 3-unit RFC ceiling. Nothing is measured or billed.
