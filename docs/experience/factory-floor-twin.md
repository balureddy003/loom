# The factory floor and the digital twin

Loom's main interface should feel like standing on a real factory floor: you see work moving through stations, what is waiting, what is stuck and what it costs. Under that picture sits a digital twin: a live model of the factory that mirrors the real work, can be replayed through time, and, once there is data, can answer "what if" questions before you change the real thing.

A clickable prototype built from the real `loom-core` files is at [../prototype/control-tower.html](../prototype/control-tower.html). It shows the floor, a replay of order 1 from its hand-off notes, and a labelled sample run.

## What to learn from proven products, and what to leave

I looked at documentation for four products. These are patterns, not designs to copy. Where my search found no detail, I say so.

| Pattern | Seen in | What Loom takes | What Loom changes |
|---|---|---|---|
| One graph holds the stages and the approvals | [Harness](https://developer.harness.io/harness-platform/3.0/harness-platform-resources/pipelines/pipeline-execution-graph): a pipeline is a single execution graph, and approvals can sit between stages | The line is one graph. Release is a human approval station | Stations are physical-looking cells with workers, not boxes in a diagram |
| Who may act versus who may see | [Harness approvals](https://developer.harness.io/docs/platform/approvals/approvals-tutorial): approvers see and act, and visibility can be opened to others | Everyone can see a waiting order. Only named approvers can act. Cost is always visible | Visibility rules live in the harness policy, not per screen |
| A live graph of a run with a status on every node | [GitHub Actions](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph): each job is a node with a status icon and dependencies drawn as lines | Each station shows live status, and order dependencies are visible | The picture is the product's front page, not a detail view |
| Entity pages that plugins extend | [Backstage](https://backstage.io/docs/next/plugins/integrating-plugin-into-software-catalog): plugins add cards, tabs and pages around a catalog entity | An order and a station each have a page that plugins can add tabs and cards to | See [adopt-extend-differentiate.md](../adopt-extend-differentiate.md) |
| Creating things from templates | [Backstage Scaffolder](https://www.npmjs.com/package/@backstage/plugin-scaffolder): templates start a workflow | New orders and factories start from catalog templates | The template carries acceptance checks and a cost ceiling |
| Standards measured as scores, then improved on a deadline | [Cortex scorecards and initiatives](https://docs.cortex.io/standardize/scorecards): rules score entities, and time-boxed initiatives drive them up | Context quality and onboarding gates read as scorecards. Improvement work is an order with a deadline | The score is the leading indicator, shown on the floor |
| The same data in several saved views | GitHub Projects (board, table, roadmap) | Floor, board, list, cost and context are views of one model | Persona presets choose the default view |

Not found in my search: how the Harness pipeline canvas is laid out, and what the Cortex entity page looks like. Neither is relied on here.

## The factory vocabulary on screen

| Real factory | On screen |
|---|---|
| Station, work cell | A cell showing its worker (an agent or you), its limit as slots, and an andon lamp |
| Pallet or tote | An order, with a ring for cost against ceiling |
| Conveyor | A routing edge between stations. It moves only when something really moved |
| Buffer, staging | The inbox, and the gap between stations |
| Quality gate | The Inspect station, flashing while checks run |
| Andon light and cord | Station health, and the stop-the-line control |
| Shift board | "Needs you" |
| Output counter | Accepted outcomes, with their cost |

## What a digital twin means for Loom

A twin is a projection of what really happened, plus a way to ask questions of it. It grows in steps. Each step needs data that does not all exist yet.

| Step | What you can do | What it needs | Status |
|---|---|---|---|
| 1. Mirror | See the factory as it is now: orders, stations, WIP, cost, context quality | State from the files | Prototype built from real files. Real interface is order 003 |
| 2. Replay | Scrub back through time and watch an order move | An append-only event log. Today only reconstructable from hand-off notes | Order 1 replays from its notes, with an estimated cost split. The event log is backlog item LOOM-015 |
| 3. What if | Change a WIP limit, a ceiling, the routing or the agent mix, and see predicted throughput, cost and yield | Measured cycle time, cost and first-pass yield per station. One finished order is not enough | Shown as unavailable, with the reason. Expect it after about 10 completed orders [H] |
| 4. Predict | Forecast late or over-ceiling orders and recommend an action, with confidence | The same data plus enough history to check forecasts | Later |
| 5. Control | Act from the twin: stop the line, change a limit, approve, under the harness policy | Write tools with approvals | Later. See [surfaces.md](../surfaces.md) |

## Honesty rules

- Every view says what it is "as of" and where it came from. Real, estimated and simulated are labelled differently.
- Simulations are never mixed with real data on the same view. The sample run is labelled "Example, not your data".
- Motion follows [motion.md](motion.md): real events, recorded history, a labelled simulation, or presence animation that implies no data. Nothing implies throughput that is not happening.
- What-if results show their inputs and their uncertainty. When there is too little data, the screen says so and does not guess.
- Every visual fact has a text equivalent, so the floor works for keyboard and screen-reader users and at phone width. On a phone the line runs top to bottom. Motion respects the reduced-motion setting.

## Beyond one factory

The company operating system in [company-os.md](../company-os.md) has several factories. The twin scales the same way: each factory has a floor, and a company view shows them side by side with the flows between them, such as support signals reaching product.

## What this changes

- The prototype becomes the design target for order 003, which now has an acceptance check against it.
- The event log moves up in importance, because replay and what-if depend on it.
- The twin's data contract is the same API that serves mobile, MCP and integrations. See [surfaces.md](../surfaces.md).

## Risks

- **Simulation theatre.** A smooth animation can suggest precision that the data does not have. The honesty rules above are the defense.
- **Data scarcity.** What-if needs a history that does not exist yet.
- **Metaphor strain.** Not everything in software looks like a conveyor. Keep text and tables one click away, and test with real people.
- **Scope.** The floor is a view. Do not let it delay the data model underneath.
