# Plan for ord_000018: path and protected-file layer

Planner output. All costs are estimates; nothing is billed. Order file: `018-path-guard.yaml`. Catalog item: implement-runtime-feature. Loop: build-feature. Item 2 of the architecture-map roadmap.

## Status checks

- WIP (operations.yaml): total 3; plan/build/inspect 2 each, package 1. ord_000016 (PR #39) and ord_000017 (PR #40) are merged; this PR marks both accepted in the ledger, so ord_000018 is the only active row. Open PRs: 0 before this one.
- Dependencies: ord_000017. The fail-closed hook is merged; this item hardens the path decision the hook already calls.
- Ceiling: the order ceiling 10 matches the catalog ceiling and overrides the default (15). Loop `build-feature` caps one run at 10 units, 120 minutes, 3 iterations.
- Protected files: no change under `spec/`, `factories/loom-core/policy/`, `.github/`, `.claude/settings.json` or `CODEOWNERS`. The runtime-owned `runtime/schemas/ledger.schema.json` already exists; no schema change is needed.

## What is wrong today

`check()` normalises the target and denies a link that escapes the repository, but it authorises the **link name**. A link inside the repository to a denied file is therefore allowed. Probe before the build, with the real loom-core policy:

```
read  docs/leak -> allow (rule 1: Agents may read the repo)
write docs/leak -> allow (rule 3: Documentation)
```

`docs/leak` was a symlink to `.env`. The same shape can reach `spec/`, the policy, the ledger or `.claude/settings.json` with a name the policy allows. After the fix the same probe returns `deny` for both read and write (read: rule 2, Secrets; write: default deny).

Two more escape routes were open: the engine did not snapshot control files before a run, so an agent could edit `.git/hooks/pre-commit` or `.claude/` and the run would still be called accepted; and `showOrder` returned an invalid agent-written order as `fileStatus: invalid` but still let the engine run with `outcome: null` and no gates. The ledger was already schema-checked inside `readLedger`; the order now gets the same treatment before `runOrder` uses it.

## Design

- New `runtime/bin/lib/path-guard.mjs` owns `realResolve`, `cleanTarget`, `protectedPaths` and `symlinkOutside`.
- `cleanTarget` resolves the target against the repo, follows every existing and dangling link, then returns the path relative to the real repository root. It returns null for outside paths, NUL bytes and link loops. `check()` uses that one canonical path for both the policy decision and the protected-path test.
- `claude-map.mjs` resolves filesystem targets through the same `cleanTarget` when the hook supplies `cwd`; `harness.mjs` checks every path the engine reports. A literal `ln -s` whose target resolves outside is denied before Cedar; a dynamic target (`$HOME`, a backtick, `~`) is denied rather than guessed.
- New `runtime/bin/lib/protected-snapshot.mjs` snapshots a configurable list before the run and diffs it after. Defaults: `.git/hooks`, `.git/config`, `.claude/`, `.mcp.json`, `.vscode/tasks.json`, shell rc files, workspace interpreter names and `.venv/bin`/`venv/bin`. A change sets `run.final = "failed"`, `run.outcome = "protected-files-changed"` and names every changed path; the state plugin then stops the order.
- The protected root is the project folder (the parent of a `.loom` workspace). `runOrder` accepts `protectedPaths` and `protectedRoot`; `loom run` reads `LOOM_PROTECTED_PATHS` (comma or newline separated) to replace the default list.
- `showOrder` returns the Ajv problems for an invalid order; `runOrder` refuses `fileStatus !== "ok"` with the file and problems named before state changes. The ledger is already validated against `runtime/schemas/ledger.schema.json` by `readLedger`, so a malformed ledger throws before the engine reads it. Neither is ever passed to a shell.
- No policy or schema change: `spec/`, `.github/`, `.claude/settings.json` and `CODEOWNERS` stay `ask`; a link to them resolves to the real path and keeps the ask.

## Build record

- `path-guard.mjs` has the only `realResolve`, `cleanTarget` and `protectedPaths` implementation; `harness.mjs` imports `cleanTarget` and re-exports `protectedPaths` for the hook.
- `check()` now authorises the canonical path for both reads and writes. The protected-path test uses the same path, and any `.git` segment still denies before Cedar.
- Tests: 5 path-guard unit tests, 3 protected-snapshot unit tests, a `.git/config` link case, a literal `ln -s` case, a `claude-map` realpath case, two engine protected-file cases, a malformed-order case and a malformed-ledger case. Runtime: 21 files, 320 tests passed (311 before this order).
- Verification commands all pass: `npm test -w runtime` (21 files, 320 tests), `npm run typecheck -w runtime`, `npm run lint -w runtime`, root `npm test` (3 suites), `node spec/validate.mjs --instances factories/loom-core` (31 checked, 4 skipped), factory YAML/frontmatter parse (0 failures) and relative links (0 broken).
- The direct before/after probe used the real policy and a temporary repo; no real Claude Code run was made for this item. The hook integration tests spawn the real hook process.

## Acceptance checks (restated)

- [x] C1 One module: path guard functions live in `path-guard.mjs`; harness and claude-map use it; no duplicate realpath code.
- [x] C2 Canonicalisation: absolute, relative, backslash, `..`, NUL, link loop, outside link, dangling link, literal symlink creation.
- [x] C3 Real-path authorization: in-repo links to `.env`, denied files, `.git/config` and control files do not become allow.
- [x] C4 Protected snapshot: configurable list covers `.git/hooks`, `.git/config`, `.claude/`, `.mcp.json`, shell rc files, interpreter paths and `.vscode/tasks.json`; a change fails the run and names the file.
- [x] C5 Agent-written order and ledger are schema-checked before use; a malformed order is rejected with the file named and never reaches a shell.
- [x] C6 Fixtures and existing tests pass: link to `.git/config` denied, edited `.git/hooks/pre-commit` fails, malformed order rejected.
- [x] C7 No protected changes; typecheck, lint, spec validator, factory YAML and links.
- [ ] C8 Human review before merge.

## Files expected

- `runtime/bin/lib/path-guard.mjs`, `path-guard.d.mts`, `protected-snapshot.mjs`, `protected-snapshot.d.mts` (new)
- `runtime/bin/lib/harness.mjs`, `harness.d.mts`, `claude-map.mjs`, `claude-map.d.mts`
- `runtime/bin/adapters/claude-hook.mjs`, `runtime/bin/lib/engine/index.mjs`, `engine/index.d.mts`, `engine-cli.mjs`
- `runtime/bin/lib/workspace.mjs`, `workspace.d.mts`
- `runtime/README.md` (the protected list and its environment setting)
- `runtime/test/path-guard.test.ts` (new), `runtime/test/protected-snapshot.test.ts` (new), `runtime/test/harness.test.ts`, `runtime/test/claude-adapter.test.ts`, `runtime/test/engine.test.ts`
- `factories/loom-core/orders/018-path-guard.yaml`, `018-plan.md`, `ledger.yaml`

## Cost estimate

| Step | Units | Notes |
|---|---|---|
| Plan, build, tests, inspection | 7.5 | Three layers: paths, snapshot, schema validation |
| Rework contingency | 2.0 | One rejected inspection |
| Total expected | 9.5 | Under the 10-unit ceiling |

Actual recorded in the ledger: 6.0 units, 1 iteration, estimated. No real Claude spend was measured; this order used local tests and probes. The plan estimate was 9.5.

Stop rule: if build plus inspection exceeds 7.5 actual, pause and ask before rework.

## Risks

1. Resolving the real path changes decisions for every existing link; the full suite and the hook tests must stay green.
2. A symlink can be swapped between check and write (TOCTOU); the hook is advisory and still cannot make the filesystem atomic. Only a sandbox closes that gap (item 3).
3. Hard links are not resolved by realpath; an existing hard link inside the repo to a denied file would still carry the allowed name. Agents cannot create hard links with Write/Bash off, so this is a residual risk, not a new gate.
4. A policy path outside the repository still yields no protected paths; the adapter passes `LOOM_HARNESS_POLICY_SOURCE` for this reason and the hook tests cover the pinned copy. A direct `loom harness check` with an outside policy is not protected by this layer.
5. The protected snapshot is not atomic with the run: a change made and restored before the final diff is invisible, and a concurrent process can race the check. It narrows the ordinary escape route; it does not replace a sandbox.
6. `symlinkOutside` reads `ln -s` as text. A dynamic target is denied, but another program that creates a symlink (a script, an editor plugin) is outside its reach; the policy and the sandbox remain the backstop.
7. The protected list defaults to interpreter names at the project root and `.venv/bin`/`venv/bin`, not every possible interpreter path. A project with an unusual interpreter location must add it with `LOOM_PROTECTED_PATHS`; the list is documented in `protected-snapshot.mjs`.
8. False positives are possible: a legitimate dependency install that changes `node_modules` is not protected, but an agent editing `.claude/` or `.git/config` stops the run. The list is deliberately small and configurable.
