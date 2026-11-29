# Plan for ord_000016: verify the roadmap's open questions

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `016-verify-roadmap-open-questions.yaml`. Catalog item: write-adr. Loop: doc-quality. Placeholder budget units; nothing is billed.

## Status checks

- WIP (operations.yaml): totalInProgressOrders 3; plan 2, build 2, inspect 2, package 1, release 1. No order is in progress and no PR is open, so this is 1 of 3. Within limits.
- Dependencies: none. Item 0 is the first roadmap item; every later item depends on its facts.
- Ceiling: order costCeiling 3 overrides the write-adr catalog ceiling (2) and the default 15. Price 3, ceiling 3. The doc-quality loop caps one run at 1.5 units; expect two runs at most.
- Protected paths: `git status` is clean; no change under spec/, policy/, .github/, .claude/ or CODEOWNERS.

## Acceptance checks (restated)

- [x] C1 Five numbered entries, each with source URL + read date, or an explicit "could not verify". Manual read.
- [x] C2 Every claim in the new section is backed by that entry's source; registry dates and vendor docs are labelled as such. Manual read.
- [x] C3 The roadmap effect is explicit: item 7 may shrink (native `defer`), item 10 should keep `node:crypto`, item 9's promptfoo option has a Node-floor cost, item 3's sandbox-runtime licence is compatible. Manual read.
- [x] C4 `git diff --name-only main...` and `git status --short` list only `docs/engine-libraries.md`, this order file, `016-plan.md` and `orders/ledger.yaml`.
- [x] C5 `npm test` passes; the CI relative-link Python check passes; `git diff --check` is clean.
- [ ] C6 The PR template is complete and a human reviews the roadmap effects before item 1.

## Route

Plan -> build -> inspect -> package; no design station because this is docs only. Loop: doc-quality (plan, act, critique, improve). CatalogDetails write-adr: ceiling 2 overridden to 3, SLA 1 day overridden to 48 hours, warranty 14 days.

| Station | Work center | What happens |
|---|---|---|
| plan | planner | This file; branch created |
| build | builder | Read primary sources; append the section; no code |
| inspect | inspector (read-only) | C1 to C5, verdict, minimal fixes |
| package | release-packager | PR body, cost note, provenance |

## Files touched

- `docs/engine-libraries.md` (append one section)
- `factories/loom-core/orders/016-verify-roadmap-open-questions.yaml`
- `factories/loom-core/orders/016-plan.md`
- `factories/loom-core/orders/ledger.yaml` (add the order, state, actuals)

Not touched: spec/, policy/, .github/, CODEOWNERS, .claude/settings.json, runtime code. No dependency is added.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.3 | Read factory, schema, conventions, existing orders |
| build run 1 | 1.2 | Five questions, primary sources, concise section |
| inspect | 0.3 | Mechanical C1 to C5 plus a read |
| package and PR | 0.3 | PR template, cost note |
| Contingency | 0.4 | One source re-check |
| Total expected | 2.5 | Under the 3 ceiling, thin margin |

Stop rule: if build run 1 plus inspection reaches 2.5, pause before a rework run. Conversion of units to USD is uncalibrated (operations.yaml).

## Risks

1. Vendor docs move. Every entry is date-stamped; a later reader must re-check before relying on it.
2. The official docs say `defer` resumes through an Agent SDK wrapper and do not document a bare `claude -p --resume` workflow. Report the wrapper requirement and do not overclaim CLI resume.
3. "Bring-your-own key" in sigstore-js is ambiguous: verification accepts a key selector, signing is keyless. Separate the two.
4. The Cedar advisory is version-specific; quote the affected and fixed ranges rather than a general "safe" claim.
5. Scope creep: the roadmap effects could invite edits to docs/architecture-map.html. Do not edit it in this order; report the proposed changes for the founder.

## Ledger

Set ord_000016 to `ready` after this plan; move to `in-progress` when the build starts, `in-inspection` at PR time, and `accepted` only after a human merges.

## Inspection record (2026-11-29)

Self-inspection: this run had no separate inspector agent. The checks are mechanical and the human reviewer still has to accept the roadmap effects. Read-only; no edits in this pass.

| Check | Result | Evidence |
|---|---|---|
| C1 five entries with source and read date | PASS | Five `###` entries, each with `**Read:** 2026-11-29`; Q1 and Q3 also mark what could not be verified |
| C2 every claim sourced | PASS | Each bullet names its source; the verdicts and roadmap effects are labelled as judgement |
| C3 roadmap effect explicit | PASS | Item 7 shrink and session-persistence conflict, item 1 fail-closed settings, item 9 Node floor, item 10 no sigstore-js |
| C4 scope | PASS | `git status --short` lists only the doc, this plan, the order and the ledger |
| C5 tests and links | PASS | `npm test` 3/3 suites; relative-link check broken=0; `git diff --check` exit 0; factory instances 29 checked, 0 failures |
| C6 human review | PENDING | Buyer signoff in the PR; a human must approve the roadmap effects before item 1 |

Known gate note: `docs-lint` is non-blocking and this run did not enforce it. The file already had three H1 headings before this order; this order adds none.

**Verdict: ACCEPT for packaging, with buyer signoff pending.** No gate was weakened and no test was skipped.
