# Engine foundation (spike)

Status: SPIKE on branch `spike/engine-skeleton`. Built without an order, at the founder's request, to prove one end-to-end path. Not accepted, not inspected. Adopt-first: each part below is an existing open-source library or a small seam, not custom machinery.

## The path that now works

`loom init` -> `loom order new` -> `loom state <id> ready` -> `loom run <id>` -> order is `in-inspection`, cost recorded as an estimate, a run record written. A human or the inspector accepts. The engine never accepts.

## Layers (each replaceable)

| Layer | What it is | Library or file | To extend |
|---|---|---|---|
| Files and schemas | Orders, ledger, loops, gates as YAML validated by JSON Schema 2020-12 | `ajv`, `yaml` (already used) | add a schema |
| State and rules | Order state table, WIP limit, stop-the-line, atomic locked writes, audit log | `runtime/bin/lib/write.mjs`, `workspace.mjs` | edit the table |
| Loop | The loop contract as a state machine (phase order, iterations, accept, exhaust, stop) | `xstate` v5 (MIT) in `engine/machine.mjs` | change the loop YAML, or the machine |
| Hooks and plugins | `run:before`, `phase:before`, `phase:after`, `run:after`; state moves, cost recording and the run record are plugins | `hookable` (MIT) in `engine/plugins.mjs` | write `(hooks, ctx) => hooks.hook(...)` and pass it in `plugins` |
| Executors (the agent) | A phase calls an executor: `stub` for tests, `command` for ANY agent that is a command line (Claude Code `claude -p`, Aider, OpenHands CLI, a script) | `execa` (MIT) in `engine/executors/` | add a file that returns `async (phaseInput) => result` |
| Gates | A gate with a `command` in `policy/gates.yaml` runs via execa; one without is `manual`, never an invented pass | `engine/gates.mjs` | add `command: [argv]` to a gate |
| Interfaces | CLI (`loom`), read API + floor UI, opt-in write API | existing | next: MCP server (order 008), forms (007b) |

Executor contract (command): the phase request goes to stdin as JSON `{phase, actor, iteration, order, packs}`; the program prints one JSON object `{summary, costUnits?, verdict?}` (`verdict` is `accept` or `reject`, critique phase). No shell is used.

## Design rules

1. The engine core is wiring only. Behaviour is a plugin or an executor.
2. Every state change and cost line goes through the existing write library, so locks, WIP limits, stop-the-line and the audit log apply to the engine too.
3. Costs from executors are labelled estimates. Nothing here reads a provider invoice.
4. A gate without a command is `manual`. The engine never marks something passed that nothing checked.
5. The engine stops at `in-inspection`. Acceptance stays with the inspector and a human.

## Dependencies added (needs human approval; all MIT, free, local)

`xstate` 5 (state machine), `hookable` 6 (hooks, from the UnJS project), `execa` 10 (process runner). Considered and left out for now: Temporal and Inngest (durable servers, not local-first), LangGraph (Python or a second runtime), OpenTelemetry (a good cost-and-trace plugin later), Commander (the current small CLI parser works).

## What this does NOT do (honest list)

- No real agent has been run. Only the stub and a Node script as a command agent are tested. A Claude Code adapter is a command line plus a small wrapper that prints the JSON, not yet written.
- Cost is whatever the executor reports. No token counting, no provider data.
- Loop contract fields `trigger`, `budget.maxCostUsd`, `budget.maxWallMinutes`, `metrics` and per-phase `policy` are read or ignored but not enforced. Harness policy is not enforced.
- Only the first-phase `contextPacks` list is passed as file names read or missing; pack content is not injected into prompts.
- One order at a time, one process. No queue or scheduler. `loom resume` replays a killed run from its journal; it does not auto-close an open cost hold left by the crash.
- No inspector subagent is invoked; `critique` is whatever the executor returns.
- Not in CI changes; no spec, policy or `.github` changes.
