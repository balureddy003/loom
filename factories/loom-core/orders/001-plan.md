# Plan for ord_000001: Ship spec v0.1 examples, validator and release notes

Planner output. All costs are ESTIMATES (nothing measured; no actuals yet). Order file: `001-publish-spec-v0.1.yaml`. Catalog item: implement-spec-schema. Loop: spec-change.

## Status checks

- WIP (operations.yaml wipLimits): totalInProgressOrders 3, plan 2. Orders in progress today: 0 (ord_000001 ready, 000002 and 000003 draft). Within limits.
- Dependencies: ord_000001 dependsOn [] so it can start. ord_000002 and ord_000003 are blocked on it.
- Ceiling: order costCeiling 10 overrides the catalog ceiling of 5 and the default 15 (ceilingRule). Order price is 13, so margin is 3 on paper; this is placeholder budget units.
- Local tooling: neither `jsonschema` nor `pyyaml` is installed on this machine (checked), so no baseline run was possible. Baseline claims below are from reading files.

## Acceptance checks (restated, with the exact command)

Run from the repo root. The venv is `python3 -m venv .venv && .venv/bin/pip install jsonschema pyyaml`.

- [ ] C1 Before state, recorded in the PR: `ls spec/examples` fails (folder absent) and `python3 spec/validate.py --examples` is rejected as an unknown mode. Capture both before editing.
- [ ] C2 `.venv/bin/python spec/validate.py --examples` exits 0 and prints per-schema counts (valid N, invalid M) for all 8 schemas.
- [ ] C3 Counts: `for d in spec/examples/*/; do echo $d $(ls $d/valid | wc -l) $(ls $d/invalid | wc -l); done` shows 8 folders, each with >= 2 valid and >= 2 invalid.
- [ ] C4 Each invalid file fails for the reason in its name. Checked by the validator itself in --examples mode (see naming convention); a deliberately mislabelled file must make the run exit non-zero (inspector demonstrates once).
- [ ] C5 `.venv/bin/python spec/validate.py --instances factories/loom-core` exits 0, prints the list of x- kinds skipped (x-FactoryOperations, x-OrderLedger, x-VerificationGates, and x-OnboardingGates if that is its kind).
- [ ] C6 Proposed `spec-examples` job exists as a diff in the PR description and in `docs/releases/ci-spec-examples.diff` (not applied to .github/). Maintainer applies it.
- [ ] C7 `docs/releases/spec-v0.1.0.md` lists the 8 schemas, validate commands, and gaps: extensions, event envelope, verification gate, client. `grep -c` for each gap word.
- [ ] C8 Existing behavior unchanged: `.venv/bin/python spec/validate.py` (no flags) still exits 0; CI jobs json-schemas and factories-yaml still pass.
- [ ] C9 human-review-spec: maintainer approval on the PR; maintainer tags spec-v0.1.0 after merge (agents do not tag).
- [ ] C10 DoD items: PR cost note filled, inspector verdict accept, no TODO without an issue.

## Route

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner (this) | build-feature | This file; ledger stays ready until commissioned |
| design | spec-author | spec-change run 1 | Folder layout, naming convention, example JSON, validator modes. All under spec/, so every write is an "ask" |
| build | builder | build-feature | `docs/releases/spec-v0.1.0.md`, CI diff file, spec/README edits if the maintainer delegates them |
| inspect | inspector (read-only) | doc-quality plus spec-change critique | Runs C1 to C8, writes verdict and cost note |
| package | release-packager | none | Release notes polish, CHANGELOG entry (docs/releases and CHANGELOG.md scope), PR description with CI diff |
| release | maintainer (human) | none | Approves PR, applies ci.yml diff, merges, tags spec-v0.1.0 |

Note: station `build` is scoped to docs/ and factories/ for the builder; validate.py and examples are under spec/ so they belong to spec-author. Keep that split to respect harness write scopes.

## File-by-file change list

New (spec-author, human approval required, under spec/):
- `spec/examples/<schema>/valid/*.json` and `spec/examples/<schema>/invalid/*.json` for the 8 schemas. `<schema>` is the schema file name without `.schema.json`: factory-template, outcome-order, context-pack, loop-contract, meeting-template, harness-policy, cost-event, return-order. Minimum 32 files (2+2 each); estimate 40 with a third valid example for outcome-order and factory-template.
  - Valid: `minimal.json`, `full.json` (descriptive names).
  - Invalid naming convention: `<defect>-<subject>.json`, where defect is one of `missing`, `wrong-type`, `extra`, `bad-value`, and subject is the property. Examples: `missing-kind.json`, `extra-unknown-key.json` (additionalProperties), `wrong-type-amount.json`, `bad-value-specversion.json`. The validator maps defect to the jsonschema error keyword (required, type, additionalProperties, pattern/enum/const) and the subject must appear in the error path or message. One defect per file, otherwise the check is ambiguous.
  - JSON, not YAML, so the existing json-schemas CI job already parses them and no new dependency is needed for that job.

Edited (spec-author, under spec/):
- `spec/validate.py`: keep the no-flag behavior. Add `--examples` (default root `spec/examples`; for each schema run all valid files expecting zero errors, all invalid files expecting >= 1 error whose keyword and subject match the filename; print counts; fail if a schema has fewer than 2 and 2 or if a folder has no matching schema). Add `--instances PATH` (walk PATH for .yaml/.yml/.json and `.md` with frontmatter; pick schema by `kind`; if kind starts with `x-`, skip and list; unknown non-x kind is a failure; validate the rest). Import yaml lazily so the default mode needs only jsonschema. Also fix the exit code to `sys.exit(1 if bad else 0)` since `sys.exit(bad)` can wrap at 256 errors.
- `spec/README.md`: document the examples layout, naming convention and the two modes; add `pyyaml` to the install line.

New (builder or release-packager, under docs/):
- `docs/releases/spec-v0.1.0.md` (outline below).
- `docs/releases/ci-spec-examples.diff` (the diff below, for the maintainer to apply).
- `CHANGELOG.md` entry if the file exists or is created by release-packager (it is listed in spec/README as a proposal; confirm with maintainer).

Edited under orders/ (planner): `ledger.yaml` actuals after completion only.

Not touched: `.github/`, `policy/`, `.claude/`, `CLAUDE.md`.

## Proposed ci.yml job (diff for the maintainer; agents cannot edit workflows)

```diff
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ jobs:
+  spec-examples:
+    runs-on: ubuntu-latest
+    steps:
+      - uses: actions/checkout@v4
+      - run: python3 -m pip install --quiet jsonschema pyyaml
+      - name: Schemas valid, examples behave as labelled
+        run: python3 spec/validate.py --examples
+      - name: Factory files conform (x- kinds skipped)
+        run: python3 spec/validate.py --instances factories/loom-core
```

Insert before `factories-yaml:`. After merge the maintainer also edits `policy/gates.yaml` examples gate `ciJob: spec-examples` (policy change, human approval, separate PR or same PR by maintainer) and marks the job required in branch protection.

## Release notes outline: docs/releases/spec-v0.1.0.md

1. What v0.1.0 is (draft, 0.x, Apache-2.0; minor versions may break).
2. The eight schemas, one line each with link to the file and its examples folder.
3. How to validate: venv install, `validate.py`, `--examples`, `--instances`, ajv alternative.
4. Conventions in force: kind and specVersion, ids, money, additionalProperties false.
5. Example and filename convention for invalid files.
6. Known gaps: extensions (x- keys proposed but not in schemas, no schema for x- sidecar kinds), event envelope (event.schema.json planned), verification gate (x-VerificationGates is a proposal), client (no loom CLI; `loom validate` planned).
7. Upgrade notes and tag instructions (maintainer creates tag spec-v0.1.0).

## Cost estimate (ESTIMATE, not measured) vs ceiling 10

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | This plan; reading about 40 files |
| design (spec-author) | 3.5 | 32 to 40 small JSON files plus validate.py modes plus README edit; about 1 loop run |
| build (builder) | 1.0 | release notes, CI diff file |
| inspect (inspector) | 1.0 | runs C1 to C8, includes one mislabel demonstration |
| package | 0.5 | changelog, PR text |
| Subtotal | 6.5 | |
| Rework contingency (one extra spec-change iteration) | 1.5 | |
| Total expected | 8.0 | |
| Pessimistic (two rejected inspections, stop-the-line trigger) | 10+ | would hit the ceiling |

Verdict: 8.0 expected vs ceiling 10, about 80 percent. Under the ceiling, but with thin margin. 1 unit approximates 1 USD and the conversion is uncalibrated (operations.yaml says calibrate after the pilot).

## Loop budget implications

spec-change budget: maxCostUsd 5, maxIterations 4, maxWallMinutes 180 per run. Expected runs: 2 (run 1 examples and validator, estimated 3.5 to 4.5, under 5; run 2 only if inspector rejects, estimated 1.5). Two runs at the cap would total 10, equal to the ceiling, so stop-the-line (actual above 1.0x) leaves no slack: if run 1 uses more than 4, re-scope before starting run 2. To keep run 1 under 5, instruct the spec-author to write examples for all 8 schemas first and validate.py second, and to avoid loading the full schemas repeatedly.

## Risks

1. Three competing extension conventions: spec/README proposes `x-` prefixed keys, factory files use `x-` as a kind prefix (x-FactoryOperations), and the ledger comment says "proposed extension". Schemas forbid extra keys, so none are expressible. v0.1.0 should document, not resolve, this. Open question below.
2. additionalProperties false: the extra-key invalid examples depend on it; a valid-looking context pack with unknown frontmatter keys (for example a quality checklist) will fail `--instances`. Possible that some of the 5 context packs, 4 meetings and 3 loops fail on first run; I could not measure because jsonschema and pyyaml are missing locally. Budget one fix-up pass; fixing the instance (not the schema) is the default.
3. x- sidecar kinds (x-FactoryOperations, x-OrderLedger, x-VerificationGates, possibly onboarding-gates) have no schema, so --instances skips them and the most operationally important files go unvalidated. Disclose in release notes.
4. jsonschema and pyyaml dependency in CI: new dependencies are an "ask" in the harness. The job installs via pip; the maintainer must accept this when applying the diff.
5. Filename-to-reason matching can become brittle or too loose (a message substring match can pass for the wrong reason). Mitigation: match on error keyword plus path, and one defect per file.
6. Context pack files are markdown with frontmatter; `--instances` must parse frontmatter, which duplicates logic in ci.yml factories-yaml. Accept the duplication for now.
7. Everything under spec/ needs human approval on each write, which can stall a loop run against the 180 minute wall budget. Batch the writes into one approval round.
8. Price 13 vs ceiling 10 vs catalog ceiling 5: this order overrides the catalog by 2x. Confirm intentional.
9. Draft-2020-12 `$id` host is a placeholder (loom.dev); releasing a tag fixes that string publicly. Confirm before tagging.

## Questions for the maintainer

1. Confirm the example layout `spec/examples/<schema>/{valid,invalid}/` and the `<defect>-<subject>.json` naming.
2. JSON only for examples, or also YAML examples? Plan assumes JSON only.
3. Should `--instances` fail on an unknown non-x kind, or skip with a warning? Plan assumes fail.
4. Is it acceptable that x- sidecar kinds are skipped in v0.1.0 and no schema ships for them?
5. Which extension convention wins (x- key vs x- kind vs sidecar file)? Plan assumes: document all three as unresolved gaps.
6. OK to add pyyaml and jsonschema as CI pip installs?
7. Should CHANGELOG.md be created in this order? Who edits spec/README.md, spec-author or maintainer?
8. Is the loom.dev `$id` host final enough to tag?

## Needs a human

- Approve every write under spec/ (examples, validate.py, README) and the PR (human-review-spec).
- Apply the ci.yml diff (agents cannot edit .github) and approve the new dependency.
- Edit `policy/gates.yaml` to set `examples.ciJob: spec-examples` (human-review-policy).
- Merge, then create tag spec-v0.1.0. Decide on any cost overrun above 10.
- Answer questions 1 to 8 before design starts.

## Suggested split (if the estimate grows toward the ceiling)

Current estimate is 8.0, below 10, so one PR is feasible, but the split below is a cheap hedge:
- PR A (spec, about 5): examples for all 8 schemas, validate.py `--examples`, README section.
- PR B (about 2): `--instances`, instance fixes, CI diff file.
- PR C (about 1): release notes, changelog, tag instructions.
Each PR gets its own inspector pass and cost note. Re-scope options if the estimate exceeds 10 later: drop `--instances` into ord_000002, or ship 2+2 examples for only the core 4 schemas and the other 4 in a follow-up order.

## Ledger

State of ord_000001 is `ready` (set, estimate is under the ceiling). Note: the file already showed `state: ready` in the working tree before this run; this plan did not change that field.


---

## Revision 2 (2026-11-28)

Planner refresh. Original text above is kept. All costs are ESTIMATES (nothing measured, no actuals). No ledger edit was needed.

### What changed since the first plan

- Ledger now has ord_000004 (first value journey parent, draft, dependsOn 000001, 000002, 000005) and ord_000005 (feasibility spike, draft, dependsOn []). Drafts do not count as in progress. ord_000001 is still `ready` and still dependsOn [].
- The order file was rescoped on 2026-11-28 (schemas and spec README already exist and validate). Its gates match the C1 to C10 checks above; no check changes.
- The repo is public (unannounced) and security files were added. `.github/workflows/claude.yml` (the @claude workflow) is active and restricted to OWNER, MEMBER and COLLABORATOR, but there is no ANTHROPIC_API_KEY secret yet, so it cannot run.
- `.claude/settings.json`: committed HEAD still has `Bash(python3 -c:*)` and `Bash(node -e:*)` in allow. The working tree (uncommitted, ` M`) already removes both and adds `Bash(git push:*)` to deny. The fix is therefore drafted but NOT committed or merged. It is still an unfixed prerequisite until the maintainer commits it.
- `docs/weekly/` does not exist yet (no weekly plan written).

### Re-verified claims (against the repo today)

- `spec/examples` does not exist (ls fails). spec/ holds README.md, schemas/, validate.py. C1 holds.
- `spec/validate.py` has no mode flags at all: it takes no arguments, validates each schema and its inline `examples`, prints ok or FAIL per file, and ends with `sys.exit(bad)` (the 256 wrap bug noted in the plan is real). `--examples` is rejected as unknown only in the sense that it is silently ignored; C1 should record that the flag does nothing, not that it errors. Correction to C1 wording.
- ci.yml job names are json-schemas, factories-yaml, markdown-links (confirmed). A new spec-examples job is not present.
- harness.yaml: spec/** ask, policy/** ask, .github/** ask, .claude/settings.json ask, docs/** and factories/loom-core/{context,orders,loops,meetings}/** allow. Note settings.json additionally DENIES Edit(.github/workflows/**), stricter than the harness ask, so agents cannot propose the diff in place; the diff-file approach in C6 stands.
- Local machine still lacks jsonschema and pyyaml (import fails), so no baseline run; the venv step is required.
- Ceiling rule unchanged: order costCeiling 10 overrides catalog 5 and loop budget 5 per run; stop-the-line fires on the order ceiling. Harness budgets maxCostUsdPerRun 15 is looser than the loop cap.
- WIP: totalInProgressOrders 3, plan 2, design 2, openPrsPerWorkCenter 2. In progress today: 0. Within limits. Starting ord_000001 uses 1 of 3.
- Dependencies: ord_000001 has none, so it can start. ord_000002 (and via it 000003, 000004) wait on it. ord_000005 is independent and may run in parallel (needs founder GitHub App registration; not planner work).

### Prerequisites checklist before /run-loop (human only)

- [ ] Commit the settings.json fix (remove `Bash(python3 -c:*)` and `Bash(node -e:*)` from allow; keep `Bash(git push:*)` deny). Agents cannot edit it. Verify with `git show HEAD:.claude/settings.json | grep -c "python3 -c"` returning 0.
- [ ] Create the Python venv: `python3 -m venv .venv && .venv/bin/pip install jsonschema pyyaml`. Confirm `.venv/` is gitignored.
- [ ] Add repo secret ANTHROPIC_API_KEY (needed for the @claude workflow; not needed for local /run-loop).
- [ ] Branch ruleset on main: require PR, require CI jobs, CODEOWNERS review for spec/** and policy/**; confirm the CODEOWNERS handle is real.
- [ ] Set an Anthropic spend limit well under the weekly capacity (estimate 100 units per week, uncalibrated); suggest a hard cap of 20 USD for this order and week.
- [ ] Optionally create `docs/weekly/` weekly plan for Monday (planner may write it on request).
- [ ] Answer the 8 questions below (one approval pass).

### Recommended first PR (PR A): examples plus --examples mode

Smallest slice that proves the loop and satisfies C1 to C4, C8. Estimate 5 units, under the loop cap of 5 per run only if run 1 stays disciplined.

```
git switch -c order/ord_000001-examples
python3 -m venv .venv && .venv/bin/pip install jsonschema pyyaml
# record the before state (C1) into the PR description
ls spec/examples; echo "exit=$?"
.venv/bin/python spec/validate.py --examples; echo "exit=$?"
# spec-author run (spec-change loop): examples first, validator second
#   spec/examples/<schema>/{valid,invalid}/*.json for 8 schemas (32 files minimum)
#   spec/validate.py: add --examples, fix sys.exit(1 if bad else 0)
#   spec/README.md: examples layout, naming convention, mode docs
# after the work (C2, C3, C8)
.venv/bin/python spec/validate.py --examples
for d in spec/examples/*/; do echo $d $(ls $d/valid | wc -l) $(ls $d/invalid | wc -l); done
.venv/bin/python spec/validate.py
git add spec && git commit   # maintainer approves; no push by agents
git push -u origin order/ord_000001-examples   # maintainer only
```

PR B (`--instances`, CI diff file) and PR C (release notes, changelog, tag) follow as in the Suggested split above.

### Cost estimate update (ESTIMATE, not measured)

Unchanged: expected 8.0 vs ceiling 10 (about 80 percent). Reason to keep it: scope is the same as the first plan and the rescope only removed schema work that was already excluded. Per-PR split: A about 5, B about 2, C about 1. Margin stays thin: two runs at the 5 cap equal the ceiling. Estimate does not exceed the ceiling, so no re-scope is required; the ledger stays `ready`. If PR A actual exceeds 4.5, stop and re-scope before PR B (drop `--instances` into ord_000002, or ship only 4 core schemas first).

### The 8 open questions with recommended defaults

1. Layout `spec/examples/<schema>/{valid,invalid}/` and `<defect>-<subject>.json` naming: YES.
2. JSON only for examples: YES, JSON only in v0.1.0.
3. `--instances` on unknown non-x kind: FAIL (strict).
4. x- sidecar kinds skipped, no schema in v0.1.0: YES, disclose in release notes.
5. Extension convention: document all three as unresolved gaps; decide by RFC after v0.1.0.
6. jsonschema and pyyaml as CI pip installs: YES, pinned loosely, installed only in the spec-examples job.
7. CHANGELOG.md created in this order by release-packager: YES; spec/README edits by spec-author.
8. loom.dev `$id` host: NOT final; keep the placeholder, state it in release notes, or confirm the domain before tagging (recommend tag anyway as 0.x draft).

### New risks

1. Uncommitted settings.json: if /run-loop starts before the fix is committed, agents hold python3 -c and node -e, which can bypass the Edit and spec/** ask rules. Do not run any loop until committed.
2. Public repo plus @claude workflow: once ANTHROPIC_API_KEY is added, any OWNER, MEMBER or COLLABORATOR comment triggers paid runs with contents:write. Keep collaborators minimal and set the spend limit first. Do not add the secret until the ruleset is on.
3. Public visibility: example files and cost notes are world-readable; no secrets or personal data in examples or PR text.
4. C1 wording correction (above): the `--examples` flag is silently ignored, not rejected; an inspector expecting an error will misread the baseline.
5. Placeholder `$id` host becomes public with the tag (existing risk 9, now more visible).
6. The settings.json fix removes python3 -c; the venv runs of `python spec/validate.py` may now prompt (default ask). Expect approval prompts during inspection; batch them.
7. Parallel ord_000005 needs the founder and could contend for maintainer capacity (5 per week); keep the maintainer queue at WIP 2 or fewer PRs.

### Ledger

ord_000001 already `ready`, estimate 8.0 under ceiling 10. No ledger edit made.

## Maintainer decisions (2026-11-28)

The maintainer approved all eight recommended defaults from Revision 2. They are now the settled answers for this order.

| # | Question | Decision |
|---|---|---|
| 1 | Example layout and naming | `spec/examples/<schema>/{valid,invalid}/`, invalid files named `<defect>-<subject>.json` |
| 2 | Example format | JSON only |
| 3 | `--instances` and unknown kinds | Fail on an unknown kind that does not start with `x-` |
| 4 | `x-` sidecar kinds in v0.1.0 | Skip them and disclose it in the release notes |
| 5 | Extension convention | Document the three competing conventions as unresolved; decide by RFC later |
| 6 | CI dependencies | Add `jsonschema` and `pyyaml` as pip installs, only in the new `spec-examples` job |
| 7 | CHANGELOG and spec README | Create `CHANGELOG.md` in this order via the release-packager; the spec-author edits the spec README |
| 8 | `$id` host | Keep the `loom.dev` placeholder, say so in the release notes, tag as a 0.x draft |

Still required from the human before `/run-loop`: commit the settings.json fix, create the venv with `jsonschema` and `pyyaml`, apply the branch ruleset, and set a spend limit.

## Change: Node instead of Python (2026-11-28)

At the maintainer's request the validator moves from Python to Node, to match ADR-1 (TypeScript on Node for the runtime) and to seed `loom validate`. This supersedes decision 6 above and changes the commands in Revision 2.

- `spec/validate.py` is replaced by `spec/validate.mjs`, using Ajv (draft 2020-12 via `ajv/dist/2020`), `ajv-formats` and `yaml`, declared in a root `package.json`. It is a single ESM file with no build step.
- Modes: no flag (schemas and their embedded examples), `--examples`, and `--instances <path>`. Exit code 1 on any failure.
- A scratch prototype validated all 8 schemas, their 8 embedded examples and 19 factory files, skipped 4 `x-` sidecars, and exited 1 on a deliberately broken order. It ran on Node v26.8.2 with ajv 8.20.0, ajv-formats 3.0.1 and yaml 2.9.1.
- The CI job installs with `npm ci` after `actions/setup-node`, not pip. The venv prerequisite is no longer needed. `node_modules/` must be in `.gitignore`.
- Commands in the checklist above that say `.venv/bin/python spec/validate.py` become `node spec/validate.mjs`.
- Pin the Node version in CI to a current LTS, and record the minimum version in `package.json` `engines`.

## Close-out (estimate)

- Accepted 2026-11-28. Ledger state moves from `in-progress` to `accepted`; `actuals` stay as recorded, about 8.5 of 10 units and 4 iterations, an estimate from token use rather than a measurement.
- Delivered: valid and invalid examples for all eight schemas (32 files under `spec/examples/`), `spec/validate.mjs` (Ajv, draft 2020-12; `node spec/validate.mjs` exits 0), the `json-schemas` CI job from `docs/releases/ci-spec-examples.diff`, `docs/releases/spec-v0.1.0.md`, and `CHANGELOG.md`. The `$id` host is still the `loom.dev` placeholder, as the release notes say.
- The three branches `order/ord_000001-examples`, `-instances` and `-release-notes` are merged into `main`. No pull-request number is cited: this repository's history holds only #1 to #4, so no merge record exists for them here.
- The order file's `status` snapshot stays `quoted`, as ord_000003 and ord_000010 do; the ledger is the workflow state. If the file should track it too, that is a small convention decision, not this close-out.
- Not part of this order: `scripts/make-manual-kit.sh` carries no order of its own and its two known defects are fixed in PR #5.

