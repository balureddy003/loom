# Loom

**Know what each agent-built result cost, and prove it passed your check.** Loom is an open factory OS for product work. It runs the supply chain the way a manufacturer does, from order to warranty, and sells the outcome instead of the seat.

Longer term, the same model runs every function of a company, proven on ourselves first. See [docs/company-os.md](docs/company-os.md).

Status: **pre-alpha, v0.1 technical preview.** The repository holds the vision, architecture, UX, roadmap, a draft spec, the first factory (`loom-core`) and a local runtime, published on npm as [`loom-factory`](https://www.npmjs.com/package/loom-factory). The runtime is early: read [docs/mvp-v0.1.md](docs/mvp-v0.1.md) for what it does and what is not proven.

## Try it

```bash
mkdir my-project && cd my-project
npm init -y && npm pkg set scripts.test="exit 0"   # a stand-in check so the free demo can pass; use your real tests for real work
npm i loom-factory
npx loom init . --id my-factory
npx loom order new --title "Add a hello page" --outcome "hello.html exists" --gate "file exists" --ceiling 3 --price 5
npx loom state ord_000001 ready
npx loom run ord_000001 --executor stub --accept-on 1   # free demo; it changes nothing and accepts this order
npx loom serve                                          # the factory floor, on http://127.0.0.1:4173
# For a real build, start a fresh order/folder and use --executor claude-code; accepted is final.
```

The full walk-through, including a real Claude Code run and acceptance, is [docs/quickstart.md](docs/quickstart.md). Needs Node 22.12 or newer.

## The model

Five primitives and one unit of work, sitting on top of the tools you already use (GitHub, Linear or Jira, Claude, Codex, Devin, Cursor, Fireflies or Otter, Notion, CI/CD). Loom orchestrates them and replaces none.

| Primitive | What it gives you |
|---|---|
| Context Engineering | Versioned Context Packs with quality scores and write-back |
| Agent Harness | Policies, permissions, sandboxes and verification across any agent |
| Loop Engineering | Plan, act, critique, improve loops with contracts and metrics |
| Tokens and Economics | Cost per accepted outcome, cost ceilings, stop-the-line |
| Meeting Templates | Structured human and agent rituals that write back into context |

The unit of work is the **Outcome Order**: outcome, acceptance test, price, cost ceiling, SLA, warranty and bill of context. Every factory moves work as orders, and all five primitives act on them. An order is a core object of the spec, not a sixth primitive.

The supply chain it models: Plan, Source, Commission, Assemble, Inspect, Package, Store, Distribute, Sell, Deliver, Return, Service, Retire, with a control tower across all of it. A factory moves through Designed, Commissioning, Pilot batch, In production, Maintenance and Decommissioned, and takes paid orders only after passing its installation, operational and performance checks.

## Read in this order

1. [docs/vision.md](docs/vision.md): mission, problem, positioning, principles, business model
2. [docs/architecture.md](docs/architecture.md): object model, runtime, state machines, ADRs
3. [docs/software-continuity-architecture.md](docs/software-continuity-architecture.md): proposed asset lifecycle, continuity record, cold-start handover and implementation sequence
4. [docs/ux.md](docs/ux.md) and [docs/ux-wireframes.html](docs/ux-wireframes.html): screens, journeys, CLI, visual language
5. [docs/roadmap.md](docs/roadmap.md) and [docs/backlog.md](docs/backlog.md): phases, milestones, 60 backlog items
6. [docs/community-blueprint.html](docs/community-blueprint.html): the market research and persona map behind it
7. [docs/reviews/synthesis.md](docs/reviews/synthesis.md): simulated reviews from five types of software company, with the changes they point to
8. [docs/adopt-extend-differentiate.md](docs/adopt-extend-differentiate.md): what Loom adopts from open source, how it stays customizable, and what is uniquely its own
9. [docs/experience/](docs/experience/README.md): five persona-level experience briefs and the visual-first design lifecycle (research, PRD, ARD), with templates in [docs/templates/](docs/templates/)
10. [docs/onboarding.md](docs/onboarding.md): the eight onboarding gates, with a [visual page](docs/onboarding.html)
11. [docs/founder-guide.md](docs/founder-guide.md): how a co-founder starts, day by day, from the readiness reviews
12. [docs/company-os.md](docs/company-os.md): Loom as the company's own operating system: phases, founder control plane, autonomy levels and scorecard
13. [docs/build-path.md](docs/build-path.md): the shortest path to a usable local interface, in five orders
14. [docs/surfaces.md](docs/surfaces.md) and [docs/experience/factory-floor-twin.md](docs/experience/factory-floor-twin.md): web, mobile, MCP and API surfaces, and the factory-floor digital twin, with a [clickable prototype](docs/prototype/control-tower.html)
15. [docs/templates-framework.md](docs/templates-framework.md): Loom as a template-based framework end to end, from factory to interface
16. [docs/reconciliation.md](docs/reconciliation.md): open conflicts between the above and decisions waiting on a human

## Repo map

| Path | Purpose |
|---|---|
| `spec/` | Draft JSON Schemas (2020-12) for the core objects, valid and invalid examples, and `validate.mjs` |
| `factories/` | Factory Templates. `factories/loom-core/` is the factory that builds Loom |
| `.claude/` | Claude Code subagents, slash commands and conservative permissions |
| `.github/` | CI, the Claude Code workflow, issue forms for Outcome Orders and RFCs |
| `runtime/` | The `loom` command line, engine, Claude Code adapter and harness, local API and factory floor UI (published as `loom-factory`) |
| `adapters/`, `site/` | Planned, not created yet |

## Build Loom with Loom

Loom is its own first customer. To work an order by hand with Claude Code, read [CLAUDE.md](CLAUDE.md), pick an order from `factories/loom-core/orders/`, and run the loop. Until the runtime exists, order state, cost tracking and most gates are manual. [factories/README.md](factories/README.md) explains the layout. To try the same manual loop on your own project, see [docs/quickstart-manual.md](docs/quickstart-manual.md).

## Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md). Spec changes go through an RFC. Agent-assisted work is welcome with a named human sponsor.

## License

Apache-2.0. See [LICENSE](LICENSE).
