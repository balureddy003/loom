# ord_000001, PR C hand-off and order summary

Order: [001-publish-spec-v0.1.yaml](001-publish-spec-v0.1.yaml). Plan: [001-plan.md](001-plan.md). Earlier hand-offs: [PR A](001-pr-a-handoff.md), [PR B](001-pr-b-handoff.md). Loop: `spec-change`. Branch: `order/ord_000001-release-notes`, stacked on PR B. Status: **all three PRs accepted by an independent inspector. The order now waits for the maintainer: review, merge, and the tag. Nothing is pushed or tagged.**

## What PR C contains

- `docs/releases/spec-v0.1.0.md`: release notes for the spec draft v0.1.0. Status, the eight schemas, how to validate, seven known gaps, provenance, and the maintainer's next steps.
- `CHANGELOG.md`: Keep a Changelog format, with an `[Unreleased]` section and a draft `[spec-0.1.0]` entry. The date is left as "set at tagging".

Proposed version: spec **0.1.0**. It is the first published version and it is a 0.x draft. 1.0.0 is not appropriate while the extension convention, the verification-gate schema and the event envelope are open.

## Inspection

Independent inspector: ACCEPT, no required fixes. It verified the numbers in a clean export of the committed `HEAD`: `node spec/validate.mjs` exits 0, `--examples` reports 8 schemas, 16 valid and 16 invalid, `--instances factories/loom-core` reports 21 checked, 4 skipped and 0 failures, and `spec/examples` holds 32 files. It checked every known gap against the repo, found no overclaim, and confirmed the placeholder `$id` host is called out.

## Acceptance gates for the whole order

| Gate | Status |
|---|---|
| Before the work: `ls spec/examples` failed and `spec/validate.mjs` did not exist | Met |
| `--examples` exits 0 with at least 2 valid and 2 invalid per schema | Met (PR A) |
| Every invalid example fails for exactly the reason in its filename | Met (PR A) |
| `--instances factories/loom-core` exits 0, `x-` kinds skipped and listed | Met (PR B) |
| `spec-examples` CI job proposed as a diff; `spec/validate.py` removed | Met (PR B), **the maintainer applies the diff** |
| `docs/releases/spec-v0.1.0.md` lists the schemas, how to validate and the gaps | Met (PR C) |
| `human-review-spec`: maintainer approval on the PR, and the tag after merge | **Open: needs the maintainer** |

## Branches and merge order

| PR | Branch | Commit |
|---|---|---|
| A | `order/ord_000001-examples` | `f9152db` |
| B | `order/ord_000001-instances` | `1f9890e` |
| C | `order/ord_000001-release-notes` | not yet committed |

The branches are stacked. The simplest path for one maintainer is a single pull request from the last branch, which contains all three. Or open three pull requests in order A, B, C, each based on the one before.

## Cost note (ESTIMATES, none measured)

| Part | Estimate (budget units) |
|---|---|
| Plan and revision | about 1 |
| PR A (2 iterations) | about 5.5 total, including the plan |
| PR B | about 2 |
| PR C | about 1 |
| **Order total** | **about 8.5 of 10** |

The ceiling was not breached. The plan's early-warning mark of 4.5 for PR A was crossed and surfaced before PR B. Loop iterations across the order: 4.

## Provenance

- Order ord_000001, factory loom-core, loop spec-change.
- Context packs: product-context, engineering-conventions, definition-of-done, glossary (all 0.1.0).
- Agents: planner, spec-author (PR A and B), release-packager (PR C), inspector (six passes). The session model was Claude Sonnet 5.5. The subagents' own models were not recorded.
- Maintainer decisions applied: the eight approved defaults and the switch from Python to Node.

## Human steps

1. Review the diff and approve the writes under `spec/` (the `human-review-spec` gate).
2. Push the branches yourself (`git push` is denied for agents) and open the pull request or requests.
3. Apply the CI job:
   ```bash
   git apply docs/releases/ci-spec-examples.diff
   ```
4. After applying it, change `ciJob: null` to `ciJob: spec-examples` for the `examples` gate in `factories/loom-core/policy/gates.yaml`. This is a policy file and needs your approval. Optionally add `spec-examples` to the required checks in `.github/rulesets/main.json`.
5. Decide whether the placeholder `loom.dev` `$id` host is acceptable for a public tag.
6. After merge, create the tag `spec-v0.1.0`, and then move this order to accepted in the ledger.

## Known limitations carried forward

See the nits in the [PR B hand-off](001-pr-b-handoff.md). The one that matters most: a Markdown file with a leading byte-order mark or no closing `---` is silently ignored by `--instances`. Fix it in order 002, which reuses this validator. PR C nits: gap 6 in the release notes is slightly loose about what loop contracts already have, and gap 4 bundles the event envelope with CostEvent fields.

## Not part of this order

Changes by someone else appeared in the working tree during this work: `package.json` test scripts, `scripts/test/`, `scripts/test-suite.sh`, `.test-baseline.tmp`, and a rewritten `spec/examples/factory-template/valid/minimal.json` that makes `--examples` fail in the dirty working tree. None of it is in these PRs. The committed branches validate cleanly.
