# Plan for ord_000029: Context Pack hygiene RFC (item 11, step 1)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `029-pack-hygiene-rfc.yaml`. Catalog item: `write-adr` (doc-only route). Placeholder budget units; nothing is billed.

## Scope decision

Item 11 is explicitly RFC-first: new Context Pack fields need maintainer approval before `spec/` changes. This order is the RFC and draft schemas only. It does not change `spec/`, does not change a policy, does not add a CI job and does not edit a pack.

Step 2 starts only after approval. It will add the fields, index, checks and ablation report. The prompt ceiling for all of item 11 is 10 units; this RFC order has a 3-unit ceiling and a separate implementation order will carry the rest.

## Status checks

- WIP (operations.yaml): 3 total. Orders 025, 026, 027 and 028 are accepted; no other order is in progress. This RFC is one in-progress order, within limit.
- Dependencies: item 9 (ord_000026, deterministic golden-set eval runner) is accepted. Item 8 (ord_000025, gate hardening) is accepted. RFC-7 can rely on `loom eval run` but must not pretend the current cases contain context-sensitive tests.
- Protected paths: no change under `spec/`, `factories/loom-core/policy/`, `factories/loom-core/context/`, `.github/`, CODEOWNERS or `.claude/settings.json` in this order.
- Ceiling: 3 units for the RFC. The item 11 implementation ceiling is 10 units total; the later order must show how the RFC work is counted.

## Why this stops at an RFC

`ContextPack` already has `owner`, `freshness.reviewedAt` and `freshness.maxAgeDays`, but it has no `reviewBy`, no hard expiry, no provenance object and no index. Adding fields to `spec/` and enforcing them in CI is a compatibility decision: a required field would break every existing pack, and a stale-check that fails tomorrow would stop the line without a migration plan.

The prompt also asks for an index, a diff lint, a contradiction check and a line-ablation report. Each has a different truth claim. A structural check can be deterministic; a semantic contradiction check needs a model or a human; an ablation report needs golden-set cases that actually depend on pack lines. The RFC must separate those instead of shipping a check that only looks convincing.

## Route

| Station | Work centre | What happens |
|---|---|---|
| plan | planner | This file; branch created |
| build | builder | RFC, draft extended ContextPack schema, draft ContextIndex schema, proposed decisions-index row; no code |
| inspect | inspector (read-only) | C1 to C6, verdict, minimal fixes |
| release | maintainer | Approve, revise or reject RFC-7 and the approval questions; no implementation yet |

No package station: this is a design record, not a shipped feature.

## Design summary (details in the RFC)

- **Fields:** `reviewBy` and `expiresAt` are UTC date-times; `reviewBy` is the review deadline and `expiresAt` is the hard stop. `provenance` carries `sourceOrder`, `runId` and at least one `evidence` link. All three are optional in the first schema version, so existing packs keep validating.
- **Migration:** a changed pack must add `reviewBy` and provenance. Existing packs derive a review deadline from `freshness.reviewedAt + maxAgeDays`; the fallback is visibly labelled. No mass rewrite in this order.
- **Index:** `factories/<factory>/context/index.yaml` is a short, deterministic list of packs (`id`, `path`, `version`, `summary`). It is metadata; pack bodies stay in their files and are read by reference. The index is sorted by id and is loaded at preflight.
- **Stale check:** `loom context check` fails when `expiresAt` or `reviewBy` is past, or when the fallback deadline is past. It does not delete anything. It also checks that every `billOfContext` pack has an index entry and a readable file.
- **Diff lint:** `loom context lint --base <ref>` checks only changed packs: owner, reviewBy, provenance, sources, one H1, unique headings, a line cap and no secret-looking material. It does not judge prose quality.
- **Contradiction check:** deterministic structural conflicts only: duplicate pack ids, index/file version mismatch, and the same source listed with incompatible sensitivity. Semantic contradictions remain a human diff review; no model judge and no automatic rewrite.
- **Ablation:** `loom context ablate` removes one pack line at a time and runs the item 9 golden set with an explicit pack-root override. It reports lines whose removal changes no result as `inert`; it is advisory, not a merge gate. The current cases are not context-sensitive, so the first report will be honest about `UNMEASURED` until context-sensitive cases are added in step 2.
- **PR-only writes:** no runtime command writes a pack. The policy proposal makes `factories/*/context/**` an ask, so an agent proposes a branch diff and a human merges it. That policy change needs separate approval.
- **No dependency:** no new package. The checks use Node, the existing YAML parser and the existing eval runner.

## Acceptance checks (restated)

- [x] C1 RFC has problem, goals, non-goals, options with trade-offs, recommended design, compatibility, threat analysis and approval questions.
- [x] C2 Extended ContextPack draft is valid JSON Schema 2020-12 and keeps all existing fields; new fields are optional; a complete example validates and a bad reviewBy fails.
- [x] C3 ContextIndex draft is valid JSON Schema 2020-12; entries are short, sorted by id, and reference pack bodies rather than copying them.
- [x] C4 Section 8 maps every item 11 step 2 acceptance condition to a planned test, including stale failure, inert-line report and PR-only change.
- [x] C5 Contradiction scope is bounded and the limits are explicit; no semantic model, no automatic deletion, no hidden write path.
- [x] C6 Diff is limited to the RFC, two draft schemas, order, plan, ledger and one proposed decisions-index row; protected paths untouched; tests, schema validation, links and `git diff --check` pass.
- [ ] C7 Maintainer approves RFC-7, the spec change and the policy change before implementation starts.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.3 | Read the pack schema, operations, eval runner and architecture notes |
| build RFC + schemas | 1.7 | Field design, index, stale/lint/contradiction/ablation scope |
| inspect | 0.3 | C1 to C6 plus Ajv checks |
| release note | 0.2 | PR body and approval questions |
| Contingency | 0.3 | One clarification pass |
| Total expected | 2.8 | Under the 3 ceiling |

Stop rule: if build plus inspection reaches 2.8, package the RFC as-is and report the gap rather than expand it.

## Risks

- **Field freeze.** `reviewBy`/`expiresAt`/`provenance` are optional in v1; a later required change needs a spec version bump and a migration order, not a silent tightening.
- **False freshness.** A date in frontmatter is self-declared. It prevents neglect, not a determined editor.
- **Contradiction overclaim.** The check finds structural conflicts only. Two packs can still contradict each other in prose; the RFC says a human must catch that.
- **Ablation mirage.** Removing a line from a pack that the golden set never reads proves nothing. The report must say `UNMEASURED`, not pass.
- **Policy scope.** Changing context writes to `ask` affects every factory; it is a separate approval, not a side effect of the RFC.
- **Index drift.** A hand-maintained index can lie. `loom context check` must compare it with the files and the order bills of context.

## Inspection record

Inspected 2026-11-30 by the implementing agent (self-inspection). RFC-7 is a proposal: implementation remains blocked on maintainer approval.

| Gate | Result | Evidence |
|---|---|---|
| C1 RFC shape | pass | `RFC-7-context-pack-hygiene.md` has problem, goals, non-goals, options A–E, recommended design, compatibility, threat table, acceptance map and seven approval questions. |
| C2 ContextPack draft | pass | Ajv 2020-12 compiles `context-pack.schema.draft.json`; the existing product-context frontmatter validates unchanged; the extended example validates; `reviewBy: "not-a-date"` is rejected. Existing required fields are unchanged. |
| C3 ContextIndex draft | pass | Ajv compiles `context-index.schema.draft.json`; its example validates; entries use `context/<id>.md` references and a 240-character summary cap; sorting is a runtime/lint check because JSON Schema cannot express array order. |
| C4 acceptance map | pass | Section 8 maps stale failure, derived fallback, inert/effect ablation, `UNMEASURED`, PR-only changes, index determinism, existing-pack compatibility, no dependency and full checks to planned tests. |
| C5 bounded contradiction check | pass | Section 5.3 limits it to duplicate ids, version mismatches and incompatible source sensitivity; semantic conflicts are `not-checked`; no automatic deletion, rewriting or model call. |
| C6 diff and checks | pass | Diff is RFC, two draft schemas, order, plan, ledger and one proposed decisions-index row. `npm test` 3/3; schema examples 11 schemas, 26 valid, 24 invalid; instances 42 checked, 5 skipped, 0 failures; relative links 0 broken; `git diff --check` clean. |
| C7 approval | pending | Questions 1–5 and 7 need maintainer approval before step 2; question 6 may become its own policy order and is needed before the release gate is claimed. |

### What is not verified

- No runtime command exists yet: `loom context check`, `lint` and `ablate` are designs, not code.
- No index file exists for loom-core, and no existing pack was migrated.
- No CI job or gate exists; `.github/` and `policy/gates.yaml` were deliberately untouched.
- The ablation report cannot be measured against the current golden set because no item 9 case reads a pack. The RFC labels that `UNMEASURED` instead of claiming a pass.
- Semantic contradiction detection and pack truthfulness are out of scope and need a human or a separately approved model-based advisory tool.

### Estimate (ESTIMATE)

Expected 2.8 units against the 3-unit ceiling: plan 0.3, build 1.7, inspect 0.3, release 0.2, contingency 0.3. Nothing is metered.