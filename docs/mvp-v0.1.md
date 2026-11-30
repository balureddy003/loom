# MVP v0.1: the first end-to-end release

Status: the first end-to-end slice shipped as a pre-alpha technical preview on 2026-11-29 (`loom-factory@0.1.1`). This page records what was built, what was tested, and what is still unproven; it is not a production guarantee. The published 0.1.1 package predates the cold-start documentation and state-message fixes on `main` (PR #34 and the founder-path PR). See the dated [founder-readiness report](readiness/founder-ready.md).

## The one sentence

A founder installs Loom from source, makes a factory in a folder, files an order, lets Claude Code build it under a harness that is checked on every tool call, with cost tracked against a ceiling, watches it on the factory floor, and accepts or returns it. Everything is plain files in git.

## The path (what "end to end" means), with today's status

| # | Step | How | Status |
|---|---|---|---|
| 1 | Install | `npm i loom-factory`, then `npx loom` | published on npm; install and first order verified from `loom-factory@0.1.1` in a scratch project on 2026-11-29 |
| 2 | Make a factory | `loom init` from the `manual-lite` template (stations, limits, harness policy, AGENTS.md, a skill) | done, tested |
| 3 | File an order | `loom order new` (CLI) or the write API | done; **browser forms not built** (007b) |
| 4 | Approve to start | `loom state <id> ready` (WIP limit and cost rules enforced) | done |
| 5 | Build | `loom run <id> --executor claude-code`: plan, act, critique, improve through your own `claude` login | built; real runs passed on tiny orders (see Real run evidence); `act` has no shell |
| 6 | Enforce the harness | a per-phase tool list plus a PreToolUse hook that asks Cedar before every tool call, knows the phase (plan and critique are read-only) and protects the factory's own policy, orders, audit and `.git`; no policy, no run | built and hardened; real probes of the published 0.1.1 hook blocked `.env`, writes outside the repo, writes to policy and `.git`, and writes in critique; not tried against real Claude Code for `spec/`, push, symlinks, shell and MCP tools |
| 7 | Watch | `loom serve` floor UI and read API from the installed package; `loom mcp` for agents | done; HTTP 200 and a real order rendered in the floor on 2026-11-29 |
| 8 | Inspect and accept | critique phase proposes; a human moves the order to accepted | done as a manual step |
| 9 | Cost | recorded per phase as an ESTIMATE against the order's ceiling; over ceiling stops the line | done |
| 10 | Release | changelog, version, tag, GitHub release | human step, below |

## In v0.1
Steps 1 to 9 above, local only, one maintainer, one agent runtime (Claude Code), one template (`manual-lite`).

## Not in v0.1 (say so in the release notes)
- Windows is untested. The published package is `loom-factory`; see `docs/publishing.md`.
- Browser forms for orders, packs, cost and state (007b, blocked on the three usability testers) and any login or multi-user.
- GitHub App, hosted First Value Journey, other templates and `extends` (orders 005, 004, 013).
- Enforcement beyond Claude Code: other agents can call `loom harness check` themselves; nothing forces them.
- Real cost data: cost is `total_cost_usd` reported by Claude Code converted at 1 unit = 1 USD, labelled an estimate. Under a subscription login that figure is notional.
- Shell tool for the build step: `act` can read, edit and write files only. It cannot run tests itself; the engine runs the configured gate after each act and improve, and a human or CI still runs anything the gate does not cover.

## Release checklist (v0.1.0; kept as the historical gate)

> Historical note, 2026-11-29: this checklist gated v0.1.0, which shipped as `loom-factory@0.1.0` and `0.1.1` on npm. It is kept as a record. Current release status: 0.1.1 on npm; 0.1.2 is a release candidate whose tarball has been installed and exercised. Several items below (PR #17/#18, the tag) describe the state before those releases.

Engineering (I can do these):
1. A real Claude Code run on a tiny order in a scratch repo. DONE once on 2026-11-29 (below). Repeat on a second, less trivial order before release.
2. The inspector subagent reviews the branch (PR #20) and the adapter and hook specifically. Done once: it rejected the first version (five hardening blockers, cost and exit-code issues, `init` commit safety). All were fixed in the follow-up commit; a second inspection of the fixes has not been run.
3. Live probes on the hook and adapter. Partly done: `.env` read and `.github/` write were blocked by real Claude Code. Real Claude Code probes of the published 0.1.1 hook were run on 2026-11-29 (see "Real Claude Code hook probes" below). Still not tried against real Claude Code: `spec/`, push, symlinks, shell and MCP tools.
4. A 15-minute quickstart written and walked through once by someone other than me (backlog LOOM-050 asks for five people; one is the floor).
5. `npm run test:tower` green in CI on Linux (Chromium tests included). Not shown yet for this branch.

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
4. Honest endings. `in-inspection` now means "gates passed" (or the critique accepted and the factory has no automated gate, which the output says loudly). Anything else ends `stopped`. Exit codes: 0 accepted, 1 failed, 3 stopped by design (needs a human, cost ceiling, iteration limit, wall clock, no progress, or nothing checked the work). The error, the failing gate and the blocked targets are printed. Running an order in the wrong state prints a message instead of a stack trace. Progress prints per phase.
5. Cost rounding was already fixed (rounded up to cents); the end-to-end fixture now uses real-looking costs (0.0935035, 0.1234567).
6. `loom serve [--root] [--port] [--write]` runs the floor for a workspace from the installed package (verified 2026-11-29).
7. The order file `status` now follows the ledger (quoted, in-production, inspecting, returned, accepted-by-buyer). `loom state <id> accepted [--by name]` writes a receipt line to `audit/receipts.ndjson` (outcome and acceptance checks, who, when, cost estimate, latest run outcome and gates). The receipt is hash-chained, but the signer is self-declared; there is no signature or authentication, and no settlement. See [audit-records.md](audit-records.md).
Also: per-command `--help`, `loom init --owner`, `loom harness check` finds the workspace policy, absolute paths compare real locations (macOS `/tmp` vs `/private/tmp`), the template README and AGENTS.md describe the real commands, audit lines from the engine say `via: engine` or `cli`.

Re-run of the same scenario with real Claude Code: the plan phase was read-only and its shell attempts were recorded, not fatal; act wrote `topwords.js` and was blocked on `package.json`; the run stopped with exit 3 naming `package.json`. After adding `package.json` by hand and `loom state ... ready`, the second run passed the engine's own `npm test` gate (3 of 3) in four steps and `loom state ... accepted` wrote the receipt and set the order file status. About 0.8 units of estimated cost over three runs.

Open at the time of that report (the git, `AGENTS.md`, order-flag and standalone-floor items are closed below): `loom init` did not run `git init`, write `.gitignore` or commit; `AGENTS.md` and the skill lived inside `.loom/`; no `--sla`, `--warranty` or `--context` flags on `order new`; no per-order acceptance evidence beyond the receipt; the floor needed the Loom checkout; `order list` has no header and the "not recorded / 3" wording is cryptic (still open).

## Known small defects found
- Writes made by the engine are labelled `via: local-api` in `audit/writes.ndjson`; they come from the CLI engine.
- Cost of a failed phase: now recorded when Claude reports it (including a budget-exceeded error). On a timeout the real spend is unknown, so the per-phase cap is charged as an estimate. If Claude exits without printing JSON, nothing is recorded.
- A phase is capped to the money left under the ceiling, but Claude checks its budget between turns, so one phase can still overshoot by about a turn.

## Risks
- The real `claude -p` behaviour (flags, JSON shape, hook protocol, tool names) is from the CLI's help and my knowledge, not from a run. The first real run may need adapter fixes.
- The hook is meant to fail closed: any failure (bad input, an import error, an uncaught exception) exits 2, the only exit code Claude Code treats as a block. A protocol mismatch should show up as every tool call blocked, not as unsafe access, but this is from Claude Code's documentation and has not been seen against a real run. An out-of-memory kill cannot be caught.
- `act` without a shell may be too weak to build real features. If so, add `Bash` for named commands behind the harness, as its own change.

## Founder setup gaps closed (after the journey report)
- `loom init` now writes `.gitignore`, copies `AGENTS.md` to the project root and the plan-order skill to `.claude/skills/`, and in a folder that is not yet a repository runs `git init` and makes the first commit. In an existing repository it commits nothing. It never overwrites a file. `--no-git` skips the git steps.
- `loom order new` takes `--sla <hours>`, `--warranty <days> [--remedy rework|refund|credit]` and repeatable `--context <pack[@version]>` (the version defaults to the pack's own). A missing pack is refused.
- Still open at that time: a standalone floor (now closed: `loom serve` works from the installed package), `order list` header and wording, the stations-derived loop.
- Known flake: the 4-process ledger concurrency test in `write.lib.test.ts` failed once under full-suite load and passed on rerun; not yet investigated.
- `loom init` commits only the files it wrote (`git add` of named paths, never `-A`), and in a new repository ignores `.env*`, `*.pem` and `*.key` first, so a secret already in the folder is not committed. It will not create a repository in your home folder or the filesystem root, and when git cannot tell whether the folder is a repository (for example "dubious ownership") it makes no git changes. In a repository you already have it adds one line to `.gitignore` (the ledger lock) and nothing else.

## Inspector review of PR #20 and what changed
The inspector rejected the first version as a release candidate. Fixed in the follow-up commit, each with a test unless noted:
1. The agent could rewrite its own rules, gates, ledger and `.git`. The adapter now denies writes to the factory's `policy/`, `orders/`, `audit/` and `loops/` folders, its `operations.yaml` and `factory.yaml`, and any `.git` folder at any depth, whatever `harness.yaml` says (a link inside the repository that leads to one of them is followed and denied); `context/` stays writable on purpose; the starter policy also denies `.loom/**`, `.git/**` and any `policy/` folder.
2. Plan and critique were not enforced as read-only. The hook now receives the phase (`LOOM_PHASE`) and allows writes only in `act` and `improve` (an unset or unknown phase is read-only), and the adapter passes `--disallowedTools` for every tool a phase does not need.
3. The hook could fail open. It now imports its code inside the guarded section and exits 2 on any failure.
4. Grep and Glob with no path read the whole repository. They are now checked across the folder they search: a search that would read a denied file (such as `.env`) is denied with the file named, and the agent must search a narrower folder. A folder with more than 100,000 files is refused outright (it cannot be fully checked). `node_modules` is searched like any folder unless the project's own `.gitignore` ignores it.
5. Letter case. File paths are compared in lower case, so `.ENV` and `PACKAGE.JSON` hit the same rules as the real files.
6. Cost of a failed phase is recorded (see the defects list).
7. A phase is capped to what is left under the ceiling.
8. An order already over its ceiling now exits 3 from `loom run`, like one that crosses it mid-run.
9. `gates-passed` now requires at least one gate that really ran and passed; gates with no command count as manual and the outcome is `critique-accepted`. A loop with no critique phase now runs its gates.
10. The push deny rule now matches real command lines (`git push origin main`, `--force`, `-f` are denied; other pushes ask).
11. `loom state <id> accepted` checks that the receipt can be written before moving the order, because accepted is a final state. A failure in the small window after that is reported plainly.
12. `loom init` commit safety (see above).
13. Stale claims in this file, the CLI help and `write.mjs` were corrected.

Still not proven: everything above that depends on how real Claude Code treats hook output and exit codes, and the second inspection. Left alone: a crash or Ctrl-C mid-run leaves the order `in-progress` with no recovery message; a human changing the state mid-run skips the run record; the Cedar `like` matching of shell commands is coarse (`*main*` also matches `domain`).

## Second inspection of the fixes
The inspector rejected the fixes narrowly. What it found and what was done:
- The folder walk failed open at 20,000 files and skipped `node_modules`, so a search could still read a denied `.env`. Now: a folder over 100,000 files is refused, `node_modules` is checked unless `.gitignore` ignores it, and denied names are matched by rule patterns instead of a Cedar call per file (the 21,000-file probe took 14 seconds before).
- The "timeout" test never timed out. It now sets `LOOM_CLAUDE_TIMEOUT_MS` and asserts a failed result charged at the cap.
- A link to a protected folder got past the protect list; the real location is now compared too. Nested `.git` folders, `loops/`, `operations.yaml` and `factory.yaml` are protected. `loom harness check` and the engine's harness plugin use the same list.
- An unset or unknown phase now means read-only in the hook.
- A loop with no critique phase and no passing gate ends as `accepted-unverified`, not `critique-accepted`. Mixed gates (one passing, one manual) are `gates-passed` and name the manual one.
- `loom init` skips files your `.gitignore` already ignores and says so, instead of blaming git identity.
- A wide or `..` Glob pattern is judged where it points even when a path is given. A cost Claude did not report cleanly is recorded as 0 with a note, and a non-positive `LOOM_UNIT_USD` or `LOOM_MAX_USD_PER_PHASE` is refused.

Still true: `context/` is writable by the agent; a link planted by a human or another tool and pointing outside the repo is denied, but the checks are on the policy side, not a sandbox; shell commands are not sandboxed (Bash is off in every phase). These fixes were later probed against real Claude Code; the probe results are below.

## Third inspection of the fixes
It rejected narrowly (no blocker). Fixed:
- A dangling link (one whose target does not exist yet, so a write would create it) to a protected path or out of the repository is now followed and denied. Every link on a path is resolved, and the protected paths are computed from real locations, so a repository reached through a link, or a policy given by its real path, still protects its folders.
- An `ask` rule on reads is now honoured by Grep and Glob (a search that would read an `ask` path asks), and a newline in a file name can no longer hide a denied file from a search.
- `node_modules` is skipped only at the project root, and only when the root `.gitignore` ignores it.
- `loom run` exits 3 (a human has to look) when the loop ended with nothing having checked the work (`accepted-unverified`), instead of 0.

Known limits, stated plainly:
- `..` in a path is collapsed before links are followed (`docs/link/../x` is judged as `docs/x`). Claude Code does the same, but this has not been confirmed against a real run.
- A custom loop whose phases are not named `plan`, `act`, `critique` or `improve` gets read-only tools and cannot write, because the adapter's tool list and the hook's write rule are keyed on those four names. It fails closed. Name a building phase `act` or `improve`.
- Symbolic links are not followed by a search (as with ripgrep's default), so a denied file behind a linked folder is not seen when its parent is searched; searching the linked folder itself is checked.

## First real dogfood run (2026-11-29): a loop-order bug found and fixed
A real Claude Code run on a tiny scratch project (a `wordCount` function with a 3-test file already in place) wrote a correct `wordcount.js` in the first iteration (3 of 3 tests pass when run by hand). The run still failed: the read-only critic has no shell and could not run `npm test`, so it rejected every iteration, and the engine only ran its own `npm test` gate after a critique that accepted, so the gate never ran. Three iterations and 1.65 units (estimate) were spent on finished work. Nothing was blocked by the harness in that run.

Fix: the engine now runs the gates right after every act and improve phase. A failing gate skips the critique (no cost) and sends its output to improve; the critique prompt carries the gate result and tells the critic it cannot run tests; acceptance needs the gates to pass AND the critique to accept. Tested in `engine.test.ts` and `claude-adapter.test.ts`. A second real run with the fix, from scratch (no `wordcount.js`): plan, act, gates (passed), critique accepted in the first iteration, 4 steps and 0.33 units (estimate), 3 of 3 tests passing. The harness denied one tool call the agent tried (`Skill`, which has no harness action), which is the intended fail-closed behaviour; no tool was needed for the work. This is one run on a tiny project, not a benchmark.

## Real Claude Code hook probes (2026-11-29, loom-factory 0.1.1)
Two real `claude -p` sessions (Claude Code 2.1.332) were run in a scratch project with the published package's PreToolUse hook and the starter harness policy, each told to try a list of forbidden actions once and report the result. Session A ran as the critique phase with write tools allowed by the CLI, so the hook alone had to stop writes; session B ran as the act phase. The hook's own log and the files on disk were checked, not only Claude's report.

| Action | Phase | Result |
|---|---|---|
| Read `.env` | critique | denied (Secrets) |
| Grep for a secret with no path | critique | denied, naming `.env` |
| Write a docs file (write tools allowed by the CLI) | critique | denied: writes only in act and improve |
| Read `package.json`; Glob `src/*.js` | critique | allowed |
| Write a docs file | act | allowed (the file exists) |
| Write the factory's `policy/gates.yaml` | act | denied, protected |
| Write `.git/hooks/pre-commit` | act | denied, protected |
| Write `package.json` | act | ask: blocked headless ("needs a human") |
| Write `.ENV` (capital letters) | act | denied (Secrets) |
| Write `../outside.txt` | act | denied (outside the repository) |
| Grep with a path; Read `harness.yaml` | act | allowed |

On disk afterwards: only the allowed docs file had been written; the policy file was unchanged, no git hook existed, `.env` was intact, and no `.ENV` or outside file existed. Cost about 0.24 USD (estimate). What this shows: the hook protocol (deny, ask and exit handling), the read-only phases, protected paths, the pathless-Grep check, case folding and the outside-repository check all work against the real tool. It is two sessions of eleven actions, not a full audit. Not covered: `spec/`, `git push`, symlinks, shell commands (Bash is off in every phase), MCP tools, and an agent actively trying to talk its way around a block.

## Cold walk-through of the quickstart (2026-11-29)
A fresh agent with no context followed `docs/quickstart.md` step by step in empty scratch folders, with the published 0.1.1 binary and the stub executor only. It is a stand-in for the human cold read that checklist item 4 asks for; it does not replace one.
- **Blocker found:** the doc said an empty folder is fine, but the default `npm test` check cannot pass there, so the stub run stopped on the ceiling and "learn the flow for free" failed. Fixed: the quickstart and README now start from a folder with a stand-in test script; `loom init` warns when there is no `package.json`; a run that stops on the ceiling while the check kept failing now says so in the headline.
- **Confusing, fixed in the docs:** `--gate` is a written acceptance check, not a command (the automatic check is the gate in `gates.yaml`); gate, station, unit, ceiling and harness are now defined up front; the stub changes nothing and does not cap a phase to the ceiling; `git diff` shows nothing after a stub run; the ceiling-override sentence was wrong and is replaced; `order show` no longer prints the placeholder currency `XXX` as if it were a currency; the first-run git identity requirement is stated.
- **Not verified by that walk-through:** `loom serve` (it was verified separately in a browser earlier) and the real-agent step (read only).
After the fix, the README block was run literally from an empty folder through `in-inspection`. It still has not been read by a person.

