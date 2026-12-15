# Loom local-first build sequence

This is the founder-requested build program. Orders 035–042 are prepared as drafts. They have no recorded execution actuals. Order 034 is being resolved separately and must land before 035 can start. Orders 031 and 032 remain active prerequisites for the steps that reference them.

| Order | Outcome | Start condition |
| --- | --- | --- |
| 035 | Read real local Orders and WIP in the Workbench | 033 and 034 accepted, WIP available |
| 036 | Manage local orders through the opt-in tower write API | 035 and security gate 031 accepted |
| 037 | Complete one real multi-file Loom change with signed evidence | 036 and 031 accepted |
| 038 | Measure lightweight local coding models on the selected machine | 037 accepted |
| 039 | Integrate a resource-bounded local executor if the benchmark passes | 038 and extension contract 032 accepted |
| 040 | Complete one real local-model task with verifiable evidence | 039 accepted |
| 041 | Run a ten-order internal pilot and report measured cost, yield and rework | 040 accepted |
| 042 | Turn local meeting notes into source-linked candidate orders | 041 accepted |

## Learning path

1. Read the tower API through a local, read-only view and label example data.
2. Use the explicit write API for durable order operations while keeping execution separate.
3. Establish a real executor baseline with independent gates and an offline-verifiable receipt.
4. Compare local models on the target machine using fixed tasks and measured resource use.
5. Keep model proposals behind host-side permissions and independent verification.
6. Run the pilot one order at a time and retain failures, costs and human decisions.
7. Require human approval for meeting-derived candidate orders.

## Factory boundaries

Check the current ledger, dependencies, WIP, cost ceiling and protected paths before every start. The plan includes conditional work. A failed benchmark does not authorize executor integration. Each pilot child needs its own order, ceiling, evidence and human acceptance. Paid work and a production lifecycle transition remain outside this sequence.

The dependency on 034 refers to the separate stopped order in the order 034 worktree and design-review issue 74. Reconcile this draft registry with main after 034 lands. Estimates use placeholder units and require revalidation before execution.
