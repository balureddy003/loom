# CLAUDE.md

Guide for Claude Code working in the Loom repo. Loom is built by Loom: the `loom-core` factory (factories/loom-core/) is the process you follow.

## What Loom is
An open spec and local-first runtime for running the product supply chain like a factory: orders in, stations, inspection, shipping, service; sell outcomes, not seats. Five primitives: Context Engineering, Agent Harness, Loop Engineering, Tokens and Economics, Meeting Templates. One unit of work, the Outcome Order, which all five act on. Pre-alpha: `runtime/` ships a local CLI, engine, Claude Code harness and read-only floor (`loom-factory` on npm); one executor, one template. Treat it as a technical preview, not production.

## Repo map
- `spec/` JSON Schemas and examples (human approval required for changes)
- `runtime/` local runtime: CLI, engine, Claude Code harness, reader/API/floor (`cd runtime && npm test`)
- `adapters/` tool adapters (Claude Code, GitHub, ...)
- `factories/` Factory Templates; `factories/loom-core/` builds Loom
- `site/` website; `docs/` vision, architecture, ux, roadmap, backlog, ADRs
- `factories/loom-core/{factory,operations}.yaml`: definition and operational extras (lifecycle, WIP, economics)
- `.claude/` agents, commands, settings; `.github/` CI, Claude action, templates
- Other repo-level docs (README, CONTRIBUTING, GOVERNANCE, LICENSE) are owned by other workstreams; read before editing.

## Vocabulary
Factory Template, Station, Work center, Outcome Order (outcome, acceptance test, price, cost ceiling, SLA, warranty, bill of context), Context Pack, Harness policy, Verification gate, Loop contract, Meeting template, Cost event, Stop the line, WIP limit. Full list: factories/loom-core/context/glossary.md. Lifecycle: Designed, Commissioning, Pilot batch, In production, Maintenance, Decommissioned.

## Run the factory manually
1. **Pick an order**: `factories/loom-core/orders/*.yaml` whose ledger state is `ready`, or a GitHub issue from the outcome-order form. Respect WIP limits in operations.yaml; order ledger is orders/ledger.yaml. Use `/plan-order`.
2. **Load context**: only the packs in the order's `billOfContext` plus files you need. Say which you read.
3. **Run the loop**: `/run-loop <order>` follows loops/ (plan, act, critique, improve). Branch `order/<id>-<slug>`.
4. **Run gates**: see factories/loom-core/policy/gates.yaml. CI runs the automatable ones; do the others by hand and report.
5. **Inspect**: `/inspect-order` (read-only inspector, judged against the acceptance test).
6. **Package and PR**: `/package-release` for changelog and provenance; open PR with the template filled. A human merges.
7. **Cost note**: in the PR, give units spent vs ceiling (estimate from token use if exact figures are unavailable and say it is an estimate) and update `actuals` in the order file. If over ceiling, stop and ask.

## Conventions
See factories/loom-core/context/engineering-conventions.md. Short form: camelCase keys in YAML to match spec/schemas, JSON Schema 2020-12, relative links, one order per PR, conventional commit prefixes.

## Do not
- Commit or push to main, force push, rewrite shared history.
- Change `spec/`, `policy/`, `.github/`, CODEOWNERS or `.claude/settings.json` without saying a human must approve.
- Read or print `.env`, keys, tokens; never put secrets in files or PRs.
- Invent features, benchmarks, or facts. If a doc does not exist, say so. Mark estimates as estimates.
- Add dependencies or GitHub Actions without flagging it.
- Grow scope beyond the order; open a new order instead.
- Skip or weaken a gate to get green.

## Still manual
Order state (YAML plus labels), WIP and cost tracking, Context Pack scoring (`/context-score`), gate execution beyond the runtime's `npm test` gate, meeting records, lifecycle check status. The runtime covers the local order loop; these still need you and the maintainer.

## Status
Factory lifecycle (operations.yaml): Commissioning. Runtime is a pre-alpha technical preview (`loom-factory@0.1.x`); not accepting paid orders; prices are placeholder budget units.
