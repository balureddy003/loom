# Build path to the first usable interface

This is the shortest path from today's files and drafts to a local interface you can actually use. It builds Loom with Loom: each step is an Outcome Order in the `loom-core` factory, run through the loop, with a human approving spec and policy changes. One toolchain throughout: TypeScript on Node.

## What "usable" means for this path

From a terminal, one command starts a local web interface (no accounts, no network beyond localhost). In it you can:

- see orders by station, work in progress against its limit, and cost against ceiling;
- see Context Packs and their quality scores;
- create a Context Pack from a template and an Outcome Order, with every change validated and written as plain files;
- record a cost against an order and move its state.

**What it does not do.** It does not run an agent from a button: you still run Claude Code yourself, and a Claude adapter comes later (LOOM-029). It is not the hosted first value journey in [PRD-001](prd/PRD-001-first-value-journey.md), which needs the GitHub App spike and follows the v0.1 alpha. It does give you a real interface to build, dogfood and test that journey's screens against.

## The slices

| Slice | Order | What you get | Ceiling (placeholder units) | Depends on |
|---|---|---|---|---|
| F1 | [ord_000001](../factories/loom-core/orders/001-publish-spec-v0.1.yaml) | Spec examples and a Node validator, `spec/validate.mjs`, replacing Python | 10 (estimate 8.0, planned) | none |
| F1b | [ord_000009](../factories/loom-core/orders/009-template-framework-v0.yaml) | Template framework v0: manifest, instantiate, extends and three first-party templates. See [templates-framework.md](templates-framework.md) | 12 | F1 |
| F2 | [ord_000002](../factories/loom-core/orders/002-loom-validate-cli.yaml) | `loom validate`: a command line over the spec validator. Narrowed on 2026-11-28 — F4a built the `runtime/` package itself | 3 (estimate 1.2, one iteration) | F1 |
| F3 | [ord_000006](../factories/loom-core/orders/006-loom-init-and-order-commands.yaml) | `loom init` instantiates templates; `loom order new`, `list`, `show` on plain-file state | 12 | F2 and F1b |
| F4a | [ord_000003](../factories/loom-core/orders/003-local-control-tower-prototype.yaml) | The reader and a read-only local API: the one data contract for the interface, MCP and mobile. Moved ahead of F2 | 8 | F1 |
| F4b | [ord_000011](../factories/loom-core/orders/011-control-tower-floor-ui.yaml) | The fully animated factory floor interface, built to match the approved prototype | 16 | F4a |
| F5 | [ord_000007](../factories/loom-core/orders/007-interface-write-path.yaml) | The interface becomes usable: create, record cost, move state | 15 | F3 and F4b |
| F6 | [ord_000008](../factories/loom-core/orders/008-mcp-server-read-only.yaml) | A read-only MCP server so agents such as Claude Code can query orders, cost and context scores | 10 | F4a |

The ceilings add up to 93 units. Only F1 has a plan and an estimate. The rest are placeholders until each is planned. F3 and F4 can run in parallel, but the factory's WIP limit allows at most 3 orders in progress and 2 at the plan station.

## Likely stack (adopt-first, to confirm at each slice)

Node LTS and TypeScript. Ajv with `ajv-formats` for draft 2020-12 validation, and `yaml` for parsing. A scratch prototype of the validator worked on all 8 schemas and 19 factory files. For the rest, these are common choices from general knowledge that each slice's plan must confirm: a CLI framework with plugins, a small local server, React with Vite for the UI, Tailwind and shadcn/ui components, and schema-driven forms so custom fields need no UI code. See [adopt-extend-differentiate.md](adopt-extend-differentiate.md).

## Timing

Nothing here is measured. Order 001 is the first real measurement of cost and speed through the loop. After it, the remaining estimates get re-planned from data. Until then, treat any date as a hypothesis.

## What needs you

- Approve every write under `spec/` and policy files, and every CI change, because agents cannot edit workflows.
- Merge and push by hand. `git push` is denied for agents.
- Apply the branch ruleset and set a spend limit before the first loop run.
- Decide the Node version to support. The local machine runs a very new release, so CI and `engines` should name an LTS.

## Risks

- **Read-only is not usable.** F4 alone gives a viewer. F5 is what makes the interface usable, so do not stop at F4.
- **Scope creep.** Each order stays within its acceptance test. New ideas become new orders.
- **Two interfaces.** The local interface and the hosted first value journey must share the same objects and files. The files stay the source of truth.
- **Unmeasured cost.** The 62-unit total is a ceiling sum, not an estimate.

## Visual first, contract first

The visual prototype is built: [prototype/control-tower.html](prototype/control-tower.html), a digital twin of the `loom-core` factory drawn as a factory floor from the real files. See [experience/factory-floor-twin.md](experience/factory-floor-twin.md) for the design and [surfaces.md](surfaces.md) for the web, mobile, MCP and API surfaces that share one contract. Order 003 (the reader and API) runs right after order 001, ahead of order 002, and order 010 builds the fully animated floor on that API against the prototype, so the same data later serves mobile, MCP and integrations. The original single order was split because its estimate was over the ceiling. See [experience/motion.md](experience/motion.md) for the motion rules.

## Start here

Order 001 is built and waiting for your merge. After that, start order 003 (planned, ready).
