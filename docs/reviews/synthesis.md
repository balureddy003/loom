# Synthesis: five simulated company reviews

Five fictional reviewers, each a composite of a type of independent software company, read Loom and scored how well it addresses their top pains. They are not real people. Two of the five ran no web research, and the other three ran one or two searches, so treat everything here as hypotheses to test with real interviews, not as validation.

Individual reviews: [boutique agency](boutique-agency.md), [offshore outsourcer](offshore-outsourcer.md), [product studio](product-studio.md), [regulated software house](regulated-software-house.md), [indie SaaS vendor](indie-saas-vendor.md).

## Verdicts

| Reviewer | Verdict | Mean fit (0 to 3) | Top pain | Single change that would move them |
|---|---|---|---|---|
| Boutique agency (25 people) | Watch | 1.8 | Fixed-bid margin leakage | A minimal runtime that tracks agent spend plus human minutes per order against a ceiling, per client |
| Offshore outsourcer (800 engineers) | Watch | 1.8 | AI discount pressure with no proof of productivity | A "Productivity Evidence" export comparing agent cost and effort to a human baseline |
| Product studio (12 people) | **Pilot** | 1.8 | Scope drift and re-bootstrapping every engagement | A real web-product Factory Template that instantiates in under an hour |
| Regulated software house (90 people) | Watch | 1.5 | Auditable evidence for change control | A tamper-evident event log: hash chain, mandatory signatures, published head hash |
| Indie SaaS vendor (6 people) | Watch | 1.8 | Customer customizations eating the roadmap | A `saas-product-line` template with ticket-to-order intake and flag-based customizations |

Means are my arithmetic over each reviewer's six scores. Only one score reached 3: the SaaS vendor on tribal knowledge, answered by Context Packs. No reviewer rejected the direction. Nobody would adopt it today, mainly because the runtime does not exist.

## Does the vision align with their pain?

**Partly.** The shape fits the pains. The headline does not.

- **Fits:** cost per accepted outcome, cost ceilings, Context Packs, harness policy, and the Outcome Order as a priced, tested unit. Every reviewer scored these 2 or better.
- **Does not fit yet:** the "factory OS" and 13-step supply-chain framing. Four of five reviewers called parts of it fluff for a company their size: commissioning, marketplace, supplier scorecards, retire/recycle, and meeting templates as a headline primitive.
- **Implication:** the entry point customers want is smaller than the vision. They want to know what an AI-built outcome costs, prove it, and reuse a setup. Outcome pricing and the full chain come after that. This agrees with the roadmap's kill criterion for outcome pricing.

## What several reviewers asked for

| Theme | Raised by | Proposed response |
|---|---|---|
| Real cost tracking, including human time | Agency, SaaS, Offshore | Ship cost events from Claude Code usage first. Add `humanMinutes` to CostEvent. |
| Ready-made vertical templates | Agency, Offshore, Studio, SaaS | Build templates for specific firm types before the marketplace: web-product studio, agency, services firm, SaaS product line |
| A Client or tenant object | Agency, Offshore, Studio, Regulated | Add `Client` to the spec with per-client policy, model, region and data-class rules, and client-visible versus private margin data |
| Handoff and service tail | Studio, Agency, Offshore | Build the Deliver, Service and Return stations as a priced handoff package, not only a concept |
| Evidence an auditor or client accepts | Regulated, Offshore | Make the event log tamper-evident and ship an evidence bundle and control mapping in the free tier |
| Less vocabulary on day one | Agency, SaaS, Studio | Add a lite mode: one order, three nouns (order, context, cost), with the rest revealed on demand |
| Clear ownership and liability | Agency, Offshore, Studio | Add contract clause packs and an IP and data policy pack, reviewed by a lawyer |
| Enterprise basics not behind a paywall | Offshore, Regulated | Revisit the Cloud boundary: a self-hosted harness profile with audit export in the free tier |

## Recommended changes, in order

1. **Reorder the roadmap around cost evidence.** First deliver: cost events, cost per order against a ceiling, and an exportable report. Reviewers valued this over the dashboard or marketplace. The roadmap already puts economics ahead of the control tower, so this strengthens that call.
2. **Ship one real template: `web-product-studio`.** It is the only reviewer type that said pilot, and its checklist is concrete: deployable skeleton, pre-priced catalog items with acceptance tests, client context pack, harness policy, handoff station.
3. **Add a lite mode.** `loom order new` with a single order and three nouns. Hide factories, stations and lifecycle until asked.
4. **RFC: the Client object and `humanMinutes` in CostEvent.** Small spec changes that unblock agency, studio and outsourcer use.
5. **RFC: tamper-evident event log.** Hash chain, mandatory signature on human approvals, external head hash. It is cheap to design now and costly to retrofit.
6. **Add identity, separation-of-duties and model-provider rules to the harness policy schema.** Required before any regulated or enterprise pilot.
7. **Second templates:** `agency` (with IP and data policy pack) and `saas-product-line` (ticket to order, feature flags).
8. **Trim the headline.** Lead the README and vision with cost per accepted outcome and reusable factory templates. Keep the supply chain as the longer-term model.
9. **Hold:** marketplace, Cloud pricing, supplier scorecards, retire/recycle and commissioning ceremony until a pilot asks for them.

## Where the reviewers disagree

- **Outcome pricing:** the SaaS vendor and outsourcer want it for customizations and gain-share. The agency and studio mostly want cost control first.
- **Hosted versus local:** the regulated house and the outsourcer need audit and tenancy, which the architecture ties to paid Cloud. The SaaS vendor and studio want nothing hosted at all.
- **Meetings:** one reviewer called meeting templates fluff, while the roadmap keeps them as a primitive.

## How to test this with real people

1. Interview three real firms of each type. Ask about their last fixed-bid overrun, how they answer client AI-discount requests, and what an auditor asked for last year.
2. Show only the lite-mode flow and the cost report. Do not show the supply chain.
3. Success signal: at least one firm per type agrees to a two-week pilot on a real project.
4. Failure signal: firms say they would use Claude Code and GitHub as they are, and cost tracking alone does not change their decision.

## Limits of this review

The reviewers are simulated, so they reflect the model's picture of how such firms behave, not data. The review files cite few external sources. The agency review cites none, and the regulated-house review links two EU regulations without having searched. Figures should be checked before anyone quotes them.
