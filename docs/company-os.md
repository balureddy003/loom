# Loom as a company operating system

The founder's expectation, written down so the repo can be held to it. Loom is built by Loom, and over time every major function of the company runs as a factory on the same operating system, with the founder in the control plane. This note records the phases, the operating principles, how each is enforced, and where it conflicts with earlier drafts.

The diagram the founder shared is not saved in the repo. If you want it kept, add it as `docs/company-os-model.webp`.

## The picture

```mermaid
flowchart TB
    F["Founder control plane<br/>set direction, govern policy, monitor health, approve high-stakes gates, allocate capital"]
    subgraph L["Shared Loom primitives"]
        P["Context · Harness · Loops · Tokens and Economics · Meeting Templates"]
    end
    PR["1 Product factory (loom-core)"]
    MK["2 Marketing factory"]
    SL["3 Sales factory"]
    CS["4 Customer success and support factory"]
    RL["5 Reliability and SLA factory"]
    SC["6 Scale and operations factory"]
    F --> PR
    F --> MK
    F --> SL
    F --> CS
    F --> RL
    F --> SC
    PR -- "narrative feedback" --> MK
    MK <-- "qualification and insights" --> SL
    CS -- "signals and gaps" --> PR
    RL <-- "capacity and risk" --> SC
    L -.- PR
    L -.- MK
    L -.- SL
    L -.- CS
    L -.- RL
    L -.- SC
    T["Existing tools stay: GitHub, Claude, GCP, CRM, helpdesk, analytics, Slack, Notion, BI, email, billing"]
    PR --- T
```

One operating system, many factories. Existing tools stay and are harnessed, not replaced. This matches the [adopt-first rule](adopt-extend-differentiate.md).

## Phases, with testable exits

| Phase | Focus | Exit test (hypotheses until baselined) | Nearest roadmap milestones |
|---|---|---|---|
| 0. Foundation (8 to 12 weeks) | Only the product factory, `loom-core`. Five primitives for product development. First Context Packs, Meeting Templates and Loops. A thin, real, internal Loom | Context quality and loop closure measured weekly and trending up; every significant decision and implementation went through the model; no stop-the-line escape | [M0 to M3](roadmap.md#milestones) |
| 1. Prove the motion | Light marketing and customer success factories. Product insights feed narrative and support, and back. Sales stays founder-led. Broader economics, not only tokens | Each new factory runs one loop that closes, with context scored and cost recorded | Not yet in the roadmap |
| 2. Expand domain by domain | Reliability and SLA once there are external users. Scale and operations with usage and team size. Sales professionalized once demand repeats | A factory earns more autonomy only after its loops close reliably | Roadmap phases 2 to 4 overlap |

A support or reliability factory with no customers has nothing to measure, so Phase 1 should start those factories only after the first outside users exist.

## What we say publicly, and when

| Claim | Allowed when |
|---|---|
| Cost per accepted outcome and reusable factory templates for product work | Now, once the public-readiness gate passes, with real numbers from `loom-core` and not before the cost-event slice exists |
| "This function runs on Loom" for any non-product function | One factory for that function has run on our own company for at least 8 weeks, its loops sit at the supervised level or above on evidence, its context score trends up, and cost per accepted outcome including human minutes is recorded [H] |
| A public template for a function factory | The claim above holds, plus a written case with the numbers and the failures |
| "Autonomous" for any loop | The autonomous level's evidence in the table below is met |

Until a claim is allowed, say "assisted and strongly process-driven". Simulated reviews and market figures are never offered as proof.

## Operating principles, and how each is enforced

| Principle | Mechanism in the repo | Gap today |
|---|---|---|
| 1. Founder stays in the control plane | Decision-rights table below, a "Needs human" queue, gate wait time measured | Gate time is not measured; the founder is the only approver |
| 2. Dogfooding is sacred | Every PR traces to an order; share of merged PRs from orders is a tracked metric | Order 001 is not runnable yet; the ledger is manual |
| 3. Progressive autonomy, never fake autonomy | Autonomy level on every loop, with promotion criteria (below) | No `autonomyLevel` field in the loop schema yet |
| 4. Context quality leads | Context score and freshness reviewed before velocity or revenue | Scoring is a manual rubric; all packs are at 0.0 |
| 5. One operating system | Every factory uses the same primitives, schemas and gates; no private process | Only one factory exists |
| 6. Existing tools stay | Adopt-first rule; adapters rather than replacements | Adapters not built |

### Autonomy levels

Label every loop with one level. A loop moves up only on evidence. Numbers are hypotheses.

| Level | Meaning | Promotion evidence |
|---|---|---|
| A0 Manual | A human does the work; Loom records it | n/a |
| A1 Assisted | An agent drafts; a human runs every gate | 10 runs recorded with cost and result |
| A2 Supervised | An agent runs the loop; a human approves the exit | Closure rate at least 90% over the last 20 runs, cost within ceiling, no gate escapes |
| A3 Autonomous | The loop closes without a human on low-stakes work; humans sample reviews | Closure rate at least 95% over 50 runs, zero stop-the-line escapes, context score above threshold, and a founder sign-off |

Until a loop reaches A2 on evidence, call it "assisted and strongly process-driven".

## The founder control plane

The founder sets direction, designs factories, governs high-stakes gates and improves the operating system itself. Everything else is delegated to factories under policy.

| Decision | Founder approves | Delegated to | Gate |
|---|---|---|---|
| Direction and roadmap priority | Yes | | Weekly planning |
| Harness policy and permissions | Yes | | Policy change needs human approval |
| Spec and schema changes | Yes, via RFC | Spec editor when named | RFC |
| Releases and public claims | Yes, until marketing reaches A2 | | Release gate G7 |
| Pricing, contracts, capital | Yes | | Founder only |
| Hiring and contractors | Yes | | Founder only |
| Severity-1 incident communication | Yes | | Incident gate |
| Low-stakes order acceptance | | Inspector, with sampled human review | Acceptance gate |

A single approver is a bottleneck and a single point of failure. Measure gate wait time, batch reviews at fixed times, and name a delegate for absences. A solo founder also cannot review their own pull requests, so rely on required checks and the independent inspector, and treat a human second reviewer as the next hire or contractor.

## Phase 0 scorecard

Success for Phase 0 is that the product factory reliably improves itself, with measurable context quality and loop closure. Baseline in week 2, then trend weekly. Targets are set after the baseline.

| Metric | Why it matters |
|---|---|
| Context quality score, average and freshness compliance | The leading indicator |
| Loop closure rate | Share of loops that reach their exit gate without escalation |
| Dogfood coverage | Share of merged PRs that trace to an order |
| Decision coverage | Share of significant decisions recorded with a trace |
| Cost per accepted outcome, with human minutes | Economics |
| First-pass yield | Quality of the line |
| Founder gate wait time | Control plane health |
| Autonomy level per loop | Honesty check |

Success for the phase: a positive trend on at least three of the first four, no stop-the-line escape, and every loop labelled with its true level.

## Other factories: sketches

Each new factory gets its own value stream and first gate, on the same primitives. These are sketches to design later, not commitments.

| Factory | Value stream | First gate |
|---|---|---|
| Marketing | Research, narrative, campaign, publish, measure, learn | No unverified claim ships |
| Sales | Qualify, propose, close, hand off | Quote reviewed against cost evidence |
| Customer success and support | Intake, triage, resolve, learn | A resolved case feeds a context update |
| Reliability and SLA | Monitor, detect, respond, review | Postmortem produces a tracked order |
| Scale and operations | Plan capacity, budget, hire, review | Spend against ceiling per function |

The 13-stage chain in the [roadmap](roadmap.md) and [architecture](architecture.md) is the product factory's value stream, not the shape of every factory.

## Where this changes earlier drafts

These are proposals. Nothing in the vision, roadmap or spec has been edited.

1. **Primitive count. Decided 2026-11-28:** five primitives, as the founder drew them, and one unit of work. The Outcome Order is a core spec object that every factory moves and all five primitives act on, so a campaign, a support resolution and a feature are all orders. It is not a sixth primitive, and the primitive list stays closed: new ideas become objects.
2. **Two audiences. Decided 2026-11-28:** one system, narrow public door. The public message is product work: cost evidence and reusable templates. "Every function as a factory" is the long-term thesis, shared as templates only after we have proven it on ourselves.
3. **Repo visibility. Decided 2026-11-28:** the repo is public but unannounced. This replaces the earlier choice to stay private through Phase 0. Announcement waits for the [launch gate](roadmap.md#public-repo-hardening-and-launch-gate). Phase 0 is still internal in practice: no outreach, no promises.
4. **Factory definition.** Broaden "factory" to any function with context, harness, loops, economics and meetings. Keep the supply-chain stages as the product factory's template.
5. **Autonomy labels.** Add an `autonomyLevel` field to the loop contract through an RFC. Until then, record it in the factory sidecar.
6. **Roadmap mapping.** Founder Phases 1 and 2 describe internal factories, which the roadmap does not cover. Add them as a track alongside the outside-user phases, gated on first users.
7. **Money.** Loom still never holds money. The company's own billing runs on its existing tools, outside the spec.

## Next steps

1. Decide points 1 to 3 above.
2. Add the autonomy level and scorecard to the `loom-core` factory files and baseline in week 2.
3. Draft the loop-contract RFC for `autonomyLevel`, alongside the extensions RFC.
4. Done: the roadmap describes a public but unannounced repo and has the internal-factories track.
5. Revisit marketing and support factories only after the first outside users.
