# PRD-001: First Value Journey

**Persona level:** Maker. **Owner:** founder, with design. **Status:** draft. **Source:** the founder-defined standard of 2026-11-28. No real research behind it yet, so every target is a hypothesis until tested with real people.

A visual storyboard is in [PRD-001-storyboard.html](PRD-001-storyboard.html). Its order is [ord_000004](../../factories/loom-core/orders/004-first-value-journey.yaml).

## The picture

```mermaid
journey
    title Zero to first accepted Outcome Order, under 60 minutes
    section Discover
      Landing: 4: New user
      Signup with GitHub: 5: New user
    section Orient
      Welcome, Step 1 of 4: 5: New user
    section Build context
      Create first Context Pack: 4: New user
    section Ask
      Create first Outcome Order: 4: New user
    section Run
      Run with Claude, watch cost: 4: New user
    section Accept
      First outcome accepted: 5: New user
      Home with next action: 5: New user
```

## Goal and measures

A new user goes from zero to a first accepted Outcome Order in under 60 minutes, feeling clear, in control and confident, not overwhelmed.

| Measure | Target | Source of the target |
|---|---|---|
| Landing to signup complete | Under 90 seconds | Founder |
| Signup to first Context Pack | Under 15 minutes | Founder |
| Signup to first accepted Outcome Order | Under 60 minutes | Founder |
| Users who complete the journey | 40% or more in early cohorts | Founder |
| User can explain what they did and what it cost | Yes, in the test | Founder |

### Time budget (hypothesis)

The founder set three limits. This split of the 60 minutes is mine, to make them testable per step.

| Step | Budget | Cumulative from signup |
|---|---|---|
| Landing and signup | 1.5 min | n/a |
| Welcome | 1 min | 1 |
| Context Pack | 13 min | 14 |
| Outcome Order | 8 min | 22 |
| Run | 25 min | 47 |
| Accept | 6 min | 53 |
| Buffer | 7 min | 60 |

The Run budget depends on the agent's speed and on how small the first outcome is. Starter outcomes must be sized to finish in about 25 minutes within a low cost ceiling.

## Requirements

| ID | Step | Requirement | Acceptance test |
|---|---|---|---|
| P-001 | Landing | Headline on outcome, cost and proof. One primary button: "Start building with Loom". Secondary: "See how it works", a short visual explainer | T-001: 4 of 5 testers restate what Loom does and one pain it solves after 10 seconds |
| P-002 | Signup | Continue with GitHub, one click | T-002: median landing to signup under 90 seconds |
| P-003 | Signup | Email magic link as the second option | T-002 |
| P-004 | Signup | No password, no long form, no team setup | T-002 |
| P-005 | Signup | A personal workspace exists the moment signup completes | T-002 |
| P-006 | Welcome | Short welcome. Shows only three objects: Context Pack, Outcome Order, Result. Progress "Step 1 of 4". One big button: "Create your first Context Pack". Skip allowed, not recommended | T-003: tester names the next action within 5 seconds. Skipping does not skip the pack or the acceptance test later |
| P-007 | Context Pack | Guided template choice: Personal project, Small service, Open source | T-004 |
| P-008 | Context Pack | Smart defaults. User can edit name, description and 3 to 5 key files or notes | T-004 |
| P-009 | Context Pack | A versioned pack is created with an initial quality score. Tooltip: "This is the knowledge agents and you will build from" | T-004: signup to first pack under 15 minutes; pack meets the Lite score threshold or the screen proposes a fix |
| P-010 | Order | Form: outcome, acceptance test with examples, cost ceiling with a suggested, editable default | T-005: 4 of 5 testers restate what they asked for |
| P-011 | Order | The new Context Pack is attached as the bill of context. Order is created in `Ready` | T-005 |
| P-012 | Run | One-click "Run with Claude" (or preferred agent). Clear status: Planning, Acting, Verifying. Calm feedback, not a log wall | T-006: at 3 random moments the tester says what is happening and what it has cost |
| P-013 | Run | Cost meter visible and updating. The run stops at the ceiling and asks what to do | T-006 |
| P-014 | Accept | Clear pass or fail against the acceptance test. Final cost against ceiling. What was produced, with a provenance summary | T-007 |
| P-015 | Accept | Success state "First outcome accepted". Options: create another order, improve the Context Pack, invite someone | T-007: tester explains what they did and what it cost |
| P-016 | Home | Dashboard: open orders, recent accepted outcomes with cost, Context Pack quality, suggested next action. Empty states are action-oriented | T-008: tester finds the next action within 10 seconds |
| P-017 | Failure | If acceptance fails, show why and the next actions: rerun within the ceiling, edit the order, or improve the pack | T-009: tester recovers within 10 seconds of the failure screen |
| P-018 | All | Progressive disclosure: never show the five primitives or the factory lifecycle on day one | Screen review |
| P-019 | All | Always answer "What should I do now?" | Screen review |
| P-020 | All | Cost and acceptance status visible on every step after step 4 | Screen review |
| P-021 | All | Every step is reversible and low-risk: mistakes are easy to recover from | T-010: undo, delete and rerun each work |
| P-022 | All | Desktop first, mobile friendly | Responsive check |
| P-023 | All | Journey events are recorded so the five measures can be computed | Metric review. Telemetry terms are an open decision |

Items P-017, P-021 and P-023 add detail the founder definition implies but does not spell out.

## How the journey meets the onboarding gates

The journey hides the gates. It never skips them. For the Lite profile each step produces the gate's evidence, and no path through the screens, including "skip", reaches an order without it.

| Journey step | Gate | What happens behind the screen |
|---|---|---|
| Signup | G0 Identity | GitHub identity verified and a role and level recorded. Agents run under their own identity |
| Welcome | G1 Environment | Workspace and runner are provisioned and checked. The user sees nothing |
| Context Pack | G2 Context | Pack is scored. If the score is under the threshold, the screen proposes a fix |
| Order form, run | G3 Policy | The default-deny harness profile is applied invisibly. The agent has no push or secret rights |
| Cost ceiling | G4 Economics | A ceiling is required. Cost capture is verified. The run stops at the ceiling |
| Order form | G5 First order | The acceptance test must be checkable and able to fail. The system checks it before the run |
| Run and accept | G6 Pilot batch (Lite: 1 order) | The system runs the acceptance test, not the agent that built the result. The user accepts, so builder, inspector and approver are different |
| Success | G7 Release (Lite) | A short release record and a way to report a problem |

See [onboarding.md](../onboarding.md). The skip button in the Welcome step skips orientation only.

## Out of scope for this PRD

Teams and invitations beyond a single invite link, billing, choosing among several agents, the marketplace, the factory and lifecycle views, and a native mobile app.

## Conflicts with earlier decisions, and open decisions

This journey assumes a web product with accounts, a hosted run, a dashboard and a landing page. Several earlier decisions assume otherwise. These need an answer from the founder before it is sliced into orders.

| # | Conflict or gap | Options | My recommendation |
|---|---|---|---|
| D1 | **Delivery surface. Decided 2026-11-28: option c.** A thin hosted onboarding app creates a repo in the user's GitHub account holding the `.loom` files, and the run executes in that repo. See [ADR-018](../adr/ADR-018-thin-hosted-first-value-slice.md) | Done | Done |
| D2 | **Who pays for the run. Decided 2026-11-28:** the user brings their own Anthropic key for v1, set as a repo secret and encrypted before it reaches Loom. A trial credit is deferred | Done | Done. The extra step counts against the 60 minutes, so test it |
| D3 | **What the agent acts on.** The first outcome needs a target that can be checked in about 25 minutes at low cost | Three starter outcomes, one per template, each with a ready acceptance test. For example, a small page that must pass named checks | Define the three starters as part of slicing, and test them first |
| D4 | **Telemetry.** The five measures need data | Opt-in, or required for the hosted product | Opt-in with a clear explanation, until a privacy position is written |
| D5 | **Agents.** "Claude or preferred agent" | Claude only for v1, others via adapters later | Claude only |
| D6 | **Earlier targets.** [ux.md](../ux.md) said first accepted outcome in 4 hours. Roadmap exits assume the CLI path | This standard replaces the 4-hour figure for the web journey | Done in ux.md and the maker brief |
| D8 | **Free or paid.** Is the hosted onboarding app free, and where is the boundary with later Loom Cloud? | Free first-value app, paid shared state later | Decide before launch. See GOVERNANCE.md Cloud boundary |
| D9 | **Sequence. Decided 2026-11-28: Loom Start follows the v0.1 alpha (M4).** It needs the M3 cost records and the one test gate and one ceiling halt in M4, plus a new live cost meter built inside the journey. It does not wait for the rest of M5 | Done | Done. The date depends on M4, so it is a hypothesis |
| D7 | **Size.** This is far too large for one order | Slice into the orders below, each planned and quoted separately | Slice after D1 is answered |

### D1 and D2 in practice

Loom hosts the landing page, GitHub login and a GitHub App. A new user's workspace is a repo in their own account, created from a template, with the `.loom` files and a run workflow. They enter their own model key once. A run executes in their repo, and the dashboard reads the files and run status back. Nothing Loom hosts is needed for their work to keep running.

Four assumptions are unverified and are the subject of the feasibility spike, [ord_000005](../../factories/loom-core/orders/005-spike-loom-start-feasibility.yaml): the App permissions for repo creation, encrypting the key in the browser so Loom never sees it, run time within the free private-repo allowance, and reading cost back for the live meter. Slicing waits for the spike.

### Proposed slices (to be planned)

1. Static landing page and the short explainer (`site/`).
2. Identity and personal workspace.
3. Context Pack creation, templates and scoring.
4. Order form with the acceptance-test helper and baseline check.
5. Run engine with the live cost meter and stop at ceiling.
6. Acceptance, provenance summary and the success state.
7. Home dashboard and empty states.
8. Instrumentation and the five-user usability test.

Order [ord_000004](../../factories/loom-core/orders/004-first-value-journey.yaml) is the parent. It depends on order 001, the spec examples and validator, and order 002, the runtime skeleton.

## Risks

- The 60-minute target depends on the run time and on a first outcome small enough to finish. A weak starter outcome fails the whole journey.
- Novices write weak or vacuous acceptance tests. The baseline check in G5 and the examples in the form are the defense.
- A hosted run creates cost and abuse exposure. A ceiling, a per-account cap and a sandbox are needed from day one.
- The 40% completion figure has no baseline. Treat it as a goal to learn from, not a promise.
- The founder standard hides the gates well, but a hidden gate that fails silently is worse than a visible one. Every blocked step needs a plain-language reason and a next action.

## Research needed

Five moderated tests with new makers, run on a clickable prototype before any slice is built, using tasks T-001 to T-010. Findings are logged as `ux-research` issues. Until then, nothing here is evidence.
