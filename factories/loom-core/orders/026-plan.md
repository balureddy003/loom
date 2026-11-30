# Order 026 plan: golden-set eval runner

Status: quoted. Item 9 of the architecture-map roadmap. Depends on ord_000020 (audit chain) and ord_000025 (gate hardening).

## What exists

- `runtime/bin/lib/harness.mjs` compiles a HarnessPolicy and returns a recorded Cedar decision (`allow`, `deny`, `ask`) with `rule` and `reason`.
- `runtime/bin/lib/gate-hardening.mjs` has fixture-backed checks and a clean-checkout proof. Item 9 reuses the fixture verdicts, not the whole proof.
- `runtime/bin/lib/engine/machine.mjs` is a pure XState loop. The caller injects `runPhase`, so stop, accept, exhaust and failure paths are deterministic.
- `runtime/bin/lib/cost-events.mjs` validates CostEvents before appending them; the shape rule is local and pure.
- `runtime/bin/loom.mjs` is the thin CLI front door. Add one `loom eval run` group; do not add a second binary.
- There is no baseline, eval case format, NDJSON result format or regression command.

## Design

- **Cases are one YAML file** (`runtime/test/eval/cases.yaml`) with a top-level `cases:` list. Each case has an `id`, a `kind` and only the inputs for that kind.
- **Baseline is one NDJSON file** (`runtime/test/eval/baseline.ndjson`), sorted by case id. It stores the normalized result, not prose: Cedar `{decision, rule}`, gate `{ok}`, loop `{final, iterations, steps}`, cost `{ok, problems}`.
- **Runner** loads cases and baseline, runs each case `--repeat` times (default 2), requires repeats to agree, compares every repeat with the baseline, and exits 1 with `case <id>` on any difference. `--update-baseline` is the only write path.
- **Results** are NDJSON lines on stdout: one per repeat and a final summary. Keys named like secrets are redacted; inputs are never echoed. Baseline contains no inputs.
- **Cedar** cases use the real `compileHarness`/`check` code with a temporary repo root. `--policy <file>` overrides the case policy, which is how the acceptance test flips one decision without editing the real harness.
- **Gate** cases call a narrow `evaluateGateFixture` export over the existing seeded fixtures. They assert only the gate verdict (`ok`), not evidence text.
- **Loop** cases call `runLoop` with a scripted phase function. The script can return a stop, an accept verdict, no verdict, or throw. They assert the final state, iteration and step count.
- **Cost** cases call an exported `validateCostEvent` shape function. They assert `ok` and the exact problem list, so a schema change is visible.
- **No LLM judge** in this order. The flag is not added because there is no fuzzy criterion or calibration yet; adding a model call would make the runner non-deterministic and would be a dependency decision. When needed, it should be `--judge` advisory, run after deterministic cases, and never replace them.
- **No promptfoo.** No dependency is added. Its licence and telemetry were not evaluated because it is not used.

## Proposed policy change (not applied)

`factories/loom-core/policy/gates.yaml` is under human approval. The draft entry below is a proposal only; do not apply it before approval.

```yaml
  - id: eval
    appliesTo: ["runtime/bin/lib/**", "factories/loom-core/policy/harness.yaml"]
    check: "node runtime/bin/loom.mjs eval run --root ."
    ciJob: runtime
    blocking: true
    performedBy: runtime
```

Why it is not applied: policy changes need human approval, and the gate should be added only after the baseline is reviewed. The command itself is exercised by the runtime test suite in this order.

## Case table

| Case | Kind | Recorded decision |
|---|---|---|
| cedar-allow-docs-write | cedar | allow |
| cedar-allow-git-status | cedar | allow |
| cedar-deny-secret-read | cedar | deny |
| cedar-ask-spec-write | cedar | ask |
| cedar-deny-force-push | cedar | deny |
| cedar-ask-npm | cedar | ask |
| cedar-deny-network | cedar | deny |
| gate-cost-note-bad | gate | fail |
| gate-docs-lint-bad | gate | fail |
| gate-link-check-bad | gate | fail |
| gate-wip-limit-bad | gate | fail |
| gate-wip-limit-good | gate | pass |
| gate-frontmatter-bad | gate | fail |
| gate-human-review-spec-bad | gate | fail |
| gate-acceptance-test-bad | gate | fail |
| loop-stop | loop | stopped |
| loop-accepted | loop | accepted |
| loop-exhausted | loop | exhausted |
| loop-failed | loop | failed |
| cost-reserved-valid | cost-event | ok |
| cost-negative-invalid | cost-event | rejected |

## Acceptance test

| Id | Check | Evidence |
|---|---|---|
| C1 | Runner loads cases and baseline; every repeat matches; unchanged harness passes twice | `loom eval run` twice, tests |
| C2 | Deterministic cases cover the four kinds and assert recorded decisions | cases.yaml, eval tests |
| C3 | Flipping one harness decision fails and names the case | test with `--policy` copy |
| C4 | Results are NDJSON, redacted, reproducible; baseline update explicit | runner test, no-secret assertion |
| C5 | No judge, no dependency, no policy edit; proposed gate drafted | plan, `git diff` |
| C6 | Full checks pass | runtime/root suites, typecheck, lint, schemas, links |

## Estimate

Plan 2.0, cases and runner 4.0, baseline and tests 2.5, docs and inspection 1.5 = **10.0 units** against the 12 ceiling. Effort estimate from the roadmap: 2 weeks. Risk: low.

## Route

plan -> act -> critique -> gates -> inspect -> package. One branch `order/ord_000026-eval-runner`, one PR. No policy PR until the draft is approved.

## Files

- `runtime/bin/lib/eval-runner.mjs`, `.d.mts`, `eval-cli.mjs`
- `runtime/bin/lib/gate-hardening.mjs` (export `evaluateGateFixture`)
- `runtime/bin/lib/cost-events.mjs` (export `validateCostEvent`)
- `runtime/bin/loom.mjs` (command and usage)
- `runtime/test/eval-runner.test.ts`
- `runtime/test/eval/cases.yaml`, `runtime/test/eval/baseline.ndjson`
- `runtime/README.md`, order and ledger

## Risks

- A baseline generated from the current code can bless a bug. The cases are small and the acceptance test flips a known decision; a human reviews the baseline in the PR.
- The runner must not become a second gate runner. It asserts decisions; the gate proof still proves gates reject defects.
- A committed baseline can be edited by an agent. This order does not claim the baseline is protected; policy protection is a separate decision.

## Inspection record

Date: 2026-11-30. Inspector: self-inspection against the acceptance gates; no separate human inspector for this order. Merged in PR #54; accepted 2026-11-30. The proposed eval gate remains unapplied pending policy approval.

- **C1 pass.** `loom eval run` ran twice against the committed baseline, each time 21 cases x 2 repeats, exit 0. `runtime/test/eval-runner.test.ts` proves the same and checks one NDJSON row per repeat plus a summary.
- **C2 pass.** Cases cover seven Cedar decisions (allow docs and git status; deny secret read, force push and network; ask spec write and npm), eight gate verdicts on seeded fixtures, four loop finals (stopped, accepted, exhausted, failed) and two CostEvent shapes. Results contain `decision`/`rule`, `ok`, `final`/`iterations`/`steps` or `ok`/`problems`; no prose is asserted.
- **C3 pass.** A copied `harness.yaml` with the `docs/**` write rule flipped from allow to deny made `loom eval run --policy /tmp/harness-flipped.yaml` exit 1 and print `case cedar-allow-docs-write: expected {"decision":"allow","rule":3} got {"decision":"deny","rule":3}`. The test covers this.
- **C4 pass.** Stdout is one JSON object per line; `redact()` replaces credential-shaped keys and the baseline stores only normalized results. `--update-baseline` is the only write path and is explicit. Limitation: the baseline is committed, not protected, so a human must review its diff.
- **C5 pass.** No LLM judge, no promptfoo and no new dependency. The proposed `eval` gate is drafted in this plan and **not applied**; `factories/loom-core/policy/gates.yaml` is unchanged.
- **C6 pass.** Runtime 31 files / 388 tests, typecheck and lint pass; root suite 3/3; factory instances 39 checked / 4 skipped / 0 failures; relative links 0 broken. `loom gates prove` still passes all 11 gates after the fixture-evaluator export.

Limits: the eval is deterministic only; there is no fuzzy criterion or calibrated judge. A committed baseline can bless a bug or be edited by an agent; it is reviewed in the PR. The gate is not wired until policy approval.
