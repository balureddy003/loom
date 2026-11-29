# Plan for ord_000017: fail-closed Cedar hook

Planner output. All costs are ESTIMATES except the small real-Claude probes noted below. Order file: `017-fail-closed-cedar-hook.yaml`. Catalog item: implement-runtime-feature. Loop: build-feature. Placeholder budget units; nothing billed.

## Status checks

- WIP (operations.yaml): total 3; plan/build/inspect 2 each, package 1. ord_000016 merged as PR #39 at 20:55; its ledger row still says `in-inspection`, so it counts as one active row until a follow-up marks it accepted. Open PRs: 0. Starting ord_000017 is 2 of 3 total rows (016 and 017), within the total limit; no other work is active. This PR does not change the 016 row.
- Dependencies: ord_000016. It is merged, so the facts are on main. Item 0 confirmed `onFailure` (>=2.1.295) and `timeout`; it also found `--no-session-persistence`, which is not used by this item because there is no defer.
- Ceiling: order ceiling 8 overrides the catalog ceiling (10) and default (15). Loop `build-feature` caps one run at 10 units, 120 minutes, 3 iterations; the order ceiling is the stop line.
- Protected paths: `git status` clean; no change under spec/, policy/, .github/, .claude/ or CODEOWNERS planned.

## Acceptance checks (restated)

- [x] C1 Settings: `onFailure: "block"`, numeric `timeout`, `disableAllHooks: false`, `--setting-sources user`, explicit settings file outside the workspace, no `--bare`. Unit test reads the settings file the adapter wrote.
- [x] C2 Policy isolation: adapter copies `LOOM_HARNESS_POLICY` to a temp file outside the repo and passes that path to the hook; the copy matches the source bytes. Unit test via a fake `claude`.
- [x] C3 Fatal paths: malformed stdin, missing policy, bad YAML, timeout -> exit 2 and a deny line in `LOOM_HOOK_LOG`. Tests spawn the real hook.
- [x] C4 Crash contract: a contract stub that follows Claude's hook exit rules cannot write the marker when the hook exits 2; the settings say `onFailure: "block"`. Manual real-Claude check for project-settings isolation.
- [x] C5 Pin: `runtime/package.json` has `"@cedar-policy/cedar-wasm": "4.15.0"` (no caret) and the lockfile resolves 4.15.0; advisory GHSA-c33x-vcv4-vg3g does not cover it.
- [x] C6 Existing runtime tests pass; `git diff --name-only` shows no policy/, spec/, .github/, CODEOWNERS or .claude/settings.json change.
- [ ] C7 PR template filled, cost note honest, human reviews.

## Route

`implement-runtime-feature`: plan -> build -> inspect -> package -> release, loop build-feature, SLA 5 days (120 hours), warranty 30 days.

| Station | Work center | What happens |
|---|---|---|
| plan | planner | This file; branch `order/ord_000017-fail-closed-cedar-hook` |
| build | builder | Hook, adapter, tests, pin; no policy change |
| inspect | inspector (read-only) | C1 to C6, verdict |
| package | release-packager | PR body, cost note, provenance |
| release | maintainer | Human review and merge |

## Files expected

- `runtime/bin/adapters/claude-hook.mjs` (log fatal reasons, watchdog)
- `runtime/bin/adapters/claude-code.mjs` (settings, timeout, onFailure, policy copy, setting sources)
- `runtime/test/claude-adapter.test.ts` (new failure and isolation tests)
- `runtime/package.json`, root `package-lock.json` (exact cedar-wasm 4.15.0)
- `factories/loom-core/orders/017-fail-closed-cedar-hook.yaml`, `017-plan.md`, `ledger.yaml`

Not touched: `factories/loom-core/policy/`, `spec/`, `.github/`, CODEOWNERS, `.claude/settings.json`. No dependency is added; cedar-wasm is already a dependency.

## Design notes

- `onFailure: "block"` is the only Claude Code setting that covers a hook that cannot start or exits with anything other than 2. Exit 2 remains the hook's own fail-closed path and is used for malformed input and policy errors.
- The internal watchdog (`LOOM_HOOK_TIMEOUT_MS`, default 5000) exists so the hook can log why it timed out. The Claude Code registration timeout is 10 seconds, leaving the watchdog time to fire first.
- `--setting-sources user` excludes project and local `.claude/settings.json`; the explicit `--settings` file is outside the workspace and `disableAllHooks: false` is explicit, so project/local settings cannot turn hooks off. Hook lists merge, so an ignored project hook cannot replace ours.
- Copying the policy to the temp directory pins the bytes the hook reads. `LOOM_HARNESS_POLICY_SOURCE` keeps `protectedPaths` anchored to the original factory, so the copy does not move the orders, ledger, loops or policy out of the protected set.

## Builder verification record (2026-11-29)

Not a substitute for the inspector; this is what the builder ran.

| Check | Evidence |
|---|---|
| C1 settings | `runtime/test/claude-adapter.test.ts` reads the settings file the adapter wrote: `disableAllHooks: false`, matcher `*`, `timeout: 10`, `onFailure: "block"`, `--setting-sources user`, no `--bare`. |
| C2 policy copy | Same test: the fake `claude` sees a `LOOM_HARNESS_POLICY` path outside the repo, and the copied bytes equal `factories/loom-core/policy/harness.yaml`. The adapter also passes `LOOM_HARNESS_POLICY_SOURCE`; a hook test writes the ledger through a pinned copy and is still denied, so copying does not move the protected folders. |
| C3 fatal paths | New test spawns the real hook for malformed stdin, a missing policy file, an unparseable policy and a stdin that never closes; each exits 2 and appends a deny with a reason to `LOOM_HOOK_LOG`. |
| C4 crash blocks | The contract stub follows Claude's exit rules; with a malformed policy the hook exits 2 and the stub writes no marker, while the same stub with the real policy writes the marker. Real Claude Code 2.1.332 through the adapter: malformed policy, two Write attempts, both denied, no marker; with the real policy the same request created `docs/probe.txt` containing `ran`. |
| C4 project isolation | Real Claude probe, same flags the adapter passes: control without `--setting-sources` loaded both the project hook and the explicit hook; with `--setting-sources user` only the explicit hook ran, and Read returned `hello probe`. |
| C5 pin | `runtime/package.json` and the root `package-lock.json` (the workspace lock) say exactly `4.15.0`; `npm install --package-lock-only` reports 0 vulnerabilities. |
| C6 tests and scope | `npm test -w runtime`: 304 passed. `npm test` at the root: 3 suites passed. `npm run typecheck -w runtime` and `npm run lint -w runtime` pass. `node spec/validate.mjs --instances factories/loom-core`: 30 checked, 0 failures. Factory YAML/frontmatter parse: 0 failures; relative links: 0 broken. `git diff --name-only` touches only runtime files and the three order files; no policy/, spec/, .github/, CODEOWNERS or .claude/settings.json change. |

The real probes used a local `claude` 2.1.332 with a Haiku wrapper and `--max-budget-usd 0.5`; they are manual evidence, not CI. The four adapter runs (two before and two after the source-path fix) reported 0.01 units each; the two direct isolation runs are not measured here.

## Cost estimate (ESTIMATE) vs ceiling 8

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | Order, plan, repo and tests read |
| build | 2.5 | Hook watchdog/logging, adapter settings/copy, tests |
| inspect and fixes | 2.0 | Failure matrix, contract stub, real-Claude isolation probe |
| package and PR | 0.5 | Template, cost note |
| Subtotal | 5.5 | |
| Rework contingency | 1.5 | One rejected inspection |
| Total expected | 7.0 | About 88 percent of ceiling |

Actual recorded in the ledger: 4.0 units, estimated (2 iterations; 0.04 units measured from the four adapter probes). The rest is the builder/inspector estimate; no invoice was produced.

Stop rule: if build plus inspection exceeds 5.5 actual, pause and ask before rework.

## Risks

1. Project settings isolation depends on Claude Code honouring `--setting-sources user`; verify with one real run, not only the flag.
2. The 5 s watchdog interrupts waits (stdin, import), not a synchronous CPU stall; a CPU stall is blocked by Claude's 10 s registration timeout plus `onFailure`, but it may have no log reason. The test uses a stdin wait, which the watchdog covers.
3. The contract stub is not real Claude; it proves the registered settings and hook exit code, not the vendor's implementation.
4. Pinning exact 4.15.0 may block a future security update; the pin is deliberate and the advisory range is recorded.
