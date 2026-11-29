# MVP v0.1: the first end-to-end release

Status: proposal written 2026-11-29 from the founder's goal "foundation and first MVP release, end to end". Scope is mine to propose and the founder's to change. Nothing here is released.

## The one sentence

A founder installs Loom from source, makes a factory in a folder, files an order, lets Claude Code build it under an enforced harness with cost tracked against a ceiling, watches it on the factory floor, and accepts or returns it. Everything is plain files in git.

## The path (what "end to end" means), with today's status

| # | Step | How | Status |
|---|---|---|---|
| 1 | Install | clone, `npm install`, `npm link` in `runtime/` gives the `loom` command | works from source; not on npm |
| 2 | Make a factory | `loom init` from the `manual-lite` template (stations, limits, harness policy, AGENTS.md, a skill) | done, tested |
| 3 | File an order | `loom order new` (CLI) or the write API | done; **browser forms not built** (007b) |
| 4 | Approve to start | `loom state <id> ready` (WIP limit and cost rules enforced) | done |
| 5 | Build | `loom run <id> --executor claude-code`: plan, act, critique, improve through your own `claude` login | built, tested with a **fake** claude only |
| 6 | Enforce the harness | the adapter's allowlist plus a PreToolUse hook asks Cedar before every tool call; no policy, no run | built, tested with the real hook and policy |
| 7 | Watch | `npm run serve` floor UI and read API; `loom mcp` for agents | done |
| 8 | Inspect and accept | critique phase proposes; a human moves the order to accepted | done as a manual step |
| 9 | Cost | recorded per phase as an ESTIMATE against the order's ceiling; over ceiling stops the line | done |
| 10 | Release | changelog, version, tag, GitHub release | human step, below |

## In v0.1
Steps 1 to 9 above, local only, one maintainer, one agent runtime (Claude Code), one template (`manual-lite`).

## Not in v0.1 (say so in the release notes)
- npm publishing and a single-file install (the CLI finds `spec/` and `factories/templates/` by walking up from the repo, so it runs from a clone).
- Browser forms for orders, packs, cost and state (007b, blocked on the three usability testers) and any login or multi-user.
- GitHub App, hosted First Value Journey, other templates and `extends` (orders 005, 004, 013).
- Enforcement beyond Claude Code: other agents can call `loom harness check` themselves; nothing forces them.
- Real cost data: cost is `total_cost_usd` reported by Claude Code converted at 1 unit = 1 USD, labelled an estimate. Under a subscription login that figure is notional.
- Shell tool for the build step: `act` can read, edit and write files only. It cannot run tests itself, so the human or CI runs the gates.

## Release checklist (what must be true before tagging v0.1.0)

Engineering (I can do these):
1. A real Claude Code run on a tiny order in a scratch repo, with the output attached to the release notes. Not done: only a fake `claude` has been run.
2. The inspector subagent reviews the spike branch (PR #18) and the adapter and hook specifically; findings fixed. Not done.
3. Live probes on the hook and adapter (try to write `.env`, `spec/`, push, escape with `..`, symlinks) in a scratch repo. Not done.
4. A 15-minute quickstart written and walked through once by someone other than me (backlog LOOM-050 asks for five people; one is the floor).
5. `npm run test:tower` green in CI on Linux (Chromium tests included).

Human (needs you):
6. Merge PR #17 (007a close-out) and PR #18 (spike, after review), approve the new dependencies and the `context-pack` `kind` spec change, apply the CI diff.
7. Decide the version and licence line, write or approve the CHANGELOG entry (I draft it), tag `v0.1.0`, publish the GitHub release. I do not tag or publish.
8. Branch ruleset, secret scanning, vulnerability reporting and a spend limit on the Anthropic account before anyone else runs it.

## Risks
- The real `claude -p` behaviour (flags, JSON shape, hook protocol, tool names) is from the CLI's help and my knowledge, not from a run. The first real run may need adapter fixes.
- The hook fails closed, so a protocol mismatch will show up as every tool call denied, not as unsafe access. That is the right failure.
- `act` without a shell may be too weak to build real features. If so, add `Bash` for named commands behind the harness, as its own change.
