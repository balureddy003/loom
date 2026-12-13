# Loom UX

Try the [configurable workbench prototype](prototype/factory-e2e.html) for software delivery and customer onboarding.

Status: draft for panel review. Companion: `docs/ux-wireframes.html` (clickable low-fidelity screens). All numbers in examples are illustrative.

The surface inventory below assumes the control model in [design.md](design.md): four zones, exception-driven attention, and one evidence graph projected for makers, buyers and enterprises. The visual argument is in [whitepapers/](whitepapers/README.md).

## 1. Principles

1. **Visual first, text second.** Every screen answers its question in one glance (a shape, a color, a bar) before it asks the user to read. A table is the fallback, never the headline.
2. **The factory floor is the metaphor, used literally.** Orders are work orders, agents run at stations, a failing loop pulls the andon cord (stop-the-line). We do not decorate with factory art; we borrow the mental model so a non-engineer can read the screen.
3. **One primitive to enter.** Nobody must learn the whole model up front. Founders enter through an Outcome Order, domain experts through a Meeting Template, platform leads through a Context Pack, finance through Economics. Every other primitive is discovered from the one you started with.
4. **Progressive disclosure.** Three depths: Glance (status and one number), Inspect (data and provenance), Operate (edit policy, rerun, override). Depth is always one click away and never required to complete the happy path.
5. **Files are the truth, UI is a lens.** The local web UI renders plain files in `.loom/`. Anything the UI does can be done in the CLI and by hand-editing a file; every screen shows the file path and the equivalent command.
6. **Cost and acceptance are never hidden.** Wherever an order appears, so do its cost against ceiling and its acceptance state.
7. **Calm by default, loud on exception.** Healthy things are quiet (muted). Only breaches, stops, and decisions use saturated color.
8. **Every number has a source.** Hover or focus shows provenance: which run, which tokens, which price table.

## 2. Information architecture

Left rail has seven top-level destinations, ordered by the supply chain. Everything else is reached by drilling in or by the command palette (`/` or Cmd-K).

```mermaid
flowchart TD
  CT[Control tower] --> FF[Factory floor]
  CT --> OR[Orders]
  CT --> EC[Economics]
  CT --> RS[Returns and service]
  OR --> OD[Order detail]
  OD --> PV[Provenance and evidence]
  OD --> CP[Context Pack quality]
  OD --> LP[Loop run log]
  CAT[Outcome Catalog] --> QB[Quote builder]
  QB --> OD
  FF --> ST[Station detail]
  ST --> HP[Harness policy]
  ST --> CP
  MT[Meetings] --> MR[Meeting runner]
  MR --> WB[Write-back review]
  WB --> OR
  CM[Commissioning] --> FF
  MK[Marketplace] --> CAT
  MK --> MT
  MK --> HP
  RS --> OD
  EC --> OD
```

Top-level rail: Control tower, Orders, Factory floor, Catalog, Meetings, Economics, Service. Secondary (footer of rail): Context Packs, Commissioning, Marketplace, Settings. Rationale: the first seven are daily; the rest are weekly or setup.

Persona-aware landing: the Control tower is the default, but Loom remembers the last role chosen (Maker, Services, Buyer, Engineering lead, Finance) and reorders its cards, not its structure.

## 3. Key screens

Each: purpose, users, primary data, primary actions, empty and first-run state.

### 3.1 Control tower
- **Purpose:** the one-glance state of the whole supply chain: what is running, what is late, what is losing money, what needs me.
- **Users:** founder, CTO/VP Eng, services lead, finance.
- **Data:** stage ribbon (Plan to Service) with counts and a health dot per stage; orders by status; "needs a human" queue; margin this period; open stop-the-lines; cost vs ceiling heat strip.
- **Actions:** open an order, acknowledge or clear a stop, approve a pending decision, jump to any stage.
- **Empty/first run:** a single card: "No factory yet. Run `loom init` or start from a template." Shows a ghosted stage ribbon so the shape of the product is visible before data exists.

### 3.2 Factory floor
- **Purpose:** see where work is, right now. Stations (agent or human steps) along the line with WIP counts, queue age, and loop state.
- **Users:** platform lead, eng manager, maker debugging a stuck order.
- **Data:** stations in line order; WIP per station against its WIP limit; cycle time; first-pass yield; harness verdict; a pulsing marker on the active loop iteration.
- **Actions:** stop-the-line (pause one station or the whole line, requires a reason), resume, re-route, raise or lower a WIP limit, open the harness policy.
- **Empty/first run:** an empty line with one suggested station per stage and a "Commission this line" button leading to the Commissioning checklist.

### 3.3 Order detail
- **Purpose:** the contract and the receipt for one outcome.
- **Users:** everyone; the most-visited screen.
- **Data:** outcome statement; acceptance test list with pass/fail and evidence links; cost vs ceiling gauge with per-stage breakdown; SLA clock; warranty window; price and margin; provenance trail (context pack version, agent, model, prompt hash, human approvals).
- **Actions:** run or rerun loop, accept or reject, request rework, open stop-the-line, issue credit, export evidence bundle.
- **Empty/first run:** a draft order with the acceptance test field focused and a hint: "Write one check a stranger could run."

### 3.4 Outcome Catalog and quote builder
- **Purpose:** turn repeatable outcomes into priced, orderable items; build a quote from them.
- **Users:** services firm, founder, outcome buyer (read-only storefront view).
- **Data:** catalog item (outcome, acceptance test, price, cost ceiling, SLA, warranty, observed cost percentiles, yield, margin); quote builder shows predicted cost P50/P90 against price with the margin band.
- **Actions:** publish item, duplicate, reprice, build quote, send quote, convert quote to order.
- **Empty/first run:** three starter items from the marketplace ("Fix a bug to green CI", "Write and ship a landing page", "Weekly metrics report") that the user can adopt with one click.

### 3.5 Context Pack quality view
- **Purpose:** show whether the context an agent receives is good enough, before money is spent.
- **Users:** platform lead, staff engineer, domain expert (for knowledge they own).
- **Data:** overall score 0-100 with five sub-scores (coverage, freshness, specificity, consistency, size-fit); missing-topic list; stale-source list; token footprint; effect on pass rate across past runs.
- **Actions:** add source, refresh, fix a gap (opens the file), score again, pin version.
- **Empty/first run:** "Score your repo" single action: runs `loom context score` and shows the first result inside 60 seconds.

### 3.6 Meeting runner with write-back
- **Purpose:** run a meeting from a template and have its decisions become orders, context and tasks without re-typing.
- **Users:** domain expert, services firm, product/design, eng manager.
- **Data:** agenda from template; live transcript from connected tool (Fireflies, Otter); extracted decisions, action items, new context; proposed write-backs with destination (GitHub issue, Linear ticket, Context Pack, Order).
- **Actions:** approve, edit or reject each write-back individually; approve all; undo write-back.
- **Empty/first run:** choose a template (Discovery call, Sprint planning, Incident review); no transcript yet shows paste-a-transcript as a fallback.
- Nothing writes to an external tool without an explicit approve. Each write-back shows a diff of what will change.

### 3.7 Economics
- **Purpose:** answer "are we making money per outcome, and where does the cost go?"
- **Users:** finance/FinOps, founder, CTO, services lead.
- **Data:** cost per accepted outcome (trend); margin per order; yield (accepted / started); rework cost; cost by stage and by model; ceiling breaches; price vs cost scatter per catalog item.
- **Actions:** drill to order, reprice item, set or change a ceiling, export CSV.
- **Empty/first run:** needs one finished order; until then shows the formula and a simulated example clearly marked "Example".

### 3.8 Commissioning checklist
- **Purpose:** move a line from Designed to Pilot batch to In production with a safety checklist, like a real plant.
- **Users:** platform lead, founder, security/compliance.
- **Data:** gates: context score above threshold, harness policy set, sandbox verified, acceptance tests runnable, cost ceiling set, rollback tested, pilot batch result.
- **Actions:** run a check, waive a check (needs a reason and name), promote lifecycle state.
- **Empty/first run:** checklist generated from the chosen template with every gate unchecked and one "Run all checks" action.

### 3.9 Returns and service queue
- **Purpose:** handle rejected deliveries, warranty claims, and post-delivery issues.
- **Users:** services firm, maintainer, eng manager, outcome buyer.
- **Data:** returns by reason; warranty days left; cost of rework vs original price; root cause tag (context gap, spec gap, model miss, harness gap).
- **Actions:** accept return, rework, refund or credit, feed root cause back (creates a context fix or acceptance-test addition).
- **Empty/first run:** "No returns. That is the goal." plus a sample return flow marked Example.

### 3.10 Marketplace
- **Purpose:** find and adopt templates, adapters, policy packs, and catalog items.
- **Users:** everyone; makers most.
- **Data:** item card with author, version, signature status, install count, compatibility, required permissions, observed yield from opted-in installs.
- **Actions:** preview, install (shows permissions diff), fork, rate, publish.
- **Empty/first run:** curated "Start here" shelf by persona.

## 4. Persona journeys

**A. Founder: first order in a day**
1. Install and `loom init` in the repo. Screen: terminal, then Control tower empty state.
2. Pick starter catalog item. Screen: Outcome Catalog. `loom order new --from catalog/fix-bug`
3. Write the acceptance test. Screen: Order detail (draft).
4. Score context; fix the top gap. Screen: Context Pack quality. `loom context score`
5. Set cost ceiling suggested by Loom. Screen: Order detail. `loom order set ord_001 --ceiling 12`
6. Run the loop. Screen: Factory floor. `loom loop run ord_001`
7. Inspect result against acceptance test; accept. Screen: Order detail. `loom order accept ord_001`
8. See what it cost. Screen: Economics. `loom cost --by stage`

**B. Domain expert (non-technical)**
1. Open the web UI from a link a maker sent; no CLI needed. Screen: Meetings.
2. Choose "Expert interview" template. Screen: Meeting runner.
3. Talk; transcript flows in from the connected tool.
4. Review proposed write-backs: the terms they used become Context Pack entries. Screen: Write-back review.
5. See the quality score rise and the pass rate effect. Screen: Context Pack quality.
6. Approve; done. They never see a branch or a token.

**C. Services firm repricing**
1. Open Economics, filter to catalog item "Weekly metrics report", last 30 days. `loom cost --by item --since 30d`
2. See P90 cost exceeds price on 14% of orders. Screen: Economics scatter.
3. Open worst orders; find a rework loop caused by a context gap. Screen: Order detail.
4. Fix the gap in the Context Pack. `loom context score`
5. Reprice in the quote builder; see predicted margin band. Screen: Quote builder. `loom catalog price weekly-metrics --set 450`
6. Publish new price; existing orders keep the old one. Screen: Outcome Catalog.

**D. Outcome buyer**
1. Receive a quote link. Screen: read-only Catalog item and quote.
2. Read the acceptance test in plain words; edit one line; Loom re-quotes.
3. Accept the quote; pay (via provider; Loom holds no money).
4. Watch status: Commissioned, Assembling, Inspecting, Delivered. Screen: buyer view of Order detail (no costs, no internals).
5. Run the acceptance test or confirm; or open a Return within warranty.

**E. CTO cost review**
1. Open Control tower, filter to the month. Screen: Control tower.
2. Open Economics: cost per accepted outcome by team and model. `loom cost --by model --json`
3. Find a station with low first-pass yield and high spend. Screen: Factory floor.
4. Check its Context Pack score and harness policy; tighten the policy or switch model.
5. Set a ceiling and a stop-the-line rule for breaches. Screen: Station detail.
6. Export the review. `loom report cost --month 2026-11 --out review.md`

**F. Security/compliance (short)**
1. Marketplace item install shows permissions diff. 2. Policy pack applied at Commissioning. 3. Provenance export per order. `loom order evidence ord_001 --out evidence.zip`

## 5. CLI experience

**Grammar:** `loom <noun> <verb> [target] [flags]`. Nouns match primitives: `order`, `context`, `loop`, `meeting`, `catalog`, `cost`, `factory`, `station`. Common verbs: `new`, `list`, `show`, `run`, `score`, `set`, `accept`, `stop`, `resume`. Top-level shortcuts for the daily path: `loom init`, `loom status`, `loom cost`.

Sketches:
```
loom init
loom order new --from catalog/fix-bug --ceiling 12
loom context score
loom loop run ord_001 --max-iterations 5
loom station stop assemble --reason "pass rate below 60%"
loom cost --by stage
```

**Output style:** a one-line headline with the answer, then a compact table or bar, then a "next" line suggesting the command to run. No spinners that hide progress; stream stage lines with elapsed time and running cost. Color is never the only signal (symbols plus words). Respect `NO_COLOR` and non-TTY.

```
Order ord_001  fix login redirect          IN INSPECTION
  cost   $4.10 of $12.00 ceiling   [#####-------] 34%
  tests  3 of 4 passing
next: loom order show ord_001 --tests
```

**Errors:** three parts: what happened, why, what to do. Include a stable code and a docs path.
```
error LOOM-E014  cost ceiling reached on ord_001 ($12.00)
  The loop stopped at iteration 4 to protect margin.
  fix: raise it with `loom order set ord_001 --ceiling 18`, or improve context: `loom context score`
```

**`--json`:** every command supports it; stable schema with `schema_version`; no color or prose; exit code 0 ok, 1 failure, 2 usage, 3 policy block, 4 ceiling or SLA breach. Example fields for an order: `id, status, outcome, acceptance[], cost{spent,ceiling,currency}, sla{due,state}, provenance{}`.

**Other rules:** `--dry-run` on anything that writes outside `.loom/`; `--yes` to skip confirmation; `loom help <topic>` with examples first; tab completion.

## 6. Onboarding and time-to-first-value targets

| Milestone | Target (P50) |
|---|---|
| Install to `loom init` complete | 3 min |
| Init to first Context score | 5 min |
| First order drafted with acceptance test | 15 min |
| First accepted outcome with cost shown | 60 min from signup (founder standard in PRD-001). The earlier target was 4 h |
| Control tower shows something true | 10 min |
| Domain expert completes first meeting write-back | 20 min from invite |
| Buyer understands and accepts a quote | 5 min |

The web first-value journey is specified in [prd/PRD-001-first-value-journey.md](prd/PRD-001-first-value-journey.md). Its targets (signup under 90 seconds, first Context Pack under 15 minutes, first accepted order under 60 minutes) are the founder standard and replace the 4 h figure. Onboarding is a checklist inside the Control tower, not a modal tour. Three steps: score context, draft an order, run it. It is dismissible and resumable. Every empty state offers one primary action and one example. Sample data is always labelled Example and removable in one command (`loom example clear`).

## 7. Visual language

Extends `docs/community-blueprint.html`; no new brand colors.

**Color roles (light / dark):**
| Role | Token | Light | Dark |
|---|---|---|---|
| Primary (thread) | `--thread` | #4b3fe0 | #8e86ff |
| Loom itself, emphasis (weft) | `--weft` | #e0573b | #ff8062 |
| Background / surface / surface2 / line | `--bg` etc. | #f5f6f9 / #fff / #eceef4 / #d8dce8 | #0e1020 / #171a30 / #1f2340 / #2c3158 |
| Text / muted | `--fg`, `--muted` | #161a2b / #5a6078 | #eceefa / #9aa0c4 |
| Healthy / accepted | `--ok` | #1f8a5b | #4fc995 |
| Warning / near ceiling | `--warn` | #b7791f | #e3b04f |
| Stopped / breached / rejected | `--stop` (new) | #c4302b | #ff7b72 |
| Informational / running | `--info` (new) | #1d6fa5 | #6cb6f2 |

Rule: coral (weft) marks Loom-originated actions and the active loop; red marks failure. They must never be confused: red is always paired with an icon and the word.

**Type scale:** Bricolage Grotesque for headings and big numbers (36/28/22/18), Inter for UI and body (15 body, 13 secondary), JetBrains Mono for ids, commands, paths (13). Line height 1.5 body, 1.2 display. Tabular numerals for all money and counts.

**Spacing:** 4px base; steps 4, 8, 12, 16, 24, 32, 48. Cards 16 or 24 padding, 12px radius, 1px line border, no heavy shadows.

**Motion:** 120 ms for hover and focus, 200 ms for panel changes, ease-out. The only continuous animation is a slow pulse on the active loop iteration. Stop-the-line is a still, high-contrast banner, not a flash. All motion removed under `prefers-reduced-motion`.

**Iconography:** 1.5px stroke outline set, 16 and 20 px, one glyph per supply chain stage and per primitive; never emoji. Icons always accompany a label in nav.

**Status vocabulary.** Orders: Draft, Quoted, Commissioned, Assembling, Inspecting, Delivered, Accepted, Returned, Closed, Stopped. Stations: Idle, Running, Waiting (for human), Blocked, Stopped, Maintenance. Lifecycle (factory): Designed, Commissioning, Pilot batch, In production, Maintenance, Decommissioned. Each status = color + icon + word; maps: Accepted/In production = ok; Running/Inspecting = info; Waiting/near ceiling = warn; Stopped/Returned/breach = stop; Draft/Idle/Closed = muted.

## 8. Accessibility and theming

- WCAG 2.2 AA minimum; text contrast 4.5:1, UI components 3:1, verified in both themes.
- Full keyboard operation; visible 2px focus ring in `--thread`; command palette; skip links; logical focus order matching reading order.
- Never color alone: status always has an icon and a word. Charts have a table view and patterns on bars.
- Screen reader: landmarks, live region for stop-the-line and breach alerts (assertive only for stops), meaningful names on gauges (`role="meter"` with text value).
- Target size 24px minimum; zoom to 200% without horizontal scroll; responsive down to 360px.
- Themes follow `prefers-color-scheme` with a manual override stored in a local file; high-contrast variant planned.
- Localization-ready strings; dates and currency via `Intl`.

## 9. Content and voice

- Plain, concrete, calm. Say "order", "ceiling", "accepted", not "workflow orchestration".
- Short sentences; active voice; lead with the result. "Stopped at iteration 4: cost ceiling reached." not "A cost-related condition was encountered."
- Name the thing and the next action. Buttons are verbs: "Accept outcome", "Raise ceiling".
- Factory words are used consistently and only where they carry meaning: stop-the-line, yield, batch, commissioning. Never use puns in errors.
- Be honest about uncertainty: "P90 cost $9.40 (based on 12 runs)". Low sample size is stated.
- No emoji, no exclamation marks in system text, no blame ("You must") in errors.
- Every example data point is labelled "Example".

## 10. Usability metrics and test plan

**Metrics:** time to first accepted outcome; task success rate per task; time on task; errors per task; Single Ease Question (target 5.5 of 7 or higher); Control tower comprehension (can the user name the biggest problem in 10 seconds, target 80%); percent of orders where the user viewed cost before acceptance; onboarding completion rate; support questions per 100 installs.

**Test plan:** 5 participants per segment (solo maker, services firm, domain expert), moderated, think-aloud, 45 minutes, using the example workspace.

| # | Task | Success criterion |
|---|---|---|
| 1 | From a fresh install, create and run your first order from a catalog item. | Order reaches Inspecting without help in under 20 min. |
| 2 | Find which order is closest to breaching its cost ceiling and say why. | Correct order named within 90 s; cause identified from Order detail. |
| 3 | A station keeps failing; stop the line and find the likely cause. | Stop applied with reason; Context Pack gap or harness issue named. |
| 4 | Reprice a catalog item so margin is at least 30% and see the predicted effect. | Correct price set in quote builder; margin band read correctly. |
| 5 | (Domain expert) Run a meeting from a template and approve only two of four proposed write-backs. | Exactly the intended two applied; no external write without approval. |

Run after each milestone with the wireframes first (paper-prototype level), then with the live UI. Findings are logged publicly in the repo as issues tagged `ux-research`.

## 11. Open questions
See the founder decisions list in the hand-off report: persona-aware landing, buyer portal scope, light-touch vs strict stop-the-line defaults, and the new `--stop` and `--info` tokens.
