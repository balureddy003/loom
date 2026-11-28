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
