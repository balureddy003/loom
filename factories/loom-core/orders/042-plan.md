> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000042 — local meeting notes to candidate Outcome Orders

## Context read

- `docs/roadmap.md`: Meeting Templates are a primitive; external meeting adapters belong to later roadmap milestones.
- `docs/backlog.md`: meeting template schema/runner and transcript ingest remain unimplemented.
- `docs/vision.md`: the product's unit of work is the Outcome Order.
- Orders 036–041: local-only order creation, execution, evidence, cost, and pilot rules.

## Acceptance restated

Use a versioned template to structure local meeting records into source-linked, human-approved candidate orders. Preserve traceability and keep generation separate from execution.

## Route

Start with a local file input and a fixed template. Extract decisions, actions, unknowns, and candidate acceptance criteria with source spans. Require a person to resolve ambiguity and approve the final order. Do not add Fireflies, Otter, or another external connector in this order; do not edit `spec/` or policy without a separate approved order.

## Estimate and dependencies

- Estimate: 8.0 placeholder units; ceiling 10.0; estimate, not measured.
- Depends on ord_000041.
- No candidate is auto-accepted or run.
