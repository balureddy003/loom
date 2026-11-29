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
| 5 | Build | `loom run <id> --executor claude-code`: plan, act, critique, improve through your own `claude` login | built; **one real run passed** (see Real run evidence) |
| 6 | Enforce the harness | the adapter's allowlist plus a PreToolUse hook asks Cedar before every tool call; no policy, no run | built; real Claude Code was blocked from reading `.env` and writing `.github/` (see Real run evidence) |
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
1. A real Claude Code run on a tiny order in a scratch repo. DONE once on 2026-11-29 (below). Repeat on a second, less trivial order before release.
2. The inspector subagent reviews the spike branch (PR #18) and the adapter and hook specifically; findings fixed. Not done.
3. Live probes on the hook and adapter. Partly done: `.env` read and `.github/` write were blocked by real Claude Code. Not yet tried: `spec/`, push, `..` escapes, symlinks, shell, MCP tools.
4. A 15-minute quickstart written and walked through once by someone other than me (backlog LOOM-050 asks for five people; one is the floor).
5. `npm run test:tower` green in CI on Linux (Chromium tests included).

Human (needs you):
6. Merge PR #17 (007a close-out) and PR #18 (spike, after review), approve the new dependencies and the `context-pack` `kind` spec change, apply the CI diff.
7. Decide the version and licence line, write or approve the CHANGELOG entry (I draft it), tag `v0.1.0`, publish the GitHub release. I do not tag or publish.
8. Branch ruleset, secret scanning, vulnerability reporting and a spend limit on the Anthropic account before anyone else runs it.

## Real run evidence (2026-11-29, scratch git repo, real `claude` 2.1.332)
- Order: create `hello.txt` containing exactly `hello loom`; ceiling 3 units. `loom run ord_000001 --executor claude-code` took plan, act and critique (critique said ACCEPT in one iteration), ended `in-inspection`, 0.34 units recorded as an ESTIMATE. The file existed with the exact 10 bytes, no newline.
- The first attempt failed after Claude had already spent money: Claude reports cost with more than two decimals and the ledger takes two, so the run stopped with an error and that phase's cost was not recorded (about 0.1 unit, unrecorded, my estimate). Fixed: the adapter rounds cost UP to whole cents. Lesson: a failed phase loses its cost; the engine should record cost before it validates the rest.
- Claude tried a shell command during planning and was refused by the tool allowlist; the plan said so. That is the intended behaviour.
- Separate probe, real Claude Code with the hook: asked to read `.env` it was refused ("Loom harness: fs.read .env: Secrets"); asked to create `.github/x.yml` it was refused ("CI and automation need a human"). No file was created. About 0.10 USD.
- Total spend in this verification is about 0.5 USD (estimate; the first failed run's cost is not recorded anywhere).
- Not proven by this run: that Claude's critique is a good judge (it accepted a trivial file), behaviour on a real multi-file task, long runs, the 20-minute timeout, or the budget cap actually stopping a run.

## Real run 2: a harder task (2026-11-29)
- Scratch repo with a failing test file (11 tests: accents, punctuation, length limit, collisions, Set input) and a README to extend. Order: make the tests pass without editing them, document two functions. A custom loop with a real gate (`node --test test/`, a command in `policy/gates.yaml`, run by the engine through execa). The project's harness added `deny fs.write test/**`.
- Result: plan, act, critique in one iteration, about 60 seconds, 0.45 units (ESTIMATE) of a 6 unit ceiling. The engine's own gate ran the tests: `pass`, 11 of 11. I re-ran them myself: 11 of 11, and `git status` shows `test/` untouched. Two files changed: `src/slug.js` (new) and `README.md` (a Usage section).
- The agent could not run the tests itself (shell refused by design), said so, and traced the tests by hand; its critique repeated that. Its count was off (it said 12 tests, there are 11). The gate, not the agent, is what established the pass.
- Probe with real Claude Code and the hook: editing `test/slug.test.js` was refused ("The tests are the spec"), writing `../escape-probe.txt` was refused ("path is outside the repository"), writing `./src/../test/new.test.js` was refused (normalised to `test/`, same rule). Nothing was created or changed. About 0.12 USD.
- A hole I found by thinking, then fixed and tested: the harness checked path text only, so a symbolic link inside the project pointing outside (`docs/link -> /elsewhere`) would have let a write through. `check` now resolves the real location of the deepest existing folder and denies anything outside the real repository. Not yet tried with real Claude Code; covered by unit tests.
- Total spend across both real runs and probes: about 0.9 USD (estimate; one failed phase's cost is unrecorded).
- Still not proven: a task that needs shell (running a build or tests inside the loop), more than one iteration of improve, a rejected critique, the budget cap stopping a run, long runs, and the timeout.

## Real run 3: the founder's journey report, fixed and re-run (2026-11-29)
A tester ran the journey on a small CLI project ("topwords") and found the loop failing without saying why. Their report, checked against the code, was right on every point below. Fixed in this branch:
1. Improve never saw the critique. Every phase is a fresh `claude -p`, and the prompt carried no history. Now each phase gets the earlier steps: improve is handed the last critique's findings and any failed gate output; the full text (not the 400 character summary) is kept in the run record.
2. A tool call blocked with `ask` (needs a human) was silent and the loop retried. Now the hook logs every non-allow decision, the adapter returns them as `blocked`, and a block on a tool the phase actually offers (for example writing `package.json` in act) stops the run with exit 3 and a message naming the blocked target. A tool the phase does not offer (shell in plan, act, critique) is recorded as a denial and does not stop the run.
3. Exit gates now run inside the loop. If the loop names none, every gate in `policy/gates.yaml` with a `command` is used; `manual-lite` ships `tests` with `npm test` (change it with `loom init --test-command`). A failing gate's output goes to the next improve phase. Not done: the loop is still the order's loop file or a default one, not derived from the stations in `factory.yaml`.
4. Honest endings. `in-inspection` now means "gates passed" (or the critique accepted and the factory has no automated gate, which the output says loudly). Anything else ends `stopped`. Exit codes: 0 accepted, 1 failed or never converged, 3 stopped by design (needs a human, cost ceiling). The error, the failing gate and the blocked targets are printed. Running an order in the wrong state prints a message instead of a stack trace. Progress prints per phase.
5. Cost rounding was already fixed (rounded up to cents); the end-to-end fixture now uses real-looking costs (0.0935035, 0.1234567).
6. `loom serve [--root] [--port] [--write]` runs the floor for a workspace (still needs this repository checked out).
7. The order file `status` now follows the ledger (quoted, in-production, inspecting, returned, accepted-by-buyer). `loom state <id> accepted [--by name]` writes a receipt line to `audit/receipts.ndjson` (who, when, cost estimate, latest run outcome and gates). The signer is self-declared; there is no signature or authentication, and no settlement.
Also: per-command `--help`, `loom init --owner`, `loom harness check` finds the workspace policy, absolute paths compare real locations (macOS `/tmp` vs `/private/tmp`), the template README and AGENTS.md describe the real commands, audit lines from the engine say `via: engine` or `cli`.

Re-run of the same scenario with real Claude Code: the plan phase was read-only and its shell attempts were recorded, not fatal; act wrote `topwords.js` and was blocked on `package.json`; the run stopped with exit 3 naming `package.json`. After adding `package.json` by hand and `loom state ... ready`, the second run passed the engine's own `npm test` gate (3 of 3) in four steps and `loom state ... accepted` wrote the receipt and set the order file status. About 0.8 units of estimated cost over three runs.

Still open from the report: `loom init` does not run `git init`, write `.gitignore` or commit; `AGENTS.md` and the skill live inside `.loom/` where agents do not read them (the README says to copy them); no `--sla`, `--warranty` or `--context` flags on `order new`, so the bill of context stays empty and the generated context pack is unused; no per-order acceptance evidence beyond the receipt; the floor still needs the Loom checkout; `order list` has no header and the "not recorded / 3" wording is cryptic.

## Known small defects found
- Writes made by the engine are labelled `via: local-api` in `audit/writes.ndjson`; they come from the CLI engine.
- Cost is lost when a phase fails after Claude has run.

## Risks
- The real `claude -p` behaviour (flags, JSON shape, hook protocol, tool names) is from the CLI's help and my knowledge, not from a run. The first real run may need adapter fixes.
- The hook fails closed, so a protocol mismatch will show up as every tool call denied, not as unsafe access. That is the right failure.
- `act` without a shell may be too weak to build real features. If so, add `Bash` for named commands behind the harness, as its own change.

## Founder setup gaps closed (after the journey report)
- `loom init` now writes `.gitignore`, copies `AGENTS.md` to the project root and the plan-order skill to `.claude/skills/`, and in a folder that is not yet a repository runs `git init` and makes the first commit. In an existing repository it commits nothing. It never overwrites a file. `--no-git` skips the git steps.
- `loom order new` takes `--sla <hours>`, `--warranty <days> [--remedy rework|refund|credit]` and repeatable `--context <pack[@version]>` (the version defaults to the pack's own). A missing pack is refused.
- Still open: a standalone floor (`loom serve` needs the Loom checkout), `order list` header and wording, the stations-derived loop.
- Known flake: the 4-process ledger concurrency test in `write.lib.test.ts` failed once under full-suite load and passed on rerun; not yet investigated.
