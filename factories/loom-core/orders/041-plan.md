> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000041 — ten-order loom-core pilot batch

## Context read

- `docs/roadmap.md`: M3 calls for ten real loom-core Outcome Orders with cost and gate results; the roadmap does not claim production readiness from a demo.
- `docs/readiness/synthesis.md`: the current evidence does not yet cover multi-file work, sustained runs, or first-pass-yield measurement.
- `factories/loom-core/operations.yaml`: commissioning lifecycle, no paid orders, default per-order cost ceiling, and WIP limits.
- Orders 037–040: baseline, local-model evaluation, integration, and one local-model task proof.

## Acceptance restated

Run ten small internal orders in sequence and publish a source-backed measurement report. Human signoff decides whether evidence supports a next lifecycle step.

## Route

Create and accept each child Outcome Order before its run, with a separate cost ceiling and acceptance test. Run only one at a time. Record first-pass gate outcomes, rework, time, and cost source. Stop the batch if a safety or cost gate fails; a partial batch is reported as incomplete and is not a pass.

## Estimate and dependencies

- Estimate: 16.0 placeholder units; ceiling 20.0; estimate, not measured.
- Depends on ord_000040 and accepted commissioning/security prerequisites.
- This order does not authorize paid orders, public launch, or a lifecycle transition.
