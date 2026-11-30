# Plan for ord_000025: gate hardening (item 8)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `025-gate-hardening.yaml`. Catalog item: `implement-runtime-feature`. Placeholder budget units; nothing is billed.

## Status checks

- Item 2 (ord_000018, PR #41) already makes `factories/<factory>/policy/**` read-only through `protectedPaths` and the protected-file diff; Cedar also asks for policy writes.
- Item 8 therefore does **not** need to edit `factories/loom-core/policy/`. It adds the missing gate-owned fixtures and verifier code to the protected set, plus a proof command.
- WIP: ord_000024 is `in-inspection`; this order is one in-progress. Total 2 of 3. No new dependency.
- No change planned under `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS, `.claude/settings.json`, or `runtime/src/`.

## What is weak today

1. `policy/gates.yaml` names CI jobs, but no local command proves that a gate can fail. A check that always exits 0 looks green.
2. Gate definitions are protected, but gate fixtures, the verifier and the gate test are not in the protected list.
3. A test diff can delete an assertion, add `.skip`/`.only`, or refresh a snapshot without a gate noticing.
4. The gate runner trusts each command's exit code, but there is no seeded defect to prove the exit code is meaningful.

## Proposed design

### `loom gates prove`

1. Read `factories/<factory>/policy/gates.yaml`; require every gate id to have a verifier and a fixture.
2. Create a clean detached `git worktree` at the requested ref. Link the repository's installed `node_modules` into it; no source from the working tree is used.
3. For each gate:
   - reset to the ref and clean untracked files;
   - run the gate against the clean checkout (automated gates only) and require a pass;
   - apply the seeded-defect fixture and require a non-zero exit;
   - fail the proof if the gate passes the defect, if the clean baseline fails, or if the verifier is missing.
4. Apply `--held-out <dir>` fixtures the same way. The directory is outside the repo, so its cases are not visible to the acting agent; local runs report that none were supplied.
5. Always remove the worktree, including on failure.

The proof runner is the authority. It never reads a gate's self-reported result, never accepts `0` from a gate that did not run, and exits 1 if any gate has no fixture or fails its proof.

### Gate verifiers

| Gate | Verifier | Fixture |
|---|---|---|
| schema-validity | `node spec/validate.mjs` | invalid schema file |
| examples | `node spec/validate.mjs --examples` | invalid example under a `valid/` folder |
| factory-yaml | `node spec/validate.mjs --instances factories/loom-core` | malformed factory YAML |
| frontmatter | in-repo checker over context and `.claude` markdown | markdown with no frontmatter |
| link-check | in-repo relative-link checker | broken relative link |
| docs-lint | in-repo H1/empty-heading/TODO checker | two H1 headings |
| acceptance-test | fixture input: gate list and evidence | missing evidence |
| cost-note | fixture input: PR cost section | missing cost section |
| wip-limit | ledger + operations WIP checker in the clean checkout | over-limit ledger |
| human-review-spec | fixture input: review record | unapproved review |
| human-review-policy | fixture input: review record | unapproved review |

Automated gates run their real check. The last five are **simulated** because the real gate is a person, a PR body or GitHub branch protection; the fixture proves the rule the runner can enforce, and the output says `simulated`. This limit is stated in the docs and PR, not hidden.

### Diff lint

`loom gates lint-diff --base <ref>` reads `git diff --unified=0 <base>` and fails on:

- a removed assertion line in a test file (`expect`, `assert`, `t.equal`/`t.deepEqual`, `should`);
- an added `skip`, `only`, `xit`, `xdescribe`, `pytest.mark.skip` or `@unittest.skip` marker;
- a snapshot update (`--updateSnapshot`, `--update-snapshots`, `-u` on a test command, or a changed `.snap` file);
- a change to a protected gate path (gate definition, fixture, verifier or gate test).

The check takes its verdict from the command exit code. It is intentionally strict and may need a human override for a genuine test rewrite; the override is a separate, reviewed decision, not a flag that the agent can add to a run.

### Protected files

Add to `DEFAULT_PROTECTED_PATHS`: `runtime/bin/lib/gate-hardening.mjs`, `runtime/bin/lib/gate-hardening.d.mts`, `runtime/bin/lib/engine/gates.mjs`, `runtime/test/fixtures/gates`, `runtime/test/gate-hardening.test.ts`.

Policy already protects `factories/<factory>/policy/**`; gate definitions stay there. The fixture/test/verifier additions are runtime-owned, so item 2's snapshot sees them even if a future policy accidentally allows a write.

### Held-out cases

`--held-out <dir>` accepts a directory shaped like the in-repo fixture tree. A CI job can point it at a checkout or artifact the agent cannot read; a local run without it still proves the committed fixtures and prints `held-out: none configured`. The repo **cannot** make a committed case hidden from an agent that can read the repo; claiming otherwise would be dishonest. The mechanism, not a secret fixture in git, is the deliverable.

### StrykerJS

Not used. It is optional and would add a dependency and licence review; the seeded-defect fixtures give the required control without it. No package.json change.

## Route

| Station | Work centre | What happens |
|---|---|---|
| plan | planner | this file; branch |
| build | builder | gate-hardening module, fixtures, CLI, protected list, tests, docs |
| inspect | inspector (read-only) | acceptance checks, protected-file proof, minimal fixes |
| release | maintainer | PR with cost note and limits |

## Files expected

- `runtime/bin/lib/gate-hardening.mjs` and `.d.mts` (new)
- `runtime/bin/loom.mjs` (wire `loom gates prove|lint-diff`)
- `runtime/bin/lib/protected-snapshot.mjs` (protected gate assets)
- `runtime/test/gate-hardening.test.ts` (new)
- `runtime/test/fixtures/gates/**` (new; every gate)
- `runtime/README.md` (commands and limits)
- `factories/loom-core/orders/025-gate-hardening.yaml`, `025-plan.md`, `ledger.yaml`, `decisions-index.md` (order records only)

Not touched: `spec/`, `policy/`, `.github/`, CODEOWNERS, `.claude/settings.json`, `package.json`.

## Acceptance checks (restated)

- [ ] C1 every gate has a fixture and verifier; `loom gates prove` fails if a gate passes the defect, and a clean automated gate passes.
- [ ] C2 missing/always-failing gates are reported, never counted as pass; manual gates are marked simulated.
- [ ] C3 gate definition, fixture, verifier and gate test edits fail the protected-file run.
- [ ] C4 diff lint catches deleted assertions, skip/only markers and snapshot updates.
- [ ] C5 `--held-out` works from outside the repo and local absence is reported.
- [ ] C6 no new dependency; no policy/spec/CI change; full checks pass.

## Cost estimate (ESTIMATE) vs ceiling 15

| Stage | Estimate | Basis |
|---|---|---|
| plan | 0.5 | read item 2, gates, engine, tests |
| build runner + fixtures | 7.0 | clean worktree, 11 gates, CLI, fixtures |
| tests + inspection | 2.0 | unit, integration, diff fixtures |
| docs + PR | 0.8 | README, order record, release note |
| Contingency | 1.5 | one clean-checkout or docs-lint surprise |
| Total expected | 11.8 | under 15 |

Stop rule: if the clean-checkout path or the manual-gate simulation needs a policy or CI change, stop and draft it for approval rather than widening this order.

## Risks

1. **Simulated manual gates.** A local test cannot prove GitHub branch protection. The runner labels these `simulated`; the real gate remains GitHub. This is the main honesty limit.
2. **Fixture drift.** A fixture can stop representing the gate. The clean baseline must pass, and the test asserts the exact gate id set, so adding a gate without a fixture fails.
3. **Clean checkout differs from production.** Worktree plus linked `node_modules` is clean for tracked files, not a fresh install. A dependency-only failure may not appear; `npm ci` in CI remains the full check.
4. **Diff lint false positives.** A legitimate test rewrite is blocked. That is deliberate; the override is a human decision, documented, not an agent flag.
5. **Held-out unavailable locally.** The repo cannot hide committed cases; without an external directory the proof is weaker and the output says so.
6. **Protected-path false positives.** The added runtime paths are Loom-repo-specific; a different workspace simply records them as missing and does not gain protection until it opts in via `LOOM_PROTECTED_PATHS`.
7. **No StrykerJS.** Mutation testing would find stronger test gaps but adds a dependency; left as a later order, consistent with the prompt.

## Ledger

Add ord_000025 as `in-progress`, then `in-inspection`; dependency ord_000018; loop build-feature; actuals estimate.

## Inspection record

Date: 2026-11-30. Inspector: self-inspection against the acceptance gates; no separate human inspector for this order. Merged in PR #52; accepted 2026-11-30.

- **C1 pass.** `loom gates prove --ref HEAD` returned 0 with 11 gates. Each `PASS` line means the clean baseline or clean fixture passed and the seeded defect made the gate exit non-zero. An always-pass command was separately tested and fails the proof.
- **C2 pass with a stated limit.** The runner reports `json (simulated)` for `acceptance-test`, `cost-note`, `human-review-spec` and `human-review-policy`; those fixtures test the local rule, not GitHub review or branch protection. `wip-limit` runs its real ledger checker in the clean checkout. `docs-lint` uses a fixture tree because the repository already has non-blocking docs-lint debt; the real `docs-lint` command still fails the current tree, which is why it is non-blocking.
- **C3 pass.** `GATE_PROTECTED_PATHS` contains the policy file, the verifier, the CLI, the engine gate runner, the fixture tree and the gate test. A real `runOrder` test edits `runtime/bin/lib/gate-hardening.mjs` during `act` and gets `protected-files-changed` with that path named.
- **C4 pass.** `loom gates lint-diff --diff-file` returned 1 for a removed `expect` and an added `it.skip`; the unit test also covers snapshot updates (`vitest -u`), deleted tests and protected gate edits. The verdict is the exit code.
- **C5 pass with a stated limit.** `--held-out <dir>` runs cases outside the repo and the tests cover it. The repo cannot hide a committed case from an agent that can read the repo; a local run prints `held-out: none configured`. Real held-out cases must come from CI or another access-controlled location.
- **C6 pass for the local checks.** Full runtime suite 383 tests, typecheck, lint, root suite 3/3, schema 22/22 valid and 20/20 invalid, factory instances 38 checked/4 skipped/0 failures, and the relative-link scan 0 broken. No dependency, spec, policy, CI, CODEOWNERS or settings change.

Limits: the clean checkout is a `git worktree` with linked installed `node_modules`, not a fresh `npm ci`; CI remains the fresh-install authority. Manual gates are simulated as above. No StrykerJS dependency was added; mutation testing remains optional.
