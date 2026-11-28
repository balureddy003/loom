# Review: boutique custom software agency

*Simulated expert review. The persona is a fictional composite, and nothing here is a real person's statement. No web research was done for this review. Anything about market behavior is my informed opinion, not a verified fact. Loom claims are checked against the repo as of today (pre-alpha, no runtime).*

## 1. Who I am and how I make money

I am the managing partner of a 25-person web and mobile agency serving startups and mid-market clients in the US and EU (simulated composite). Revenue is roughly half fixed-bid and half time-and-materials (T&M). Fixed-bid margin comes from estimating well and controlling scope. T&M margin comes from utilization and blended rate. Both are exposed to the same thing: clients now assume AI makes software cheap, and they ask why a rate card still exists.

## 2. Top 6 pain points, ranked

1. **Fixed-bid margin leakage.** Scope creep and rework show up as write-offs. Roughly one project in four finishes below target margin, and nobody knows why until the retro.
2. **Client pressure on rates and hours.** Clients ask for "AI discounts" and question T&M hours. This shows up as lower realized rate and shorter SOWs.
3. **Uncontrolled AI tool spend and inconsistent use.** Each dev uses a different agent and a different config. Token cost is not allocated to projects, so it is invisible in project P&L.
4. **Quality variance and review bottleneck.** Agent-written code floods senior review. Seniors become the constraint, and defects found after delivery come out of unbilled warranty time.
5. **Knowledge loss between projects and people.** Conventions, past decisions and client context live in heads and Slack. Onboarding a contractor costs one to two billable weeks.
6. **Proving value without a timesheet.** If I move toward outcome or milestone pricing, I need a defensible definition of "done" and a way to cost it. Today it is a PDF and a handshake.

## 3. Fit table

| # | Pain point | Score | Reasoning |
|---|---|---|---|
| 1 | Fixed-bid margin leakage | 2 | Outcome Orders bundle acceptance test, price and cost ceiling, and stop-the-line halts runaway cost (`docs/ux.md` 3.3, 3.7). That is the right shape. It models agent cost only, though, not human hours, which are most of my cost. |
| 2 | Client pressure on rates | 1 | The Outcome Catalog with P50/P90 cost against price (`ux.md` 3.4) helps me price by result. It gives me no client-facing artifact or contract language, and nothing exists yet to run it. |
| 3 | AI spend and inconsistency | 2 | The Agent Harness policy applied across tools and cost per accepted outcome (`vision.md`) is exactly my problem. It is unbuilt, and per-client allocation is not mentioned. |
| 4 | Quality and review bottleneck | 2 | Acceptance-test gates, first-pass yield and `human-review` gates in `factories/loom-core/factory.yaml` reduce what reaches seniors. Only as good as the tests I can write. |
| 5 | Knowledge loss | 2 | Versioned Context Packs with quality scores and write-back from retros (`vision.md`) map to this. They are plain files in git, which suits me. Unproven. |
| 6 | Proving value | 2 | Provenance records, warranty windows and Return Orders are a sensible vocabulary. The warranty is the maker's own, so the contract problem stays with me. |

No pain point scores 3. The ideas are well aimed, but there is no runtime (`README.md`: "The runtime does not exist yet"), so I cannot score anything as strong.

## 4. First 30 days if I pilot

I would not do it on a client project at first. Week 1: one senior reads the spec, and I pick an internal tool or a paid-discovery spike with no client IP in it. Weeks 2-3: write one Context Pack from our own conventions, define three or four recurring order types (bug fix under X hours, CRUD screen, test backfill, upgrade), and run each through the loop with a cost ceiling. Week 4: compare against the same task type done the normal way.

To keep going I need to see:
- First-pass yield I believe, measured on at least 20 orders, not a demo.
- Cost per accepted order that includes human review minutes, and a ceiling that actually stopped something.
- A new contractor productive faster with the pack than without.
- Setup under two days of senior time. The docs target "first accepted outcome" in 4 hours for a solo maker (`ux.md` section 6). I'll believe that when a stranger does it.

## 5. Objections and deal-breakers

- **Client data and IP.** Deal-breaker unless I can show clients a plain statement: what leaves their repo, to which model provider, retained how long. Local-first and files in git (`architecture.md` section 9) is a good start. Per-client policy and data-residency settings, which my EU clients will ask about, are not described.
- **Security.** The threat stance is honest and sensible (assume prompt injection, limit blast radius). I would still need a security questionnaire answer my clients' IT will accept. A pre-alpha open-source project with no audits will not pass one.
- **Pricing.** Free local core is fine. Loom Cloud pricing is unknown, and a per-seat model on top of agent spend would hurt thin margins.
- **Lock-in.** Low, which I like: Apache-2.0, plain files, export guaranteed. The real lock-in is my own process rewritten around Loom's vocabulary.
- **Effort to adopt.** Six primitives, a supply chain with 13 steps, factory lifecycle states. That is a lot of nouns for people who bill by the hour and hate process.
- **Trust in agents.** Clients decide this, not me. I need gates I can show them.
- **Who owns the output.** Silent in the docs. For work-for-hire contracts I need a clear line: no Loom or marketplace-template claim on client deliverables.
- **Contracts.** SOWs need acceptance criteria, warranty and liability language. Loom's "outcome" objects do not translate to MSA clauses, and "the maker owns the warranty" (`vision.md` non-goals) means all liability stays with me.

## 6. Fluff and gaps

**Over-engineered for me:** the manufacturing metaphor in full (commissioning, installation/operational/performance qualification, decommissioning), the marketplace, Make-to-stock thinking, and a "control tower" for a 25-person shop. Most of the supply chain (Retire, Recycle, Store) is irrelevant to a services firm. The `community-blueprint.html` is a strong market narrative but I do not need it to run a project.

**Missing:**
- Human time as a cost. Margin without it is fiction for me.
- A client as an object: per-client policy, data boundary, budget, and a client-visible status view.
- Estimation support: ingest a draft SOW or backlog and propose a fixed bid with a risk band.
- Import of my existing Jira/Linear tickets and time tracking. Adapters are planned for M7, far out.
- Multi-project portfolio view for margin by project, not by factory.

## 7. Verdict: **Watch**, moving to pilot if the runtime ships.

I cannot pilot a design document. The thinking is better than most, and the cost-per-accepted-outcome idea is the one thing I would pay attention to.

**Single most important change:** ship the smallest runtime that records cost per order (agent spend plus human minutes) against a ceiling, per client and per project, from my existing repo and ticket tracker, with no other primitive required. That alone moves me from watch to pilot.

Two more concrete changes:
1. Publish a "Loom for agencies" factory template, including a client-data and IP policy pack, an SOW-to-orders conversion flow, and sample contract clauses for outcome-based milestones and warranty, reviewed by a lawyer.
2. Cut the first-run vocabulary to three nouns (Context Pack, Order, Gate). Hide the supply chain and commissioning behind an advanced switch until a user asks for them.
