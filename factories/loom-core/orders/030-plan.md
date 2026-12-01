# Plan for ord_000030: Context Pack hygiene (item 11, step 2)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `030-context-pack-hygiene.yaml`. Catalog item: `implement-runtime-feature`. Placeholder budget units; nothing is billed.

## Scope decision

This order implements RFC-7 and D-017. The maintainer approved all seven RFC-7 questions on 2026-11-30, including the spec fields, the index, the stale rule, structural-only contradictions, advisory ablation, the separate PR-only policy/CI change and no new dependencies.

It changes `spec/`, `factories/loom-core/policy/`, `.github/` and `.claude/settings.json` only where the approval covers it. `.claude/settings.json` and CODEOWNERS are deliberately unchanged; the context write rule is in `harness.yaml`.

## Status checks

- WIP: ord_000029 is accepted; no other order is in progress. This is one order.
- Dependencies: ord_000029 (RFC), ord_000026 (eval runner) and ord_000025 (gate hardening) are accepted.
- Ceiling: 10 units for implementation; RFC work is in ord_000029. Expected implementation 7.2 plus 0.5 contingency.

## Design

- **Spec:** add optional `reviewBy`, `expiresAt` and `provenance` to ContextPack; add `ContextIndex`. New examples follow the existing validator rules (two valid, two invalid per schema). Existing packs keep validating.
- **Library:** `context-pack.mjs` reads frontmatter, index and paths; `context.mjs` owns check, lint and ablation. No new dependency.
- **Check:** index order/duplicates, pack id/version/owner/sources, dates and derived fallback, structural source-sensitivity conflicts, and every order bill of context. `--json` is a stable object.
- **Lint:** `git diff --name-only --diff-filter=ACMR <base> -- <context>` plus an optional saved diff. It requires owner, reviewBy, provenance and sources on changed packs; one H1; unique headings; <=400 body lines; no secret patterns. Advisory at >250 lines.
- **Ablation:** extends the item 9 eval runner with a `context` case that requires exact pack lines, and `--pack-root`/`--only-kinds` options. `loom context ablate` copies the context root to a temp dir, removes one body line at a time, runs only context cases, and reports effect/inert/UNMEASURED. It never writes to the real packs.
- **Preflight:** `order new` reads `context/index.yaml`, warns when absent, and rejects a bill pack that is missing or version-mismatched. It does not block on stale packs (check/CI does).
- **Migration:** add reviewBy/expiresAt/provenance to the five packs and create the index. Dates are planned review dates, not claims of truth.
- **Policy/CI:** change the context write allow to ask; add the context-packs gate to gates.yaml and a CI job. No new Action; the job uses the existing checkout/setup-node/ci steps.
- **No semantic detector:** structural contradictions only; prose conflicts remain human review.

## Acceptance checks

| Id | Check | Evidence |
|---|---|---|
| C1 | Schema fields and examples | spec validator examples and instances |
| C2 | Index schema and real index | spec validator, `loom context check` |
| C3 | Stale/derived/unknown checks | fixture tests and CLI test |
| C4 | Structural conflicts and bills | fixture tests |
| C5 | Diff lint | temp git repo test |
| C6 | Ablation effect/inert/UNMEASURED | eval + context tests |
| C7 | Migration and preflight | five packs, index, workspace test |
| C8 | Policy/CI | diff and JSON/YAML validation |
| C9 | Full suites | runtime/typecheck/lint/root/schema/links/diff |
| C10 | Docs and limits | RFC/D-017/README/context doc |

## Cost estimate (ESTIMATE) vs ceiling 10

| Stage | Estimate |
|---|---|
| Plan/order | 0.3 |
| Spec + examples | 1.0 |
| Context library + CLI | 2.5 |
| Eval context cases and ablation | 1.5 |
| Migration/index/preflight | 0.8 |
| Tests and fixes | 1.2 |
| Docs, policy and CI | 0.7 |
| Contingency | 0.5 |
| Total expected | 8.5 |

Stop rule: if actual reaches 9.5 before a clean package, stop and report the gap rather than weaken a gate.

## Risks

- The index can drift; check compares files, versions and bills.
- A date is self-declared; check catches neglect, not dishonesty.
- Ablation is a deterministic required-line proxy, not proof an agent used the line.
- The first CI run may need the base ref fetched; use `fetch-depth: 0` in the context job.
- Changing the context write rule to ask may interrupt context-librarian flows; that is the approved PR-only behavior.

## Inspection record

Inspected 2026-11-30 against the order acceptance test. All C1–C10 pass locally; CI has not run yet (nothing is pushed until the PR).

| Id | Verdict | Evidence |
|---|---|---|
| C1 spec fields | pass | `spec/schemas/context-pack.schema.json` has optional `reviewBy`, `expiresAt`, `provenance`; examples `valid/hygiene.json`, `invalid/bad-value-reviewBy.json`; schema examples 3 valid / 3 invalid. |
| C2 index | pass | `spec/schemas/context-index.schema.json`; `valid/{minimal,typical}.json`, `invalid/{missing-packs,wrong-type-packs}.json`; `factories/loom-core/context/index.yaml` with five sorted entries. |
| C3 stale/derived/unknown | pass | `runtime/test/context.test.ts` covers stale `reviewBy`, derived freshness, no usable freshness, expiry order, missing index warning and `--require-index`. CLI reports due source. |
| C4 structural conflicts | pass | Tests cover duplicate ids, index/version mismatch, missing file, bill missing/version mismatch and incompatible source sensitivity; `context check` passes the real factory. |
| C5 diff lint | pass | Temp-git test proves only the changed pack is linted and the file hash is unchanged; `owner`, `reviewBy`, `provenance`, one H1, duplicate headings, 400-line cap and secret patterns covered. Real branch lint: 5 changed, 0 problems. |
| C6 ablation | pass | Real `product-context` ablation marks the primitives line `effect` and the H1 `inert`; a case file without context cases returns `UNMEASURED`; the real pack hash is unchanged. Context cases: 3. |
| C7 migration/preflight | pass | Five packs have dates/provenance; `order new` warns without an index and refuses a missing or wrong-version bill; workspace tests cover both. |
| C8 policy/CI | pass | `factories/*/context/**` is `ask`; `context-packs` added to `gates.yaml` and `harness.yaml`; CI job runs check and diff lint; `.claude/settings.json` and CODEOWNERS unchanged. |
| C9 checks | pass | Runtime 33 files / 414 tests; typecheck; lint; root suite 3/3; schema examples 12 schemas / 29 valid / 27 invalid; instances 44 checked / 5 skipped / 0 failures; links 0 broken; `git diff --check` clean. |
| C10 docs/cost | pass | `docs/context-packs.md`, `runtime/README.md`, RFC-7 §11 and D-017 updated; no new dependency; estimated 8.6 units vs ceiling 10. |

### Not verified or deliberately out of scope

- GitHub Actions has not run for this branch. The CI job is locally equivalent (`context check --require-index` and `context lint --base main`), but the workflow itself is unverified until the PR run.
- `loom gates prove` for the new `context-packs` command gate was not run against this uncommitted branch. The clean checkout at `HEAD` does not contain the new index yet; the gate hardening test verifies the verifier/fixture wiring, and the command checks the working tree.
- No semantic contradiction detector. Two prose sentences that disagree remain a human review finding. The check reports structural issues only.
- Ablation is a required-line proxy, not proof that an agent read or used a line. It is advisory and does not claim token savings.
- The dates on the five packs are planned review dates, not claims that their content is true or complete.

### Residual risks

- A pack can be edited without updating the index; `context check` fails the version/id mismatch but a human still reviews the diff.
- The index can drift if someone bypasses CI; the check is only as good as the gate being blocking.
- `context lint` relies on `git diff` against the base; a locally untracked pack is not linted. PR files are tracked.
- The `context-packs` command gate needs a committed index in the clean checkout; it is provable only after this branch is committed.
