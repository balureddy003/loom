# Review: small independent SaaS vendor (simulated)

## 1. Who I am and how we make money

*Simulated composite persona, not a real person.* Co-founder and engineering lead at a 6-person ISV: one B2B SaaS product, about 300 paying customers, per-seat pricing. We use Claude Code and Cursor daily.

Revenue is recurring seats. Margin leaks through support tickets and one-off customer customizations, which we usually do free to keep an account. Pricing is moving around us (Bain reports most vendors are going hybrid, not fully outcome-based: [Bain](https://www.bain.com/insights/per-seat-software-pricing-isnt-dead-but-new-models-are-gaining-steam/); [Oliver Wyman](https://www.oliverwyman.com/our-expertise/insights/2026/oct/managing-ai-pricing-transition-beyond-seats.html)). I have no data on small-vendor outcomes; that part is informed opinion.

## 2. Top 6 pain points, ranked

1. **Custom requests eat the roadmap.** A big account asks for "just one field and a report". It becomes a branch we never merge, and nobody is paid for it.
2. **Support tickets pull engineers off planned work.** Triage and small fixes land on the same 4 people.
3. **No link between AI spend and shipped value.** Claude and Cursor bills grow; I cannot say what a shipped feature cost.
4. **Seat pricing doesn't capture value** from heavy users or bespoke work. We can't price a customization without a sales negotiation.
5. **Inconsistent agent quality.** Each dev prompts differently, and review load falls on me.
6. **Tribal knowledge.** Conventions and per-customer quirks live in heads and Slack.

## 3. Fit table

| # | Pain | Score | Evidence |
|---|---|---|---|
| 1 | Custom requests | 2 | Outcome Orders plus Outcome Catalog (`factory.yaml` `catalog`, `operations.yaml` `catalogDetails`: price, ceiling, SLA, warranty). The shape is right. Nothing handles per-customer variants or merging them into one codebase. |
| 2 | Support load | 1 | Return Orders and the Service station exist (`architecture.md`), but they are marked "proposal: schemas not yet written". No helpdesk intake. |
| 3 | Cost to value | 2 | Cost ceilings, stop-the-line, cost per accepted outcome (`operations.yaml` `economics`). Tracking is manual cost notes in PRs until a runtime exists. |
| 4 | Pricing | 1 | Catalog gives list prices. Billing is a non-goal (`vision.md`). It does not help me bill a customer on top of seats. |
| 5 | Agent quality | 2 | Harness policy, gates, `/inspect-order`, acceptance tests. Good ideas, but I already get most of this from CLAUDE.md, CI and review. |
| 6 | Tribal knowledge | 3 | Context Packs with scores and write-back, `/context-score`. This is the part I would use first. |

**Can Outcome Orders and the Catalog let me sell customizations as priced outcomes?** Partly, in concept. An order with acceptance test, price, ceiling and warranty is exactly how I would scope a customer request. But the catalog in `loom-core` is for building Loom (spec schema, ADR, adapter). It is not a catalog of customer-facing features. Three gaps:

- Customer-specific work must live in my one shared product. There is no model for feature flags, tenant config or "this customization stays in the core product".
- Buyers are not git users. The architecture lists "how orders from outside the repo are represented" as an open question.
- Warranty means I own maintenance of every sold customization forever. Loom models the reserve but doesn't reduce the burden.

**Does the factory model help a product company or only a services firm?** The vision targets "solo makers and small services firms" first. Margin per order, make-to-order, and a warranty reserve map cleanly onto services. For me, one product with 300 tenants, make-to-stock and a single roadmap matter more. The model also assumes orders are independent units. In a product, they are changes to a shared codebase that interact. I read this as services-first with a product mode that is sketched, not designed.

## 4. 30-day pilot, and what I need to see

**Pilot.** One engineer, one product repo. Pick 3 to 5 real small customization requests and write each as an Outcome Order with an acceptance test and cost ceiling. Add one Context Pack for our conventions. Run them with Claude Code through the slash commands. Track units spent against ceiling and first-pass yield by hand.

**Keep going if:**
- First-pass yield is at least 60% (the Loom commissioning target) on our own work.
- Writing an order costs under 20 minutes and under the reviewer time it saves.
- Cost per accepted order is visibly under what a dev-day costs us.
- I can quote one customer a fixed price from the catalog and the acceptance test holds up.
- No new tool needs a daily login.

## 5. Objections and deal-breakers

- **Overhead for 6 people.** Orders, ledger, WIP limits, and meeting templates are a lot of ceremony. Today everything is manual (`CLAUDE.md`: "Nothing enforces these automatically"). That is a part-time job for someone.
- **Duplicate tooling.** We have GitHub issues, Linear, and Claude Code. The order file and ledger overlap with all three. If Loom doesn't read from and write to Linear, it is a second backlog. Linear and Jira adapters are only planned for M7.
- **Learning curve.** Thirteen supply chain stages and a dozen personas is far more vocabulary than I want to teach 6 people.
- **Token cost.** Planner, builder, inspector and packager as separate agent runs multiplies tokens. Loom may add critique loops that cost more than my devs doing it directly. I have no evidence either way; the pilot has to measure it.
- **Maintaining the factory.** Factory YAML, operations.yaml, policy and context packs are a codebase of their own. Someone must keep them in sync with the product.
- **Maturity.** Pre-alpha, no runtime. I won't build a business process on it yet.

## 6. Fluff or over-engineered, and what is missing

**Fluff for me:** marketplace, Loom Cloud, retire-and-recycle, supplier scorecards, the 12-persona journeys, the control tower for a team that fits in one room. The manufacturing metaphor adds nouns (andon cord, commissioning IQ/OQ/PQ) I don't need to cut costs.

**Missing:**
- A customer-facing intake: a form or support-ticket-to-order path.
- A tenant-aware customization model, so a priced custom order lands in the core product behind a flag.
- A way to bill: even a CSV or Stripe usage export of accepted orders so I can add it to a seat invoice.
- A support ticket loop (Service/Return) that works today, not in M8.
- A real cost number from Claude Code sessions instead of estimates.
- A product-company factory template (this is the one thing the repo should ship as a second example).

## 7. Verdict: **Watch** (pilot the ideas, not the platform)

**Most important change:** ship a second factory template aimed at a product company, `saas-product-line`. It should include a catalog of customer-facing outcomes (customization, report, integration, bug fix), a ticket-to-order intake from Linear or Zendesk, and a rule that every sold customization ships behind a flag in the shared codebase. Without it, I cannot tell whether Loom is for me.

**Two more:**
1. Make cost tracking real early. Read Claude Code usage data into `cost-event` so "cost per accepted outcome" is a measurement, not a PR note. That single number is why I would come back.
2. Provide a lightweight mode: one order file, one acceptance test, one cost ceiling, no stations or WIP limits. Prove the order idea in a day, then add structure only when it hurts.

I'd revisit when a runtime, a Linear adapter and a measured first-pass yield exist.
