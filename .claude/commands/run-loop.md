---
description: Run the order's loop contract (plan, act, critique, improve)
argument-hint: <order id or path>
---
Run the loop for order $ARGUMENTS.
1. Open the order and its `loop` file under factories/loom-core/loops/.
2. Create branch `order/<id>-<slug>` (never work on main).
3. Execute steps in order: act with the builder or spec-author subagent, critique with the inspector subagent, improve with fixes only. Stop at budget.maxIterations or at the cost ceiling.
4. After each iteration, print: iteration number, metric status, estimated cost so far.
5. On exit, report success or follow the loop's escalation. Do not push or merge.
