> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan: ord_000038 — benchmark a lightweight local coding model

## Context read

- `docs/architecture.md`: keep the local model behind the execution boundary; context and evidence remain reviewable.
- `docs/readiness/synthesis.md`: the current product has one supported executor and no proof for multi-file work.
- `factories/loom-core/orders/032-plan.md`: non-Claude executor actions and sandbox enforcement have known limits.
- The founder requested measurement of a very lightweight local model on the current machine.

## Acceptance restated

Measure candidate small coding models on the target machine, using a fixed task set and independent checks. Recommend a measured go/no-go before implementation.

## Route

Record the current machine's hardware profile, then research current small open-weight candidates and runtimes, verify licences and download sources, and run the same local-only tasks against each. Capture resource usage and independent gate outcomes. If a safe local runtime is unavailable, stop with the evidence and do not install or run a model.

The founder selected the current machine. Record its hardware and available memory again at benchmark time before selecting candidates.

## Estimate and dependencies

- Estimate: 3.0 placeholder units; ceiling 4.0; estimate, not measured.
- Depends on ord_000037.
- The founder selected the current machine as the target.
