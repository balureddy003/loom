---
description: Inspect the current branch against an order's acceptance test
argument-hint: <order id or path>
---
Use the inspector subagent on order $ARGUMENTS and the current branch diff against main.
Run the gates in factories/loom-core/policy/gates.yaml that can be run locally (YAML and JSON parse checks, link check by inspection). Return ACCEPT or REJECT with a checks table and minimal fixes. Write nothing.
