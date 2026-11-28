# Plan for ord_000010: Visual-first vision page, ADR-019 and D-011, and the Radar and competitor research

Planner output. All costs are ESTIMATES (nothing measured). Order file: `010-visual-first-vision-and-research.yaml`. Catalog item: write-adr. Loop: doc-quality. Placeholder budget units, nothing is billed.

Note: the drafting already happened in chat on 2026-11-28, before the order existed. Actual spend so far is UNKNOWN and is not in any estimate below. `actuals` stay null until the maintainer supplies a figure or an estimate from token use.

## Status checks

- WIP (operations.yaml wipLimits): totalInProgressOrders 3, plan 2, build 2, inspect 2, release 1. In progress today: 1 (ord_000001). Starting ord_000010 makes 2 of 3. Within limits.
- Dependencies: ord_000010 dependsOn [] so it can start. Nothing in the ledger depends on it.
- Ceiling: order costCeiling 6 overrides the write-adr catalog ceiling (2) and the default 15 (ceilingRule). Price 8 vs ceiling 6. Loop cap for doc-quality is maxCostUsd 1.5 per run, 3 iterations, 45 minutes, so the order needs several runs and the order ceiling is what stop-the-line watches.
- Protected paths: `git status` shows no change under spec/, policy/, .github/, .claude/ or CODEOWNERS today.
- Files present in the working tree (uncommitted): ADR-019, two files in docs/research/, docs/vision-visual-first.html, D-011 row in decisions-index.md.

## Acceptance checks (restated)

- [ ] C1 ADR-019 has Status, Context, Options, Decision, Consequences, Quality scenarios; says ADR-2 is unchanged; names what is not decided. Check with `grep -n '^## ' docs/adr/ADR-019-pictures-primary-files-truth.md` plus a read.
- [ ] C2 decisions-index.md has a D-011 row (id, date, status, decision, link) and the link resolves to ADR-019.
- [ ] C3 `ls docs/research/*.md | wc -l` is at most 2 new files; each insight has a source type and a confidence; a limits section exists; every number has a source or an "estimate" label (manual read).
- [ ] C4 The refinement proposal names, per change, the target file and whether it touches spec/, policy/ or .github/; it edits none of them.
- [ ] C5 Vision page: served over localhost, no console errors; simulation runs, steps, replays, and stops the line at a cost ceiling; no horizontal overflow at 470 px width. Needs a browser check (manual).
- [ ] C6 Competitor matrix: every cell traces to a page in the sources section and is marked documented, partial, or not found in pages read; Loom row marked designed, not built.
- [ ] C7 link-check and docs-lint pass: relative links resolve, one H1 per new Markdown file, no empty headings.
- [ ] C8 `git diff --stat -- spec policy .github CODEOWNERS .claude/settings.json` is empty.
- [ ] C9 Maintainer reviews ADR-019 and D-011; PR template filled with a cost note (buyerSignoff).

## Route (catalogDetails: write-adr)

route [plan, build, inspect, release], loop doc-quality, slaDays 1 (the order sets sla 48 hours), warrantyDays 14.

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| build | builder | doc-quality run(s) | Fix gaps found against C1 to C8; no new scope |
| inspect | inspector (read-only) | doc-quality critique | Runs C1 to C8, verdict, cost note |
| release | maintainer | none | Reviews ADR-019 and D-011, merges |

Gap: the write-adr route has no package station, yet C9 needs a PR cost note and the repo flow uses `/package-release` for changelog and provenance. Proposal: builder writes the cost note, or the maintainer adds package to the route. Question 3.

## Files touched

Already drafted (uncommitted), to be checked and possibly edited by builder, all under allowed scopes (docs/**, factories/loom-core/context/**):
- `docs/adr/ADR-019-pictures-primary-files-truth.md`
- `factories/loom-core/context/decisions-index.md` (D-011 row)
- `docs/research/radar-vol35-enterprise-context-and-harness.md`
- `docs/research/refinement-proposal-vision-architecture-ux-roadmap.md`
- `docs/vision-visual-first.html`

Planner/orders: `orders/ledger.yaml` (state, actuals after completion), `orders/010-plan.md`.

In the working tree but NOT in this order's outcome: `docs/prototype/control-tower.html`, `docs/prototype/control-tower.template.html`, `package.json`, `scripts/test-suite.sh`, `scripts/test/`, `orders/003-plan.md`. Keep them out of the ord_000010 PR (one order per PR). Question 2.

Not touched: spec/, policy/, .github/, CODEOWNERS, .claude/settings.json. Any proposal in the refinement document that needs them stays a proposal needing human approval.

## Cost estimate (ESTIMATE, not measured) vs ceiling 6

Basis: documents already exist, so the remaining work is verification and fixes. The rates come from the 001 plan and the doc-quality loop cap, not from measurement.

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | This plan; about 15 files read |
| build run 1 | 1.5 | Fixing gaps in 5 files; below the 1.5 per-run cap only if disciplined |
| inspect | 1.0 | Runs C1 to C8 including a browser check of the page |
| cost note and PR text | 0.5 | |
| Subtotal | 3.5 | |
| Rework contingency (one more build run plus re-inspect) | 1.5 | |
| Total expected | 5.0 | |
| Pessimistic (two rejected inspections, stop-the-line) | 6+ | would hit the ceiling |

Verdict: 5.0 expected vs ceiling 6, about 83 percent. Under the ceiling, with thin margin. Spend before the order existed (chat drafting) is unknown and excluded; if it is large, the real total could pass 6. Conversion of units to USD is uncalibrated (operations.yaml).

Stop rule: if build run 1 plus inspect exceeds 3.5 actual, pause and ask before a second rework loop.

If the maintainer reports chat drafting cost pushes the total over 6, re-scope options: (a) move the vision page into a follow-up order and ship ADR, D-011 and research only; (b) merge the two research files into one; (c) raise the order ceiling by an explicit maintainer decision.

## Risks

1. Unknown sunk cost: drafting spend is not recorded, so the ceiling check is incomplete.
2. Browser check (C5) cannot be done by a read-only inspector without a browser tool or a human; the 470 px and console checks may stay manual.
3. Research claims (competitor matrix, Radar items) were drafted from pages read in chat; the inspector cannot verify sources without refetching. Treat a spot check of a sample as the practical limit and say so.
4. Scope bleed: unrelated modified files in the tree could land in the same PR.
5. Refinement proposal may propose spec/ or policy/ changes; reviewers must confirm it edits none.
6. ADR-019 and D-011 are decisions: agents write the draft, only the maintainer accepts. D-011 shows status accepted in the index; confirm that is intended before merge. Question 1.
7. route has no package station (see Route).
8. Thin margin: two doc-quality runs at the 1.5 cap plus plan and inspect approach the ceiling.

## Questions for the maintainer

1. D-011 is marked `accepted` in decisions-index.md and the ADR status may say the same. Accept now, or mark proposed until you review?
2. Should the unrelated modified files (prototype, package.json, scripts/test*) go into separate orders or commits?
3. Add a package step, or let the builder write the PR cost note?
4. What is your estimate of chat spend so far, so `actuals` can be seeded (marked estimated)?
5. Is a human browser check acceptable for C5?

## Ledger

ord_000010 set to `ready` (estimate 5.0 is under ceiling 6).

## Cost note (draft, ESTIMATE)

All figures are estimates from token use, not measurements. No exact usage was available to the builder.

- Chat drafting before the order existed (research, vision page, ADR, D-011): spend UNKNOWN. Not included below. The maintainer should supply a figure (Question 4).
- Build run 1 (this ACT pass: read of about 10 files, mechanical checks C1 to C4, C6 to C8, small edits to 4 files): about 0.7 units (estimate), under the 1.5 per-run cap.
- Running total counted so far: plan 0.5 plus build run 1 0.7 = about 1.2 units vs ceiling 6 (estimate; excludes chat drafting). Stop rule threshold (3.5 for build plus inspect) not reached.
- Still to spend: inspect (about 1.0, estimate) and PR text (about 0.5, estimate).
- Units to USD is uncalibrated (operations.yaml). `actuals` in the order and ledger stay null until the maintainer confirms.

## C5 browser check (run by Claude over localhost, 470 px viewport)

- No console errors. Page scrollWidth equals viewport width (470), so no horizontal overflow.
- Simulation plays, replay slider jumps to an earlier hour, and the line stops at the cost ceiling ("STOPPED: ceiling") with Resume shown.
- Not tested: desktop-width layout by eye, other browsers, screen reader. The maintainer should still look at it.

## C5 browser check (run by Claude over localhost, 470 px viewport)

- No console errors. Page scrollWidth equals the viewport width (470), so there is no horizontal overflow.
- The simulation plays, the replay slider jumps to an earlier hour, and the line stops at the cost ceiling ("STOPPED: ceiling") with Resume shown.
- Not tested: desktop layout by eye, other browsers, screen reader. The maintainer should still look at the page.

## Close-out (estimate)

- PR #2 merged 2026-11-28. ledger state set to accepted; `actuals` recorded as about 1.8 of 6 units (plan 0.5, build 0.7, inspect 0.6), one loop iteration. This is an estimate and excludes the chat drafting before the order existed, which was not recorded.
- Open: ADR-019 and D-011 are marked accepted while the ADR calls itself a draft awaiting review; the two research files could be merged (R-017); the page loads Google Fonts from an external host.
