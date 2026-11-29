# Loom Roadmap

Status: draft v0.1 by the roadmap, go-to-market and community expert. Dates are relative to project start (week 0 = first commit). Anything labelled **[H]** is a hypothesis to be tested, not a fact. This roadmap expands the Now / Next / Later draft in `community-blueprint.html`; changes from that draft are listed in the last section.

## Strategy in one paragraph

Loom wins by being the neutral, open layer that makes agent work accountable: an order with an acceptance test, a cost ceiling and a warranty. The sequence is: (1) prove the spec and the runtime on ourselves, by building Loom with Loom (`loom-core`); (2) win solo makers and small services firms who feel cost and quality pain first; (3) add marketplace and Loom Cloud only when real signals say people want to share and pay for shared state. We build the spec and local runtime first and open the repo once the public-readiness gate passes, so that anyone can adopt Loom without us.

### The wedge

The roadmap is not a platform build. It is a sequence of proofs, each one earning the next.

```mermaid
flowchart TB
  A["1 real order<br/>paid, accepted, receipted"] --> B["1 verifiable receipt<br/>gates · cost · signer"]
  B --> C["8 buyer conversations<br/>same order contract"]
  C --> D["3 design partners<br/>one per tier"]
  D --> E["10 outside factories<br/>pilot batch"]
  E --> F["marketplace and cloud<br/>only on signal"]
  A -.->|"no receipt, no story"| X["stop and fix"]
  C -.->|"no repeatable pain"| X
```

The order and receipt come before the console, the marketplace and the cloud. A demo can skip the receipt; a factory cannot.

## Phases

| Phase | Window | Named goal | One-line success |
|---|---|---|---|
| 0. Foundations | wk 0-2 | "Say what it is, in files" | Repo public but unannounced, spec skeleton, governance, first RFC merged, launch gate defined |
| 1. Prove on ourselves | wk 2-10 | "Loom builds Loom" | One Outcome Order runs end to end in `loom-core`, with gate and cost record |
| 2. First outside users | month 3-5 | "A stranger ships an order" | 10 outside factories running a pilot batch |
| 3. Factory-grade | month 5-8 | "Trust the line" | Gates, economics, control tower, adapters, commissioning stable enough for paid work |
| 4. Ecosystem | month 8-12 | "Others build on it" | Marketplace beta, third-party adapters, spec 1.0 candidate, Cloud private beta |

The original draft put Cloud and marketplace in "Later (5-12 months)". I keep them there but gate them on signals (see below) instead of dates.

### Horizons

The phases group into three horizons with different questions. The gates are evidence, not dates.

```mermaid
flowchart LR
  N["Now<br/>prove the contract<br/>order · receipt · gates"] -->|"receipt passes"| X["Next<br/>trust the line<br/>exceptions · test integrity"]
  X -->|"yield and retention"| L["Later<br/>compound<br/>marketplace · cloud · enterprise"]
  classDef now fill:#e8efff,stroke:#3b5bdb,color:#101a3a;
  classDef next fill:#e9f8ef,stroke:#2f9e44,color:#0b2e17;
  classDef later fill:#fff4e6,stroke:#e8590c,color:#3a1c00;
  class N now;
  class X next;
  class L later;
```

The "Now" horizon is deliberately narrow: prove that one order can be priced, run, verified, accepted and receipted. The "Next" horizon makes the line trustworthy for strangers. The "Later" horizon only starts when the receipt is boring. The commercial version of this sequence is [The Order Is the Factory](whitepapers/01-order-is-the-factory.html).

## Internal factories track

Decided 2026-11-28. Alongside the outside-user phases, our own company runs more factories, one at a time, each gated on evidence. They are internal until they meet the bar in [company-os.md](company-os.md#what-we-say-publicly-and-when).

| Factory | Starts when | First loop | Becomes a public template when |
|---|---|---|---|
| Product (`loom-core`) | Now | Build-feature, spec-change, doc-quality | Cost evidence and a pilot batch exist (M3 onward) |
| Marketing | First outside users exist | Product insight to narrative, with a no-unverified-claim gate | 8 weeks running at the supervised level or above [H] |
| Customer success and support | First outside users exist | Intake, triage, resolve, then update context | 8 weeks, with resolved cases feeding context updates [H] |
| Sales | Repeatable demand exists; founder-led until then | Qualify to quote, with cost evidence | Demand repeats |
| Reliability and SLA | First external users depend on us | Monitor, respond, postmortem as an order | After a real incident cycle |
| Scale and operations | Team or usage growth | Capacity and budget review | Last |

A support or reliability factory with no customers has nothing to measure, so none starts early.

## Public repo, hardening and launch gate

Decided 2026-11-28 (D-010): the repo is public. This replaces the earlier decision to stay private through Phase 0 (D-005). Public does not mean announced. There are two checklists.

**Hardening checklist.** The repo is already public, so these are urgent and tracked in [push-checklist.md](push-checklist.md):

1. Fix `.claude/settings.json` so agents cannot run arbitrary code around the file denies.
2. Enable GitHub private vulnerability reporting, and keep [SECURITY.md](../SECURITY.md) accurate.
3. Apply the branch ruleset on `main` and keep secret scanning and push protection on.
4. Keep the `@claude` workflow off: no `ANTHROPIC_API_KEY` secret, and disable the workflow in the Actions tab.
5. Add a real conduct contact and a DCO check.
6. Decide what to do about the author email in the public history.

**Launch gate.** Before any announcement, outreach or "build in public" post, all of these hold:

1. The hardening checklist is complete.
2. Name, domain and trademark search complete, with the result written down.
3. Order 001 accepted through the loop, with cost and experience recorded.
4. A first public message written: "Know what each agent-built result cost, and prove it passed your check."
5. The `@claude` workflow either stays off, or has passed a hostile-input dry run.

The outsider-engagement targets that M0 used to carry (3 outsiders commenting, the first 20 contributors) count from the announcement, not from the day the repo became public.

## Milestones

Owner roles: **Spec** = spec editor, **RT** = runtime lead, **UX** = control-tower/UX lead, **Comm** = community lead, **GTM** = go-to-market lead, **Founder**. In week 0 several roles are the same person; the table says which hat.

| ID | Milestone | Scope | Exit criteria (testable) | Owner |
|---|---|---|---|---|
| M0 | Foundations | LICENSE, GOVERNANCE, CONTRIBUTING, CoC, vision, repo layout, CI skeleton | Public repo, unannounced; `main` protected by a ruleset; CI green on a docs lint job; hardening checklist complete | Founder |
| M1 | Spec v0.1 draft | JSON Schemas for Outcome Order, Bill of Context, Context Pack, Station, Gate, Factory (with lifecycle), Cost Record; `.loom/` file layout | Schemas validate 3 hand-written example factories; a conformance test runs in CI; 2 external reviewers have commented | Spec |
| M2 | Runtime skeleton | `loom init`, `loom validate`, `loom order new`, state in `.loom/`, event log | A fresh machine goes from `npm i` to a valid `.loom/` in under 5 minutes (timed in CI); 80% unit coverage on state code | RT |
| M3 | loom-core dogfood loop | Order moves Plan, Assemble (Claude Code), Inspect, Package using a GitHub repo; cost recorded per station | 10 consecutive real `loom-core` backlog items are shipped as Outcome Orders; every one has a cost record and a gate result; first-pass yield reported | RT |
| M4 | **v0.1 public alpha** | See "v0.1 definition of done" | All v0.1 criteria below met; announcement published | Founder |
| MS | Loom Start: the first value journey | Thin hosted onboarding app: landing, GitHub login and App, repo from template, run in the user's repo with their own key, cost meter, acceptance, dashboard that reads the repo. Depends on M2, M3 (cost records), M4 (one test gate and one ceiling halt) and the spike ord_000005. Not on the rest of M5. Specified in [PRD-001](prd/PRD-001-first-value-journey.md) and [ADR-018](adr/ADR-018-thin-hosted-first-value-slice.md) | 5 new makers: median signup to first accepted order under 60 minutes and at least 3 of 5 finish unaided; landing to signup under 90 seconds; first Context Pack under 15 minutes; the hosted service holds no model keys and no workspace state beyond login **[H]** | Founder / UX |
| M5 | Gates and economics (v0.2) | Verification gates (tests, lint, human approval), stop-the-line, cost ceilings, token ledger, standard vs actual cost | An order that exceeds its ceiling halts automatically in a test; `loom cost report` reconciles to provider invoices within 5% on 20 orders **[H: 5% is achievable]** | RT |
| M6 | Commissioning and control tower v0 (v0.3) | Factory lifecycle states, three qualification checks, pilot batch; local web control tower reading `.loom/` | A new factory cannot accept a paid order until all three checks pass (test); control tower shows orders, WIP, spend vs ceiling with no server beyond localhost | UX / RT |
| M7 | Adapters and meetings (v0.4) | Adapter SDK; Linear and Jira adapters; Fireflies/Otter ingest; Meeting Templates produce Outcome Orders | 3 first-party adapters pass the adapter conformance suite; a meeting transcript fixture produces a valid order with an acceptance test; 2 third-party adapters exist | RT / Comm |
| M8 | Spec 1.0 candidate and v0.5 | Freeze `stable` objects; reverse flow (Return, Service, Retire) modelled; migration tooling | No breaking spec change for 60 days; 2 independent implementations or conformance runs pass the suite **[H]** | Spec |
| M9 | Marketplace beta | Registry of Factory Templates, Context Packs, adapters; signing and provenance; ratings by yield and cost | 25 listed items, 5 from non-core authors; install-by-name works; provenance verified on install | GTM / RT |
| M10 | Loom Cloud private beta | SSO, audit log, cost rollups across factories, hosted runners | 5 design partners using it weekly; audit export passes a customer security review; local-only usage still fully works | GTM / Founder |
| M11 | v1.0 | Spec 1.0, runtime 1.0, public support policy | See release plan | Founder |

## 30 / 60 / 90 day plan

### Days 1-30: say it, publish it, start the factory
- Week 1: public repo (quiet, no announcement), license, governance, CoC, contributing, vision and architecture merged. Create GitHub Discussions and labels. Write the "why Loom" post.
- Week 2: spec skeleton and 3 RFCs open: Outcome Order, Context Pack, `.loom/` layout. Set up `loom-core` factory definition with the existing Claude Code workflow.
- Weeks 3-4: schemas for the five primitives and the Outcome Order drafted; example factory validated; `loom init` and `loom validate` working (M2 partial). 10 `good-first-issue`s written. Invite 5 people you personally know to review the spec.
- Outcome: M0 done, M1 in review, 5 outside reviewers.

### Days 31-60: first order through the line
- Complete M1 and M2. Start M3: pick the 10 smallest runtime backlog items and run them as Outcome Orders, with Claude Code at Assemble and a test-suite gate at Inspect.
- Weekly public "build log" from the loom-core factory: cost per order, yield, what the agent got wrong.
- Open office hours (30 min, weekly, recorded). Aim for 10 contributors with at least one merged PR.
- Outcome: 10 dogfood orders shipped; a measured first-pass yield number (whatever it is); 25 stars-equivalent signals are NOT a goal, 10 conversations are.

### Days 61-90: alpha
- Finish M3, ship v0.1 (M4). Launch moment 1 (see below).
- Run 10 "install and ship one order" sessions, 30 minutes each, with solo makers and small services firms; record where they get stuck.
- Decide the first marketplace-shaped thing: a `loom-templates` repo (just a folder of Factory Templates; no marketplace service yet).
- Outcome: v0.1 out; at least 5 outsiders have completed an order unassisted; a prioritized v0.2 backlog driven by those sessions.

## Release plan

- **Versioning.** The spec and the runtime are versioned separately, both semver. Spec objects carry a stability label (`experimental`, `beta`, `stable`). Before 1.0 the minor version may break, but every break ships with a migration note and, where possible, a `loom migrate` step. Adapters version independently and declare the spec range they support.
- **Cadence.** [H] Runtime: a tagged release every 2 weeks while pre-1.0, with a monthly "minor" that carries features. Spec: a tagged draft every 4-6 weeks, aligned to the RFC queue. Release notes list contributors by name.
- **Channels.** `next` (every merge to main), `latest` (tagged), and from v0.5 a `stable` LTS-style line.
- **v0.1 definition of done.**
  1. Spec v0.1 published with schemas for Outcome Order, Bill of Context, Context Pack, Station, Gate, Factory, Cost Record, and `.loom/` layout.
  2. `loom init | validate | order new | run | status` work on macOS and Linux (Windows via WSL is best effort).
  3. `loom-core` has shipped 10 real orders using Loom itself; the cost and yield data is published in the repo.
  4. At least one gate type (test command) and one cost ceiling work and halt an order in a test.
  5. A new user with Node and Claude Code can run the quickstart in under 15 minutes (measured with 5 people).
  6. Docs: quickstart, concepts (five primitives and the Outcome Order, one page each), CONTRIBUTING with working dev setup (the TODOs are gone).
  7. Known limits are written down: no hosted state, no marketplace, no enterprise auth.
  8. License, governance, CoC, security contact in place.
- **v1.0** means: spec 1.0 stable objects, 2 conformant implementations or runs, runtime upgrade path from 0.5, public deprecation policy of at least 6 months.

## Dependency map

```mermaid
flowchart TD
  M0[M0 Foundations] --> M1[M1 Spec v0.1 draft]
  M1 --> M2[M2 Runtime skeleton]
  M2 --> M3[M3 loom-core dogfood loop]
  M3 --> M4[M4 v0.1 public alpha]
  M4 --> M5[M5 Gates and economics v0.2]
  M5 --> M6[M6 Commissioning + control tower v0.3]
  M5 --> M7[M7 Adapters and meetings v0.4]
  M6 --> M8[M8 Spec 1.0 candidate v0.5]
  M7 --> M8
  M7 --> M9[M9 Marketplace beta]
  M8 --> M9
  M2 --> MS[MS Loom Start first value journey]
  M3 --> MS
  M4 --> MS
  SP[Spike ord_000005] --> MS
  MS -. design partners .-> M10
  M5 --> M10[M10 Loom Cloud private beta]
  M6 --> M10
  M8 --> M11[M11 v1.0]
  M9 --> M11
  M10 --> M11
  M4 -. community signal .-> M9
  M4 -. design partners .-> M10
```

Critical path: M0, M1, M2, M3, M4, M5, M6, M8, M11. Loom Start (MS) is top priority for the product experience and follows the v0.1 alpha (M4). It needs the cost records from M3 and one test gate and one ceiling halt from M4, plus a new live cost meter built inside the journey. It does not wait for the rest of M5 (decided 2026-11-28, D9 in PRD-001). Marketplace and Cloud hang off the critical path on purpose; slipping them does not slip 1.0.

## Community plan

### Channels
- **GitHub** (issues, Discussions, RFCs): the source of truth. Everything decided there.
- **Discord or Matrix** [decision for founder; I recommend Discord for reach with solo makers]: channels `#start-here`, `#show-your-factory`, `#spec`, `#adapters`, `#loom-core-build-log`.
- **Weekly office hours** (recorded) and a **monthly community call** run with Loom's own Meeting Templates, so the meeting produces visible orders.
- **Newsletter / build log**, one post every two weeks. Cost and yield numbers from `loom-core`, including failures.

### First 20 contributors [H: this is reachable by month 4]
Target mix: 6 solo makers who use Claude Code daily, 5 engineers from small services firms, 3 spec-minded people (API design, workflow engines, manufacturing/ops background), 3 adapter authors (Linear, Jira, Notion, Fireflies users), 2 technical writers, 1 designer.
How to find them: Backstage and agent-harness communities, people who already post CLAUDE.md or agent-config files publicly, indie-maker forums, 15 personal outreach conversations a week in weeks 1-8. Each gets a named first task within 48 hours of showing interest.

### Good-first-issue strategy
- Always keep 10 open `good-first-issue`s and 5 `help-wanted` ones. Each has: files to touch, acceptance test, estimated 1-3 hours, a named mentor.
- Seed sources: example factories, adapter stubs, schema examples, docs gaps, error messages, conformance tests.
- Loom builds itself, so good-first-issues are real Outcome Orders: a newcomer can pick one up, an agent can pre-draft it, a human reviews. Say so in the issue; this is also the best product demo.
- Do not let issues age: any good-first-issue unclaimed after 14 days is rewritten or closed.

### Launch moments
1. **Soft launch (day ~14):** repo + vision post to people you know and 3 small communities. Goal: reviewers, not stars.
2. **Spec call for comments (day ~45):** "Here is the spec for an agent factory; break it." Aimed at engineers and ops people.
3. **v0.1 alpha (day ~90):** the main launch. Narrative: "Loom built Loom, here are the receipts (cost per order, yield)." Hacker News, a demo video of one order through the line, a write-up.
4. **v0.3 control tower (month 5):** visual launch; the screenshots sell the idea to non-engineers.
5. **Marketplace beta and spec 1.0 candidate (month 9-10):** ecosystem story.

### Content
- Concept explainers: one per primitive (six posts), each with a runnable example.
- "Loom builds Loom" build log with real numbers.
- Comparisons that are fair: Loom versus Backstage-style catalogs, agent frameworks, plain CI. Position as the control plane over them.
- Case studies from the first 5 outside users (with permission).
- A recorded "ship an outcome in 15 minutes" walkthrough.

## Marketplace and Loom Cloud: timing and triggers

**Marketplace.** Not before M7. Start as a git-based index (a repo of YAML listings) so there is no service to run. Trigger to build a real registry [H]: at least 15 community-authored Factory Templates or adapters exist outside the core repo AND at least 10 people ask in public "where do I find / publish X" AND signing/provenance requirements are understood. Revenue: none at launch; commission model is a later decision.

**Loom Cloud.** Not before M6 plus 5 design partners. Triggers [H], need two of three:
1. At least 5 teams ask for shared state: a shared ledger of cost across people, SSO, or audit export.
2. At least 3 organizations say they would pay if they did not have to run the runners and rollups themselves.
3. At least one security or procurement review blocks adoption for lack of audit or SSO.
Kill signal: if after 5 design-partner pilots nobody pays for shared state, Cloud stays a hosted convenience and revenue comes from services and the marketplace.

## Governance evolution

- Phase 1 (now): founder-led, maintainers by invitation, RFC for spec.
- Phase 2: steering group when 10 active maintainers, or 3 production-using organizations, or the first paying Cloud customer.
- Phase 3: foundation question once a second vendor ships a conformant implementation or a customer asks for neutrality. Detail in GOVERNANCE.md. The principle is: the spec can leave the company; the Cloud product stays.

## Metrics per phase

All targets are **hypotheses [H]**, set to be argued with, not promises.

| Phase | Primary metric | Target [H] | Supporting metrics |
|---|---|---|---|
| 0 | Outside reviewers on the spec | 5 | Issues from non-founder; time to first reply |
| 1 | `loom-core` first-pass yield | at least 50% (the baseline matters more than the number) | Cost per shipped order; orders per week; % orders needing human rework |
| 2 | Outside factories reaching a pilot batch | 10 | Time to first order (under 30 min); weekly active factories; contributors with a merged PR (20) |
| 3 | Share of orders passing gate first time | rising each month | Cost variance, standard vs actual (under 15%); orders per active factory; second-week retention (30%) |
| 4 | Third-party artifacts and design partners | 25 listings, 5 partners | Cloud pilot weekly use; paid conversions; spec RFCs from outside the core team (30%) |

Vanity metrics (stars, downloads) are tracked but never a goal.

## Risks and kill/pivot criteria

| Risk | Early signal | Response | Kill / pivot criterion |
|---|---|---|---|
| Spec is too abstract, nobody maps their work to it | Alpha users cannot write an Outcome Order unaided | Shrink v0.1 to Outcome Order + Gate + Cost Record; ship templates | If after 20 guided sessions fewer than 5 finish one order, pivot to a narrower product (agent cost ledger and gates only) |
| Big vendors ship an equivalent control plane | Claude, GitHub or Backstage add native order/cost objects | Lean into neutrality across vendors; become the spec they conform to | If a vendor ships free, adequate, multi-vendor equivalent, pivot to a spec/conformance stewardship and services |
| Dogfood yield is poor, so the story is weak | First-pass yield below 30% after 30 orders | Fix Context Packs and gates; publish the learning honestly | Below 30% after 60 orders: pause outward launch, re-scope |
| Founder bandwidth | Backlog age growing, reviews over 7 days | Bring in 2 maintainers by month 3; cut scope | If no maintainers by month 6, cap project to spec + runtime only |
| Outcome pricing proves unreal for small buyers | Services firms want hours, not outcomes | Offer per-order cost visibility without pricing; keep outcome pricing optional | If 0 of 10 firms price any order by outcome in 6 months, drop Sell as a headline |
| Token cost/vendor volatility breaks economics | Standard-cost drift over 25% | Rolling standard cost; ceilings in tokens and money | Not a kill; a design constraint |
| Governance mistrust of open core | Questions about Cloud crippling OSS | Publish the Cloud boundary rule in GOVERNANCE | Any breach is a reason to move the spec to a foundation sooner |

## What we deliberately do NOT build yet

- A hosted multi-tenant service, billing, or invoicing of buyers (before M10).
- A visual workflow designer; files and CLI first.
- Our own agent or model. Loom orchestrates Claude, Codex, Devin, Cursor, others.
- Physical-product supply chain (inventory, shipping). Digital products first; the spec stays general.
- A payment or escrow system for outcomes. Model the acceptance test and warranty in the spec; do not move money.
- Enterprise RBAC and compliance certifications beyond audit export.
- Mobile apps, a plugin store UI, a custom vector store or memory database.
- Windows-native support before v0.5.
- Forecasting and demand Plan features beyond a simple weekly plan.

## Changes from the community-blueprint draft

1. Phases are goal-named and each has testable exit criteria; dates are relative so the plan survives slip.
2. Marketplace and Cloud are gated by signals, not calendar.
3. Gates and economics (M5) come before the control tower UI (M6): cost and quality evidence is the wedge; a dashboard over empty data sells nothing.
4. Reverse flow (Return, Service, Retire) is modelled in the spec by M8 but implemented later; modelling it early avoids a breaking spec change.
5. Added explicit kill and pivot criteria and a not-yet list.
