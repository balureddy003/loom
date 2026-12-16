> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000040 — first real local-model software order

## Context read

- Orders 037–039: baseline run, measured candidate, and bounded executor are prerequisites.
- `runtime/README.md`: `loom run`, status, gate, journal, cost and receipt workflows.
- `factories/loom-core/policy/gates.yaml`: independent verification and human gates.

## Acceptance restated

Run one representative real software task with the selected local model, preserving every boundary and comparing measured results against the existing executor baseline.

## Route

Choose a small change with a deterministic test in a disposable branch/worktree. Use the order-specific acceptance test and ceiling. Preserve blocked attempts and failures. Human inspects the final diff and verifies the receipt. If the model cannot finish within limits, record a no-go; do not quietly switch executors.

## Estimate and dependencies

- Estimate: 6.0 placeholder units; ceiling 8.0; estimate, not measured.
- Depends on ord_000039.
- This order tests one task only; it does not prove general coding quality.
