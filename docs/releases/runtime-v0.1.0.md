# loom-factory 0.1.0 (pre-alpha technical preview)

Published to npm on 2026-11-29 as [`loom-factory`](https://www.npmjs.com/package/loom-factory). The command is `loom`. The git tag `v0.1.0` and the GitHub release are the maintainer's steps. This is **not** the spec release; see [spec-v0.1.0.md](spec-v0.1.0.md) for that.

## What you can do

- `npm i loom-factory`, then `loom init` makes a factory in your project: stations, work-in-progress limits, a harness policy, an order ledger, `AGENTS.md` and a plan-order skill where coding agents read them, and a first git commit of only the files it wrote.
- File and move **Outcome Orders** from the command line (`order new|list|show`, `state`), with an outcome, acceptance checks, price, cost ceiling, optional SLA, warranty and Context Packs.
- `loom run <id> --executor claude-code` runs plan, act, critique and improve phases through your own Claude Code login, under a harness checked on every tool call (Cedar policy), with your test command run by the engine as an exit gate.
- Cost is recorded per phase against the order's ceiling; crossing it stops the line.
- `loom serve` shows the factory floor (stations, WIP, cost against ceiling, what needs a human) from the installed package. `loom mcp` serves orders and cost to an MCP client, read-only.
- Acceptance is a human step: `loom state <id> accepted --by <name>` writes a receipt line.

## What is not proven or not built (read before relying on it)

- **Harness:** tested against the hook process and a few real Claude Code runs, through three independent inspector passes. Not tested exhaustively against real Claude Code (exit-2 blocking, writes in the critique phase, pathless searches, case variants). It is a safety net, not a sandbox.
- **Cost** is an estimate: Claude Code's `total_cost_usd` at 1 unit = 1 USD, notional under a subscription login. A phase can overshoot its cap by about one turn.
- **Receipt:** the signer is self-declared and nothing is signed or hashed. It is an audit line, not an independently verifiable artifact.
- **Not built:** browser forms for orders (007b), logins or multi-user, hosted Loom, other agent runtimes, other templates, per-retry events, risk classes, no-progress stop.
- **Untested:** Windows. One real end-to-end run on a small scratch project; no run yet on `loom-core` itself.
- **Rough edges:** the default test gate is `npm test`; in a project without it the run fails the gate and says how to change it.

## Safety properties that are tested

Plan and critique are read-only; the agent cannot write its own policy, ledger, audit trail, loops or `.git`; secrets cannot be read through a read or a search; paths are compared without regard to letter case and through symbolic links; the hook fails closed (exit 2); a failed phase still records its cost; accepting an order is refused up front if its receipt could not be written; `loom init` commits only its own files and never a `.env`.

## Upgrade notes

First release. Needs Node 22.12 or newer.
