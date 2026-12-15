> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000036 — local order operations in the tower UI

## Context read

- `runtime/README.md`: `loom serve --write` explicitly enables the local write API.
- `runtime/bin/lib/write-api.mjs`: same-origin, loopback, ephemeral token, request limits, and typed order/cost/state routes already exist; failures write nothing.
- `runtime/web/`: the existing local tower UI is served on the same origin as its API.
- `factories/loom-core/orders/035-plan.md`: the Next.js Workbench connection remains read-only; keep write controls in the tower UI to avoid a cross-origin write proxy.
- `factories/loom-core/operations.yaml`: total active-order limit is three.

## Acceptance restated

Add a small local operator surface for the existing opt-in write API. Preserve read-only as the safe default, keep write credentials ephemeral, and do not combine authoring with execution.

## Route

Extend `runtime/web/` to use the existing `/api/v1/write` endpoints only after the operator starts `loom serve --write`. Reuse server-side validation and state-transition guards. Do not add new endpoints, shell execution, or a write proxy in `loom-ui`. If any acceptance gate needs a schema or policy change, stop and request maintainer approval as a separate order.

## Estimate and dependencies

- Estimate: 5.0 placeholder units; ceiling 8.0; estimate, not measured.
- Depends on ord_000035 and ord_000031.
- This draft cannot start until dependencies are accepted and WIP is below the limit.
