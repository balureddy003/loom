# ord_000001, PR A hand-off

Order: [001-publish-spec-v0.1.yaml](001-publish-spec-v0.1.yaml). Plan: [001-plan.md](001-plan.md). Loop: `spec-change`. Branch: `order/ord_000001-examples`. Status: **inspector ACCEPT after 2 iterations. Waiting for the maintainer. Nothing is committed, pushed or merged.**

## What this PR contains

- `package.json` and `package-lock.json`: Ajv (draft 2020-12), ajv-formats and yaml, Node 20 or newer.
- `spec/validate.mjs`: default mode, `--examples` mode, strict arguments. A file in `invalid/` must fail for exactly one reason, the one in its filename.
- `spec/examples/<schema>/{valid,invalid}/`: 32 files, 2 valid and 2 invalid for each of the 8 schemas.
- `spec/validate.py` removed. `spec/README.md` and the root `README.md` updated.

Not in this PR (planned): `--instances` mode and the CI job diff (PR B), release notes and `CHANGELOG.md` (PR C).

## Acceptance evidence (observed)

| Check | Result |
|---|---|
| Before: `ls spec/examples` fails and `spec/validate.mjs` does not exist | True before the work |
| `node spec/validate.mjs` | exit 0, 8 schemas and embedded examples OK |
| `node spec/validate.mjs --examples` | exit 0, "examples: 8 schemas, 16 valid, 16 invalid" |
| `node spec/validate.mjs --bogus` | exit 1, usage printed |
| A mislabelled invalid file (scratch copy) | exit 1, "fails, but not for the reason in its name" |
| A file with two defects (scratch copy) | exit 1, "must fail for exactly one reason" |
| A valid example made invalid (scratch copy) | exit 1 |
| Independent inspector, second pass | ACCEPT, no required fixes |

Not tested: a schema with fewer than 2 invalid files (my attempt did not remove the file).

## Cost note (ESTIMATES, none measured)

| Part | Estimate (budget units) |
|---|---|
| Plan and revision | about 1 |
| Iteration 1 (spec-author, about 65,000 subagent tokens, 47 tool calls) | about 4 to 5 |
| Inspections and iteration 2 | about 1 |
| **PR A total** | **about 5.5** |

The plan said to stop and re-scope if PR A exceeds 4.5. **This estimate is over that early-warning mark.** It is under the order ceiling of 10. With about 3 more estimated for PRs B and C, the order would finish near 9 to 9.5, close to the ceiling. Decide before PR B: continue, or move `--instances` to order 002 (the plan's re-scope option).

## Provenance

- Order ord_000001, factory loom-core, loop spec-change, 2 iterations.
- Context packs: product-context, engineering-conventions, definition-of-done, glossary (all 0.1.0).
- Agents: planner (plan and revision), spec-author (iteration 1), inspector (two passes). The session model was Claude Sonnet 5.5. The subagents' own models were not recorded.
- Maintainer decisions applied: the eight approved defaults, and the Node switch.

## Human steps

1. Review the diff and the example files. Approving writes under `spec/` is the `human-review-spec` gate.
2. Commit on the branch, push, and open the PR yourself. Suggested message: `spec: add examples and a Node validator (ord_000001, PR A)`.
3. Decide the cost question above before starting PR B.

## Optional nits (not required)

- The `yaml` package is unused until PR B.
- The validator reads each schema file twice.
- Eight of the 16 invalid files are `missing-kind`. Add more defect variety later.
- `.gitignore` still has Python virtual-environment lines.
- A "superseded" banner on the Python commands in `001-plan.md` would avoid confusion.
- `ci.yml` still uses pip for its own inline scripts. This is out of scope here.
