# Readiness: product and experience

Expert: product and experience-readiness. Question: can Loom start shipping Loom capabilities using Loom itself? Evidence is the repo as of 2026-11-28 (3 commits).

## 1. Verdict: Conditional go

Start dogfooding the engineering loop (orders 001 to 003 already exist). Do not commit any roadmap item beyond M3 as a product promise until the conditions below are met. The design is rich; the product definition is not. There is no PRD, no real research, and no trace IDs anywhere outside the templates.

Conditions, all achievable in two weeks:
1. Write PRD-001 (Lite-mode maker flow plus cost per order) from the template before any order builds it.
2. Run the minimum real research in section 5 and relabel the research stage evidence as real vs simulated.
3. Add persona-level experience criteria to M2, M3 and M5 exit criteria.
4. Lead the public message with cost per accepted outcome, not the factory OS.

## 2. Scores (1 to 5)

| Dimension | Score | Evidence |
|---|---|---|
| Research grounding | 1.5 | `docs/experience/lifecycle.md` admits "no interviews". Five reviews are simulated; synthesis says two reviewers ran no web research. The blueprint is public search only and says "Run the persona interviews" is still next. |
| PRD readiness | 1 | `lifecycle.md` lists PRD as "Missing. None written yet". `grep` finds no `R-`/`P-` IDs in any doc except the template placeholders. |
| Experience briefs | 3.5 | All five follow a strong template (moments, feeling, vocabulary, measures with targets, test tasks). Maker brief is concrete. But every target is a hypothesis, and measures reference "Task 1 in ux.md" that need a runtime nobody can test. |
| Visual-first compliance | 2.5 | `ux.md` and `ux-wireframes.html` are genuinely visual (six screens, Example badges). But `README.md`, `vision.md`, the briefs and roadmap open with prose or tables, not a picture; the briefs have no storyboard. The visual PRD/ARD templates require a first-screen picture, yet no instance exists. |
| Positioning focus | 2 | README pitch is still "open factory OS... supply chain from order to warranty" with 13 steps. Synthesis item 8 ("trim the headline") is recommended but not applied. |
| Roadmap alignment to experience | 2 | `roadmap.md` milestones M0-M10 have testable exit criteria but none carry a persona-level experience criterion (no time-to-first-accepted-outcome, SEQ, task success). Briefs say "gate each milestone on success measures" but the roadmap and `backlog.md` (60 items) do not reference briefs, moments or Lite mode at all. Roadmap still puts the control tower (M6) and adapters ahead of Lite mode, which no milestone owns. |

## 3. Findings

| ID | Sev | File | Issue | Fix |
|---|---|---|---|---|
| PX-01 | High | docs/experience/lifecycle.md | No PRD for any capability, including the named first one (Lite mode). Requirements cannot trace to research. | Write PRD-001 now from `docs/templates/visual-prd.md`, with R-IDs pointing at the interview notes. |
| PX-02 | High | docs/reviews/synthesis.md | All research is simulated; the roadmap's own premise (solo makers and small firms feel cost pain first) is unvalidated. Briefs say "confirm in interviews" in 5 places. | Run section 5 plan. Tag each brief claim S (simulated) or R (real) with a count. |
| PX-03 | High | docs/roadmap.md, docs/backlog.md | No milestone exit has a persona experience criterion; no backlog item cites a brief moment. Lite mode (central to synthesis item 3) has no backlog ID. | Add an "Experience exit" column to M2, M3, M5, M6; add Lite mode and cost-evidence report items with brief moment references. |
| PX-04 | High | README.md, docs/vision.md | Headline oversells the supply chain; 4 of 5 simulated reviewers said Watch, one said Pilot, and called commissioning, marketplace, scorecards fluff. | Replace the first screen with a one-picture message on cost per accepted outcome; move the supply chain below the fold. |
| PX-05 | Med | docs/experience/*.md | Briefs lack a storyboard or picture; they open with text. Violates "if it cannot be drawn". | Add one journey storyboard (Mermaid or wireframe link) at the top of each brief, starting with 03-maker. |
| PX-06 | Med | docs/experience/03-maker.md | Targets (4 hours P50, SEQ 5.5) have no baseline or measurement path; "4 hours" to first accepted outcome conflicts with the "Lite mode three minutes" install story and the runtime does not exist. | Define the paper/clickable prototype test now with 5 makers; measure with Claude Code alone as the baseline. |
| PX-07 | Med | docs/readiness (none) / ux-wireframes.html | The only prototype is six screens, untested, none of them the Lite flow (`loom init` to accept). | Prototype the CLI transcript plus order-detail cost screen; test before build. |
| PX-08 | Med | factories/loom-core/context/definition-of-done.md | DoD has no experience criterion, no trace-ID check, no visual artifact check, though lifecycle.md says to add them. Also quality score 0.0, owner `@TODO-founder`. | Add three DoD items: visual artifact reviewed, trace IDs resolve, experience criterion tested. Assign an owner. |
| PX-09 | Med | factories/loom-core/orders/ | The three existing orders (spec publish, `loom validate`, control tower) serve contributors, not the maker moments; none cites a PRD or brief. | Add orders for the three capabilities below; make each cite PRD and requirement IDs. |
| PX-10 | Low | docs/ux-wireframes.html | Wireframes use illustrative numbers (marked Example); no trace ID or brief reference on screens. | Add a "Moment: Brief 03 / First order" tag per screen. |
| PX-11 | Low | docs/reconciliation.md | Open conflicts awaiting a human decision are not linked from the experience README. | Link them and resolve the vocabulary conflicts before Lite mode copy is fixed. |

## 4. Recommended first three capabilities

Chosen by experience value for solo makers and small services firms, not by architecture order. All three serve one story: "what did this agent result cost, and can I prove it was accepted?"

**C1. Lite-mode order with acceptance check (Maker; moments First order and Accept).** PRD summary: A solo maker or small-firm developer cannot tell whether an agent's output met a stated check or what it cost, because Claude Code sessions leave no order, test or ledger. Provide `loom init` plus `loom order new/run/accept` in a single-order mode that uses three nouns (order, context, cost), writes plain files under `.loom/`, and records an acceptance check a stranger can run. Success: 5 of 5 test makers reach a first accepted order unaided, P50 under 60 minutes in the first build (the 4-hour target is for the full journey). Real research would confirm: that makers will write the check at all, and that they prefer it to a PR plus tests.

**C2. Cost per accepted outcome report (Strategic and Maker; moments Cost shown and Cost question).** PRD summary: A boutique-agency owner or maker cannot say what an accepted result cost, including human minutes, because usage dashboards show spend but not outcomes. Capture Claude Code token cost per order, add human minutes, and produce a one-page report of cost against ceiling per order and per client, exportable as CSV. Success: reconciles within 5% of provider invoices on 20 orders (roadmap M5), and 3 of 5 firms say they would use it in a client conversation. Real research would confirm: whether cost evidence alone changes behaviour, which the synthesis names as the failure signal.

**C3. Context Pack score with a suggested fix (Maker; moments Teach it and Reuse).** PRD summary: A maker re-explains how they build in every session because context lives in chat. Score the CLAUDE.md and context files already in the repo, propose one concrete diff, and let the user approve it so the next order starts better. Success: score shown in 5 minutes; user accepts at least one suggested diff in 3 of 5 sessions. Real research would confirm: that makers value it unprompted, and whether a score or a diff is the hook. Defer the `web-product-studio` template to the next tier, since it is the one Pilot signal but needs C1 and C2 first.

## 5. Minimum real research plan (2 weeks)

Goal: validate or kill the premise that cost and acceptance evidence is a pain worth a new tool, before committing M5 and beyond.

- **Who, 12 people:** 5 solo makers who use Claude Code or Cursor weekly (including 2 non-engineer domain experts); 4 owners or leads of 5 to 25 person services firms or studios running fixed-bid work; 3 skeptics who say they would use GitHub plus Claude Code as it is. Recruit from the roadmap's own channels (CLAUDE.md publishers, maker forums) and 15 outreach conversations per week.
- **How:** 30-minute interviews, plus 5 of the 12 do a 20-minute paper or clickable walk-through of the Lite flow and the cost report. No supply-chain material shown.
- **Ask:** the last agent-built thing they shipped, what it cost, how they knew it was done, what they do when a client asks for an AI discount, what they would pay or change to get a cost-per-outcome number. Do not pitch.
- **Record:** notes as `R-nnn` insights with source count and confidence; unresolved items as `ux-research` issues.
- **Decision rules:** continue if at least 6 of 12 describe a recent unmeasured cost or acceptance pain and 2 firms agree to a pilot. Stop and reposition if most say "I would use Claude Code and GitHub as they are". Note that 12 interviews fall short of the blueprint's own 5 to 8 per persona, so treat results as directional.

## 6. Positioning and first public message

The vision is still ahead of the evidence. Suggested first message, one sentence and one picture: "Know what each agent-built result cost, and prove it passed your check." Show a single order card (cost against ceiling, acceptance state, provenance). Say plainly that it is pre-alpha, that the runtime does not exist, and that research is being run. The factory OS, supply chain and marketplace remain the long-term model; they should not appear on the first screen.

## 7. Dogfooding risks

- Contributors are engineers, so Loom-on-Loom tests the Contributor path, not the maker path. A passing dogfood loop will not show Lite-mode usability. Pair every internal order with a non-contributor walkthrough.
- Everything is manual until the runtime exists, so cost and gate data is hand-entered and "first-pass yield" will look better than reality. Mark manual fields clearly in the ledger.
- One person fills founder, spec, and runtime roles; reviewing your own PRD and acceptance tests defeats the independent inspector. Name a second human reviewer.
- Agent-written PRDs and research risk laundering simulation as evidence. Require R-IDs to link to a real interview file, and fail review if one links only to `docs/reviews/`.
- Vocabulary drift: contributors will use factory, station and loop terms in issues, leaking them into Lite-mode copy. Enforce the three-noun rule in review.
