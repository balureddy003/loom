# Brief 04: Buyer level

**Status:** draft, hypotheses to test. **Owner role:** design lead with the Outcome Orders workstream.

## Who

The person paying for an outcome: a client of an agency or studio, a customer ordering a customization from a product company, an internal stakeholder who requested a feature. Often not technical. Never wants to see how it is made.

## Promise

Know what I get, by when, and what happens if it is wrong.

## Today

A statement of work with vague scope, estimates that slip, and a handoff that arrives with no clear way to say it is not what was asked. Payment is tied to time, not to a result. (Hypotheses; the reviewers disagreed on how soon buyers want outcome pricing.)

## Jobs to be done

1. Understand exactly what I am buying before I commit.
2. Check it against something I can understand.
3. Say "no" cleanly, and get a fix or a refund without a fight.

## Moments that matter

| Moment | Trigger | Designed experience | Surface | Feeling to aim for |
|---|---|---|---|---|
| Quote | Receives an offer | A short page: the outcome in plain words, the acceptance check, price, delivery time, warranty. Understood in 5 minutes | Quote page | Clear |
| Waiting | Work in progress | A status line with a date and the next step. No station or agent detail | Order status | Calm |
| Delivery | Work arrives | The acceptance check shown with its result, and how to try it myself | Order status | Informed |
| Accept or reject | Decides | Two clear actions. Reject asks for a reason in plain words and opens a return order | Order status | In control |
| After | Something breaks in warranty | One button reports it and shows the warranty terms and expected response time | Service queue | Protected |

## Never make them learn

Anything about agents, cost, stations or Loom itself. They never see margins, costs or internals.

## Vocabulary shown

Outcome, check, price, delivery date, warranty. Nothing from the Loom model.

## Success measures (hypotheses)

| Measure | Target | How measured |
|---|---|---|
| Buyer understands and accepts a quote | 5 minutes (P50) | Moderated test |
| Can restate what they are buying and how it is checked | 4 of 5 testers | Interview after the quote |
| Reject flow completes without help | 4 of 5 testers | Moderated test |
| Disputes per 100 orders | To be measured | Return orders |

## Customization

**Ring 1.** The maker brands the buyer page and chooses wording, currency and delivery-window rules through configuration. Nothing technical is exposed.

## What this requires of the product

- A buyer view that is read-only for quote and status, with no costs or internals.
- A way for people without git access to place and review orders. Until Cloud exists this needs an inbox adapter, such as email or a form, or the buyer experience is CLI-only for technical buyers.
- Acceptance checks written so a non-engineer can follow them.
- Return orders with cause codes.

## Risks and open questions

- **How big is the buyer view in v1.** Options: read-only quote and status page, CLI-only for technical buyers, or a hosted portal in Cloud only.
- Loom never holds money. Payment happens elsewhere and Loom records acceptance.
- A check the buyer cannot understand is not a real acceptance test. Test wording with non-engineers.
- Who owns the output and who carries liability. Needs lawyer-reviewed clause packs.

## Test tasks

"Read this quote and tell me what you will get, when, and what happens if it is wrong." Then: "The result is not what you wanted. Say so and find out what happens next."

## Inputs

[Agency review](../reviews/boutique-agency.md) (ownership and contracts), [outsourcer review](../reviews/offshore-outsourcer.md) (liability), [SaaS review](../reviews/indie-saas-vendor.md) (customer intake). Simulated.
