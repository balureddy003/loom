# Brief 01: Strategic level

**Status:** draft, hypotheses to test. **Owner role:** design lead with the economics workstream.

## Who

Founder as owner, CTO or VP Engineering, managing partner of a services firm, finance or FinOps lead. They own the budget and the pricing decisions. They are short on time and read dashboards in minutes, not hours. They do not operate the line.

## Promise

One screen answers whether AI spend is turning into outcomes, and what to do about it.

## Today

Spend shows up as a vendor invoice, with no link to what shipped. Leaders compare seat counts and anecdotes. Clients ask for an AI discount and there is no evidence to answer with. Fixed-bid projects overrun and nobody can say which step leaked margin. (Simulated reviewers raised all of these; confirm in interviews.)

## Jobs to be done

1. Decide whether AI spend is worth it, this week.
2. Price or reprice an outcome with confidence in the margin.
3. Prove productivity or margin to a client, a board or an auditor.

## Moments that matter

| Moment | Trigger | Designed experience | Surface | Feeling to aim for |
|---|---|---|---|---|
| Monday check | Opens Loom | In 10 seconds names the biggest problem: a stage ribbon with health dots, margin this period, open stops, cost against ceiling | Control tower | In control |
| Cost question | "Where did the money go?" | One drill from period margin to an order to a stage, with agent spend and human minutes side by side | Economics, Order detail | Clear |
| Repricing | Margin under target | Edit a catalog price and see predicted cost P50 and P90 and the margin band move live | Quote builder | Confident |
| Client ask | Client demands an AI discount | Export a productivity evidence summary for one account against a human baseline | Evidence export | Armed |
| Quarterly review | Board or partner meeting | A shareable, read-only view, same numbers, no extra work | Control tower | Prepared |

## Never make them learn

Stations, routing, loop contracts, schemas, or the YAML behind any view. They see outcomes, cost and margin.

## Vocabulary shown

Order, outcome, cost, margin, ceiling, late. Station and lifecycle terms stay in tooltips.

## Success measures (hypotheses)

| Measure | Target | How measured |
|---|---|---|
| Control tower comprehension: names the biggest problem in 10 seconds | 80% of testers | Moderated test |
| Time from "where did the money go" to the answering order | Under 90 seconds | Task 2 in [ux.md](../ux.md) |
| Reprice an item to a 30% margin and read the effect correctly | 4 of 5 testers | Task 4 in [ux.md](../ux.md) |
| Share of decisions made while cost was visible | Over 90% | Product telemetry, opt-in |
| Productivity evidence export accepted as usable | 3 of 5 services leads say they would send it | Interview |

## Customization

**Ring 1.** Choose views, thresholds, currency and units, the margin target, and which stages appear. Theme through tokens. No code.

## What this requires of the product

- Cost events that include human minutes, joined to Outcome Orders.
- A margin view per client and per order, with private margin data separable from what a client sees.
- An export with a human baseline. This is a new object; it does not exist in the spec yet.
- Event data trustworthy enough to show a client.

## Risks and open questions

- Human minutes are self-reported and easy to game. Decide what is measured and what is entered.
- Money handling is out of scope. Loom records price and acceptance only.
- A baseline comparison can mislead if the baseline is weak. Show its source.
- Persona-aware card ordering on the Control tower: confirm or fix a single layout for v1.

## Test tasks

Tasks 2 and 4 from [ux.md](../ux.md), plus: "Prepare the numbers you would show a client who asks for a 20 percent AI discount."

## Inputs

[Agency review](../reviews/boutique-agency.md), [outsourcer review](../reviews/offshore-outsourcer.md), [synthesis](../reviews/synthesis.md). Simulated; verify with real firms.
