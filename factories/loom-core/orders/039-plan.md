> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000039 — add a bounded local-model executor

## Context read

- `runtime/bin/engine/executors/command.mjs`: the current generic command executor reports actions; the engine honestly documents that reported actions are not equivalent to tool-call enforcement.
- `runtime/bin/engine/plugins.mjs`: policy checks and cost reservation are engine plugins; inspect the real enforcement boundary before design.
- `factories/loom-core/orders/032-plan.md`: adapter neutrality is only proposed in RFC-8 and has known non-Claude enforcement limits.
- Order 038 benchmark and hardware decision are mandatory inputs.

## Acceptance restated

Add one local model path only if measurement justifies it. Keep model output untrusted, host-validated, resource-bounded, and independently verified.

## Route

Write a design note first to show how model proposals are applied without giving the model arbitrary shell or filesystem access. Reuse the existing executor seam where possible. If safe enforcement requires changes to `policy/`, `spec/`, or the adapter contract, stop and prepare a separate approval request rather than weakening the boundary.

## Estimate and dependencies

- Estimate: 8.0 placeholder units; ceiling 10.0; estimate, not measured.
- Depends on ord_000038 and ord_000032.
- No model integration starts if the benchmark has no passing candidate.
