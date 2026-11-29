# Plan for ord_000015: Solo-maker mock screens, later-scope platform wireframe and the simulated expert panel review

Planner output. All costs are ESTIMATES (nothing measured). Order file: `015-solo-maker-mock-screens.yaml`. Catalog item: improve-docs. Loop: doc-quality. Placeholder budget units, nothing is billed.

Note: the drafting already happened in chat on 2026-11-29, before the order existed. Actual spend so far is UNKNOWN and is not in any estimate below. `actuals` stay null until the maintainer supplies a figure or an estimate from token use.

## Status checks

- WIP (operations.yaml wipLimits): totalInProgressOrders 3, plan 2, build 2, inspect 2, release 1. Orders with state in-progress in the ledger today: 0 (ord_000005 is `ready` but blocked on the founder guide and not started; ord_000008 and ord_000014 are `draft`; ord_000007 is `accepted`). Starting ord_000015 makes 1 of 3. Within limits.
- Dependencies: dependsOn [] so it can start. Gate 4 reads the ledger state of ord_000008 (draft), ord_000007 (accepted, PR #16) and ord_000014 (draft); the pages must say exactly that, not "in progress".
- Ceiling: order costCeiling 4 overrides the improve-docs catalog ceiling (1.5) and the default 15 (ceilingRule). Price 5 vs ceiling 4. The doc-quality loop cap is maxCostUsd 1.5 per run, 3 iterations, 45 minutes, so the order may use several runs; the order ceiling is what stop-the-line watches.
- Protected paths: `git diff --stat -- spec policy .github CODEOWNERS .claude/settings.json` shows `.claude/settings.json` modified (3 lines) in the working tree. It is not part of this order and must stay out of the PR, or gate 7 fails.
- Also unrelated and out of this order: `docs/positioning.md` (untracked). Gate 7 says it is not edited by this order, so keep it out of the commit.

## Acceptance checks (restated)

- [ ] G1 `docs/prd/PRD-001-mock-screens.html` and `docs/ux-platform-wireframe.html` open over localhost with no console errors and no horizontal overflow at 470 px. Needs a browser tool or a human.
- [ ] G2 Every link between mock screens resolves; main interactions work with real timing; an open diff panel is not wiped by the simulation; the browser check result is recorded in this file (section below).
- [ ] G3 Each page shows a scope note (first customer is the solo maker, journey A near-term, rest later); status chips mark every interface as built, ordered, designed, idea or example; no unbuilt interface has a working Connect button (manual read plus click test).
- [ ] G4 API catalog matches the built routes in `runtime/src/api/routes.ts` (health, factory, floor, orders, orders/:id, cost, wip, context-packs, needs, openapi.json under /api/v1); ord_000008, 007 and 014 described by real ledger state.
- [ ] G5 `docs/reviews/ux-mock-panel-review.md` says the six reviewers are role-played personas, lists fixed and not-fixed, has one H1 and no empty headings, invents no data about real products or users (`grep -c '^# '` equals 1).
- [ ] G6 Relative links in the new files resolve (link-check); docs-lint passes for the Markdown file.
- [ ] G7 `git diff --stat -- spec policy .github CODEOWNERS .claude/settings.json` is empty for the order's commit; `docs/positioning.md` and `docs/vision.md` are not edited.
- [ ] G8 Maintainer reviews the scope decision and the not-fixed list (buyerSignoff); PR template filled with a cost note.

## Route (catalogDetails: improve-docs)

route [plan, build, inspect, release], loop doc-quality, slaDays 1 (the order sets sla 48 hours), warrantyDays 0 in the catalog (the order sets 14 days, remedy rework).

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| build | builder | doc-quality run(s) | Check G1 to G7 against the drafted files, fix gaps, no new scope |
| inspect | inspector (read-only) | doc-quality critique | Scores the rubric (accurate, honest, scannable, linked, current; pass at 0.8), runs G1 to G7, verdict, cost note |
| release | maintainer | none | Reviews scope decision and not-fixed list, merges |

Loop caps (loops/doc-quality.yaml): 3 iterations, 1.5 units per run, 45 minutes per run; exit gates link-check and docs-lint; onFail escalate; a score that stalls two iterations means ask the maintainer for the missing fact.

Gap (same as ord_000010): the route has no package station, yet G8 needs a PR cost note. Proposal: builder writes the cost note. Question 3.

## Files touched

Already drafted and uncommitted in the working tree; builder may edit them (all under docs/**):
- `docs/prd/PRD-001-mock-screens.html` (about 97 KB)
- `docs/ux-platform-wireframe.html` (about 81 KB)
- `docs/reviews/ux-mock-panel-review.md` (about 4.5 KB)

Order bookkeeping: `factories/loom-core/orders/015-solo-maker-mock-screens.yaml`, `factories/loom-core/orders/ledger.yaml` (state, actuals after completion), `factories/loom-core/orders/015-plan.md`.

Not touched: spec/, policy/, .github/, CODEOWNERS, .claude/settings.json, docs/positioning.md, docs/vision.md. Planner edits only this file and the ord_000015 ledger state.

## Cost estimate (ESTIMATE, not measured) vs ceiling 4

Basis: the files exist, so the remaining work is verification and fixes. Rates come from ord_000010 (estimated 5.0 of 6, actual about 1.8 for plan, build and inspect, an estimate) and the doc-quality loop cap. Two roughly 90 KB HTML pages cost more to read than ord_000010's single page, so the estimate sits above the pure ratio of that actual. Not measured.

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.4 | This plan; about 8 files read, large pages not read in full |
| build run 1 | 0.9 | Reading both pages (about 45k tokens each time) plus fixes; below the 1.5 per-run cap |
| inspect | 1.0 | G1 to G7 including browser check of two pages and the routes comparison |
| cost note and PR text | 0.3 | |
| Subtotal | 2.6 | |
| Rework contingency (one more build run and re-inspect, shared page reads) | 0.9 | |
| Total expected | 3.5 | |
| Pessimistic (two rejected inspections, stop-the-line) | 4+ | would hit the ceiling |

Verdict: 3.5 expected vs ceiling 4, about 88 percent. Under the ceiling, thin margin. Chat drafting spend is unknown and excluded; if it is large, the real total could pass 4. Conversion of units to USD is uncalibrated (operations.yaml).

Stop rule: if build run 1 plus inspect exceeds 2.6 actual, pause and ask before a second rework loop.

## Re-scope options (if chat spend or a rejection pushes past 4)

- (a) Split the platform wireframe (`docs/ux-platform-wireframe.html`) into a follow-up order; ship the PRD mock screens and the review only. Largest saving, since it removes about 45 percent of the read cost.
- (b) Drop interaction timing checks (diff panel survives simulation) to a later order and accept layout-only checks for the wireframe.
- (c) Raise the ceiling by an explicit maintainer decision (an order edit, not a planner action).

## Risks

1. Unknown sunk cost: chat drafting spend is not recorded, so the ceiling check is incomplete.
2. Browser check (G1, G2) cannot be done by a read-only inspector without a browser tool or a human; 470 px, console and click-through may stay manual.
3. Scope bleed: `.claude/settings.json` (modified) and `docs/positioning.md` (untracked) sit in the same working tree; one PR per order, so stage by path.
4. Status accuracy (G4): ord_000007 is accepted but ord_000014 and ord_000008 are draft; the pages can drift from the ledger as it changes. Check the ledger on the day of inspection.
5. The panel review is simulated: personas are role-played, so it must not read as user research or cite real products or people (G5).
6. Interaction bugs (diff panel wiped by simulation) are only caught by a click test, not by reading source.
7. Pages are large (about 180 KB together); any read-in-full by build and inspect is the main cost driver.
8. Route has no package station (see Route).
9. Thin margin: two runs at the 1.5 cap alone would reach 3.0 before plan and inspect.

## Questions for the maintainer

1. Is a human browser check acceptable for G1 and G2, or is a browser tool available to the inspector?
2. Should `.claude/settings.json` and `docs/positioning.md` go into separate commits or orders (they must stay out of this PR)?
3. Add a package step, or let the builder write the PR cost note?
4. What is your estimate of chat spend so far, so `actuals` can be seeded (marked estimated)?
5. The review says what is not fixed: which of those do you want as follow-up orders versus accepted as later scope?

## Ledger

ord_000015 set to `ready` (estimate 3.5 is under ceiling 4).
