---
description: Plan an Outcome Order (pass an order id or file path)
argument-hint: <order id or path>
---
Use the planner subagent on order $ARGUMENTS.
1. Read factories/loom-core/factory.yaml, operations.yaml and the order file plus orders/ledger.yaml.
2. Check WIP limits and dependencies (dependsOn in factories/loom-core/orders/ledger.yaml).
3. Write a plan section into the order file or plan.md: acceptance checks, route, files, cost estimate vs ceiling, risks.
4. Set the ledger state to `ready` only if the estimate is under the ceiling; otherwise list the re-scope options.
Report the plan in under 30 lines.
