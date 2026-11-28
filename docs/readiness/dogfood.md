# Dogfood readiness: can loom-core ship order 001 today?

Reviewer: dogfood-readiness expert. Method: read the files listed in the brief, then ran what was cheap. Throwaway venv outside the repo (jsonschema, pyyaml). Remote state was read with read-only `gh` and `git ls-remote`. Anything not checked is marked unverified.

## 1. Verdict: Conditional go

The skeleton is unusually coherent. All 8 schemas are valid 2020-12, all 12 schema-backed factory files validate against them (factory, 3 loops, 4 meetings, 3 orders, harness), every path referenced by factory.yaml, loops and gates exists, and the markdown links resolve. Nobody can run order 001 today, though, for three reasons. (a) Origin is empty: `git ls-remote --heads origin` returns nothing and `gh repo view` shows no default branch. CI has never run, so "ci.yml green on main" in operations.yaml is not true. There are no `order:*` or `station:*` labels, and no branch protection. (b) Order 001's acceptance test names `spec/examples`, which does not exist. The test needs 2 valid and 2 invalid examples per schema, and nothing in the repo can check invalid examples. (c) The human-review gate cannot be satisfied: CODEOWNERS is one account, and the agent will push as that account. The factory is fine as a procedure. The first order is blocked by about a day of setup, and the gates are mostly honor-system. Go once the checklist in section 7 is done.

## 2. Scores (1-5)

| Dimension | Score | Evidence |
|---|---|---|
| Runnable end to end | 2 | No pushed main; no `spec/examples`, `CHANGELOG.md`, `docs/releases/`, `docs/weekly/`; no labels. Commands exist and are readable. |
| Internal consistency | 3 | Schema, YAML and path consistency is excellent. Drift is in field names, cost ceilings and states (section 4). |
| Automation level | 2 | CI only parses JSON/YAML and checks links. Every state change, WIP check and cost entry is by hand. This is honestly documented. |
| Cost/WIP tracking | 2 | Ledger `actuals` is null with a manual cost note. Ceilings disagree across files. No CI check of the PR cost section. Stop-the-line is prose. |
| Gates | 3 | 11 gates are well specified. Only 3 have a CI job, and `examples` has none. `schema-validity` is weaker in CI than the gate text claims. |
| Inspector independence | 2 | Fresh-context subagent is good. But same model, same session and operator, builder-written PR text as input, and `Bash` is not actually read-only. |

## 3. Walkthrough of order 001

| Step | Artifact used | Status | Note |
|---|---|---|---|
| 1 Pick order | `orders/ledger.yaml` (state `ready`), `/plan-order` | manual | The ledger says `ready` while the order file says `status: quoted`. That is intended (mapping in the header), but nothing flips either on start. `/plan-order` says "set status to `planned`", and that value exists in neither the OutcomeOrder enum nor the ledger states. |
| 1b WIP check | `operations.yaml` wipLimits, gate `wip-limit` | manual | Trivial for the first order (0 in progress). No tool counts. |
| 2 Load context | `billOfContext` of 4 packs | OK | All 4 exist, versions match the pack frontmatter (0.1.0), and packs validate as ContextPack. Quality scores are all 0.0 (never scored). Owners are `@TODO-founder`. `/context-score` is not required by the order. |
| 3 Run loop | `/run-loop`, `loops/spec-change.yaml`, spec-author, inspector | manual, one contradiction | The command says to open the order's `loop` file, but the order has no `loop` field (it is in the ledger). The loop budget is `maxCostUsd: 5` and 4 iterations, but the order ceiling is 10. There is no cost meter, so "estimated cost so far" is a guess. |
| 3b Content gap | order outcome | contradiction | The outcome says schemas, README and changelog exist, tagged spec-v0.1.0. The schemas and README already exist, so the real work is examples, a CHANGELOG and a tag. The order is mis-scoped. |
| 4 Gates | `gates.yaml`, `ci.yml` | partial | Verified by me, not by CI: schema validity, factory YAML, link check. Not automated: `examples`, factories-against-schemas, `docs-lint`, `acceptance-test`, `cost-note`. |
| 5 Inspect | `/inspect-order`, inspector | manual | Works in principle. Writes nothing, so the verdict must be pasted into the PR by hand. |
| 6 Package | `/package-release`, release-packager | partly blocked | Needs a root `CHANGELOG.md` and `docs/releases/`. The harness policy allows writes only under `docs/**` and `factories/loom-core/...`, so a root CHANGELOG falls to `defaultEffect: deny`. Tagging is "ask" and left to a human, which is correct. |
| 7 PR | `.github/pull_request_template.md` | blocked | There is no remote main to open a PR against. When one exists, the template matches the DoD (acceptance, cost, provenance). |
| 8 Review | CODEOWNERS (`/spec/`), `human-review-spec` | broken | A sole owner who is also the pusher cannot approve their own PR under GitHub rules. Branch protection does not exist yet. |
| 9 Cost note | PR template, ledger `actuals` | manual | The only record is a hand-typed table. `costUnits: null`. Unit conversion (1 unit ~ 1 USD) is uncalibrated. |

## 4. Blockers (fix before order 001)

1. **Origin has nothing.** The local repo has an `origin` remote with no pushed branches, so CI is unproven. Fix: with human approval, push `main`, confirm all 3 CI jobs pass, and only then set `installation.status`. I did not and cannot verify this. Until a CI run is green, installation evidence is false.
2. **Labels, secret and branch protection are absent.** `gh label list` shows only GitHub defaults. Fix: create the labels in `.github/labels.yml`, add the `ANTHROPIC_API_KEY` secret (this reviewer could not verify it either way), and enable protection on main with a required CODEOWNERS review. Note that `claude.yml` grants `contents: write` and fires on issues opened by OWNER/MEMBER/COLLABORATOR.
3. **`spec/examples/` does not exist, and no tool checks invalid examples.** `spec/validate.py` only validates the single in-schema `examples[0]` per schema, and never checks any that must fail. Files: `spec/validate.py`, `spec/examples/`, `gates.yaml` (`examples`, `ciJob: null`). Fix: add `spec/examples/<kind>/{valid,invalid}-*.yaml` (2+2 per schema), extend `validate.py` to assert valid passes and invalid fails (naming the failing keyword), and add a CI job that installs `jsonschema` and runs it.
4. **Self-approval deadlock for `human-review-spec`.** `.github/CODEOWNERS` lists only `@balureddy003`. Fix: either a second reviewer, or an explicit documented rule that the maintainer merges with admin bypass and that the "approval" is a PR comment (and write that in `GOVERNANCE.md`). Do not leave the gate as written, because it cannot pass.
5. **Order 001 scope and ceilings disagree.** Files: `orders/001-...yaml`, `factory.yaml` (catalog `listPrice` 8 vs order price 13), `operations.yaml` (catalog ceiling 5 vs order ceiling 10), `loops/spec-change.yaml` (maxCostUsd 5). Fix: rewrite the outcome to what is actually missing (examples, CHANGELOG, tag); pick one ceiling and make the loop budget match it, or say the order overrides the loop.
6. **Settings permissions will not do what the file implies.** `.claude/settings.json` puts bare `Edit` and `Write` in `ask`. In Claude Code, deny is evaluated before ask and ask before allow (my reading of the docs; unverified here), so the `Edit(factories/**)` and `Edit(docs/**)` allow rules are dead. Every edit will prompt. More important, `Bash(python3 -c:*)` and `Bash(node -e:*)` are allowed, and either can write any file, including the paths denied via `Edit(.github/workflows/**)` and `Edit(.claude/settings.json)`. Fix: drop `python3 -c` and `node -e` from allow, add `Bash(python3 spec/validate.py:*)` and the venv path instead, and delete the dead allow lines or move `Edit` out of `ask`. This file needs human approval per CLAUDE.md.
7. **No `.gitignore`.** `spec/README.md` tells people to create `.venv/` in the repo, and that would be committed. Fix: add `.gitignore` with `.venv/`, `.claude/settings.local.json`, `.env*`.

## 5. Should-fix (before the third order)

- **Snake_case drift in commands and agents.** `plan-order.md` uses `depends_on` (ledger: `dependsOn`), `run-loop.md` uses `max_iterations` (loop: `maxIterations`), `context-score.md` and `context-librarian.md` use `quality_checklist` and `review_every_days` (the real fields are `freshness.maxAgeDays`, and the checklist is a body section). `gates.yaml` says `acceptance_test`. reconciliation.md claims this was fixed; it was not for these files.
- **Garbled text.** `context-score.md` has a broken sentence: "Packs  (0.7, a convention...". The threshold is unreadable.
- **Planner cannot write `plan.md`** (referenced in `/plan-order`; its only write scope is `orders/` and `docs/weekly/`, and `docs/weekly/` does not exist). Define where plans live.
- **Inspector is not read-only.** Its tool list includes unrestricted `Bash`. Either drop Bash and have the parent run the checks, or accept it is advisory. Also have the inspector read the diff and order itself, never the builder's PR summary.
- **CI gaps.** `json-schemas` does `json.loads` only (no `check_schema`), so a schema that parses but is invalid passes. The `factories-yaml` job parses YAML but validates nothing against schemas, and pyyaml is unpinned. `markdown-links` is `continue-on-error`. Add a PR cost-section check (a simple regex on the PR body) so `cost-note` is machine-checked at least for presence.
- **Cost tracking is a typed number.** Add a single append-only `factories/loom-core/orders/costs.ndjson` using the `CostEvent` shape, filled from `/cost` output at session end. That keeps actuals comparable and gives the retro real data.
- **Ledger and labels can diverge.** Two sources of state (YAML and `order:*` labels) with no reconciler. Choose one as truth for the pilot (suggest the ledger).
- **`validate.py` bug.** The `bad` counter is cumulative, so after one failure every later schema prints "FAIL". `sys.exit(bad)` also wraps at 256 errors.
- **Experience gates not adopted.** `docs/experience/lifecycle.md` proposes extra definition-of-done items (visual artifact, trace IDs). The DoD pack still has the original 8, so the experience standard is not enforced.
- **Owners are `@TODO-founder`** in operations.yaml and all 5 packs.

## 6. What is surprisingly good

- Strict schema discipline: every factory file validates and extension data is honestly quarantined in `x-` sidecars with a reconciliation table.
- Honesty about manual work: CLAUDE.md, factories/README and the gates file all say what is not automated, so nothing pretends to be a runtime.
- Self-consistent wiring: stations, loops, gates, work centers, context packs and harness gate ids all cross-reference cleanly; I found zero dangling ids.
- Stop-the-line triggers and a commissioning checklist are concrete and testable; "each blocking gate fails on a deliberately broken input" is the right operational check.
- Least-privilege subagents (planner scoped to orders, packager told never to tag) and `human approval` rules aligned across harness, CODEOWNERS and CLAUDE.md.
- A PR template that is a direct mirror of the definition of done.

## 7. Minimum change set to make order 001 runnable

1. Human: push `main` to origin; confirm CI runs. Fix anything that fails (I expect green but have not seen it).
2. Human: create labels from `labels.yml`, add the `ANTHROPIC_API_KEY` secret, enable branch protection with CODEOWNERS review, and decide the self-approval rule (blocker 4).
3. Add `.gitignore` (blocker 7).
4. Edit `.claude/settings.json` (human approval): remove `python3 -c` and `node -e` from allow, add the validate command (blocker 6).
5. Rewrite order 001 outcome and acceptance test to the real remaining work; align ceilings across order, catalog, operations and loop (blocker 5). Optionally set the ledger state to `in-progress` when starting.
6. Fix the snake_case and garbled text in the 3 command files and 2 agent files (section 5, first two bullets).
7. Create `spec/examples/` with 2 valid and 2 invalid per schema and extend `spec/validate.py` plus a CI job (blocker 3). This is the order's own deliverable, so do it inside order 001 and run it under `/run-loop` as the first real use.
8. Create `CHANGELOG.md` and `docs/releases/` (or allow root CHANGELOG in the harness policy, which needs human approval).
9. Dry-run `/plan-order 001`, then `/run-loop`, `/inspect-order`, `/package-release`, and record the cost and the experience in `operations.yaml` as the first operational-check evidence. Tag `spec-v0.1.0` by hand after merge.
