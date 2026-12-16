> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000037 — first multi-file Loom dogfood order

## Context read

- `docs/readiness/synthesis.md`: the current real-order evidence is a small first order; multi-file work and long runs are not yet demonstrated.
- `runtime/README.md`: the local engine, current executor, independent gate runner, cost plugin, resumable journal, and signed-receipt commands.
- `factories/loom-core/orders/028-signed-receipts.yaml`: offline-verifiable receipt capability.
- `factories/loom-core/policy/gates.yaml`: current blocking gates and manual boundaries.

## Acceptance restated

Prove the existing local platform on one bounded multi-file change to Loom. A model's claim must not substitute for independent gate output, and a receipt must be verifiable offline.

## Route

After order 036 is accepted, select one small change with a meaningful test and no protected-file edits. Write and accept its own Outcome Order before running it. Use only the currently supported executor and user-configured runtime; do not inspect or copy credentials. Stop at the order's ceiling. Human review remains the acceptance authority.

## Estimate and dependencies

- Estimate: 5.0 placeholder units; ceiling 8.0; estimate, not measured.
- Depends on ord_000036 and ord_000031.
- This order does not claim ten-order yield or production readiness.
