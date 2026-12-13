# Plan: ord_000033 — first-run generative UX

## Context read

- `loom-ui/WORKBENCH.md`: example-only scope and integration limits.
- `docs/ux-patterns.md`: one clear next action, refusal truth, and evidence beside claims.
- `docs/readiness/product-experience.md`: research is simulated; do not treat persona reviews as user evidence.
- `docs/reviews/ux-mock-panel-review.md`: the workbench and solo-maker flows remain separate; panel findings are simulated.
- Context packs: `product-context`, `engineering-conventions`, `definition-of-done` (all version 0.1.0).
- Operational constraints: WIP before this order was 2 of 3; this order occupies the third slot. The only other ready order, ord_000005, remains blocked on founder input.

## Acceptance test restated

Give new users one clear entry point, label the workbench as a scripted walkthrough, expose factory setup as the alternate path, and make the post-approval decisions action visibly work on a narrow viewport.

## Route and implementation

Build a minimal first-run page at `/` using existing Loom UI components. Use one primary CTA for the guided scripted workbench, one secondary CTA for factory setup, and concise example-data limits. Route the workbench brand back to `/`. Wire the delivery decision CTA to open the narrow-screen context drawer as well as select the Decisions tab. No dependencies or backend changes.

## Estimated cost and ceiling

Estimate: 2.0 placeholder units. Ceiling: 3.0. Price: 4.0. Actuals remain unrecorded until the work is inspected.

## Risks

- A new front door may overstate which experience is the real product; label the walkthrough and setup accurately.
- Product research in this repo is explicitly simulated. This is a prototype interaction improvement, not validated market fit.
- Browser screenshot review will use the available phone-sized viewport; desktop/tablet evidence is not part of this order.
