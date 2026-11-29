# North-star evals

These are the evals we run **after a capability ships**, not unit tests.
They encode the north-star journey and the panel review as observable behaviour: contract, runtime, assurance, and experience.
The suite is intentionally baseline-aware: the recorded baseline against merged `c7bda60` is six automated checks green and fourteen red because the north star is not built yet; current `main` is **7/20 (27%)** after gate execution landed (`RT-09`). A red result is not a broken build.

The rule is simple: **a PR may not regress a green check; a release may not claim a red check is green.**

The cases encode the north-star journey and the six-lens panel review; those review boards are design artefacts, not runner inputs.

## What is in the pack

| Group | Count | What it covers |
|---|---:|---|
| Baseline (`BC-*`) | 6 | The primitives that must keep working: stub run, ceiling stop, harness deny, strict validator, bill of context visible, draft refused. |
| Contract (`CT-*`) | 8 | Buyer, parties, purchase order, evidence, extensions, SLA/warranty visibility, past-due SLA. |
| Runtime (`RT-*`) | 6 automated + 6 manual | Context wiring, provenance, audit chain, gates, status sync, receipt; critique handoff, asks, pre-spend ceiling, cost precision, exit codes, human minutes. |
| Experience (`EX-*`) | 12 | Discovery, first value, buyer sign-off, startup security, mid-market PO, large vendor risk, co-design, adoption, ownership/export, handover, settlement, evolve. |

The pack has **38 cases: 20 automated and 18 manual**. Automated cases are scored; manual cases are checklists until an evidence file exists.

## Run it

From the repository root, with a Loom CLI on `PATH` (`cd runtime && npm link`):

```sh
node evals/run.mjs --loom loom --json evals/results/latest.json
```

If the CLI is not linked:

```sh
node evals/run.mjs --loom "node runtime/bin/loom.mjs" --json evals/results/latest.json
```

Other modes:

```sh
node evals/run.mjs --list                 # every case and its type
node evals/run.mjs --manual               # full rubric for the 18 manual checks
node evals/run.mjs --filter CT-           # only contract cases
node evals/run.mjs --strict               # exit 1 if any target is unmet
node evals/run.mjs --strict-manual        # exit 1 if any manual case has no evidence
```

The default exit code is **0 unless an automated case falls below its recorded baseline**. That is the PR gate today.
`--strict` is the release gate once the target cases are expected to be green.

## Scoring

- `pass` = 2, `partial` = 1, `fail` = 0; `error` is treated as 0 and reported separately.
- Weighted score = earned points / maximum points across automated cases.
- **Baseline regression**: current status is worse than `baseline` in the case file. The runner exits 1.
- **Target gap**: current status is below `target`. The runner reports it; `--strict` exits 1.
- **Panel coverage**: the runner checks that all twelve panel touchpoints have at least one case. `--strict` exits 1 if one is missing. It is 12/12 today.
- Manual cases are not scored. A manual case can move to `pass` only with an evidence link.
- `--strict-manual` exits 1 if any manual case has no file under `evals/evidence/<case-id>/` or `<case-id>.md`.

## Cadence

| When | Run | Gate |
|---|---|---|
| Every PR touching `runtime/`, `spec/`, templates, or the CLI | automated | no regression |
| Every release | automated + manual | `--strict --strict-manual`: no regression, every automated target green, every manual case evidenced |
| Nightly or weekly | live-model value runs (RT-03/04/05/06) | update evidence, not the target |
| After a new capability ships | add or extend a case | baseline the new behaviour, keep the target honest |
| Quarterly | review against the research panel | retire or add touchpoints |

## Baseline and targets

Recorded baseline (2026-11-29, merged runtime `c7bda60`): **6/20 automated pass, 21% weighted, 0 regressions, 14 target gaps, 12/12 panel touchpoints covered**. See `evals/baseline-2026-11-29.md`.

On current `main`: **7/20 automated pass, 27% weighted, 0 regressions, 13 target gaps, 12/12 panel coverage**. The seven green checks are the six primitives plus gate execution (`RT-09`). The thirteen red checks are the north-star requirements: buyer/parties/PO/evidence/extensions in the contract, SLA/warranty visibility, past-due SLA, context wiring, provenance, audit chain, status sync, receipt.

The per-case `baseline` fields stay at `c7bda60`; re-baseline only after an intentional behaviour change, not to match a bug.

Changing a baseline is allowed only when behaviour changed intentionally. Changing a target to match a bug is not.

## Add a case

1. Add the case to `evals/north-star.eval.json` and keep `evals/schema.json` valid.
2. For an automated case, add a probe function to `evals/run.mjs` and point `probe` at it.
3. Run the probe against the current code. Set `baseline` to what it actually does today, and `target` to what the north star requires.
4. For a manual case, write the rubric and the evidence you will accept. Put evidence under `evals/evidence/<case-id>/` when you have it.
5. Re-run the suite and update the baseline document only if the change is intentional.

## CI

No workflow is added here: `.github/` changes need a human. The command a workflow should run is:

```sh
node evals/run.mjs --loom "node runtime/bin/loom.mjs" --json evals/results/ci.json
```

It uses only Node built-ins and the Loom CLI; no network, no new dependencies, no Claude call.

## Limits

- Automated probes use the stub or command executor. They do **not** call a live model.
- RT-03, RT-04, RT-05, RT-06 and all EX cases need a real run and human evidence.
- The `RT-06` baseline is the clean shipped adapter. The local `loom-founder` worktree has an uncommitted two-decimal patch; that is a candidate fix, not evidence that the shipped code is fixed.
- Manual evidence in `evals/evidence/` is 0/18 today. The underlying observations are n=1 (topwords) or n=0 for the enterprise tiers; tier rows are requirements read from source, not runs.
- The panel review that shaped these cases is six research lenses, not interviews. Treat the wording as a hypothesis to test, not a finding.

## Files

| File | Purpose |
|---|---|
| `north-star.eval.json` | The 38 cases: ID, tier, priority, baseline, target, rubric, evidence. |
| `schema.json` | JSON Schema for the pack. |
| `run.mjs` | Zero-dependency runner. |
| `probes/capture.mjs` | Captures the phase request for the context-pack eval. |
| `results/baseline.json` | Machine-readable baseline from 2026-11-29. |
| `evidence/` | Manual evidence, one folder or `<case-id>.md` per case. |
| `baseline-2026-11-29.md` | Human-readable baseline and interpretation. |

## Coverage of the twelve panel touchpoints

| Touchpoint | Cases | Type |
|---|---|---|
| Discovery | EX-09 | manual |
| Trust | EX-03, EX-05 | manual |
| Co-design | EX-06 | manual |
| Contract | CT-01, CT-02, CT-03, CT-04, CT-05, BC-04 | automated |
| Fund | CT-03, EX-04 | mixed |
| Build | BC-01, RT-03 | mixed |
| Verify | CT-04, RT-09 | automated |
| Handover | EX-10 | manual |
| Realization | EX-07 | manual |
| Settle | EX-11 | manual |
| Evolve / warrant | CT-06, CT-07, CT-08, EX-12 | mixed |
| Exit | EX-08 | manual |

Automated probes cover the contract and assurance floor; discovery, handover, realization, settlement and exit remain manual because they need a real buyer and a real week.
