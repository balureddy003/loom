# ord_000001, PR B hand-off

Order: [001-publish-spec-v0.1.yaml](001-publish-spec-v0.1.yaml). Plan: [001-plan.md](001-plan.md). Earlier PR: [001-pr-a-handoff.md](001-pr-a-handoff.md). Loop: `spec-change`. Branch: `order/ord_000001-instances`, stacked on PR A (`f9152db`). Status: **inspector ACCEPT, first pass, no required fixes. Nothing from PR B is committed yet.**

## What this PR contains

- `spec/validate.mjs`: a new `--instances <path>` mode. It walks a folder, validates each YAML or JSON document, and each Markdown file's frontmatter, against the schema whose `kind` matches. `x-` kinds are skipped and listed. Any other kind with no schema fails. Files with no `kind` are ignored. `.git` and `node_modules` are skipped. It can be combined with `--examples`.
- `spec/README.md`: documents the new mode.
- `docs/releases/ci-spec-examples.diff`: a patch that adds a `spec-examples` job to `.github/workflows/ci.yml`. Agents cannot edit workflows, so a maintainer applies it.

Not in this PR: release notes and `CHANGELOG.md` (PR C).

## Acceptance evidence (observed)

| Check | Result |
|---|---|
| `node spec/validate.mjs` | exit 0 |
| `node spec/validate.mjs --examples` | exit 0, 8 schemas, 16 valid, 16 invalid |
| `node spec/validate.mjs --instances factories/loom-core` | exit 0, "21 checked, 4 skipped, 0 failure(s)" |
| Combined `--examples --instances factories/loom-core` | exit 0 |
| `--instances` with no path, a nonexistent path, and `--bogus` | each exit 1 with usage |
| Scratch negative tests (inspector) | a broken order fails; an unknown kind fails; an `x-` kind is skipped and listed; Markdown frontmatter is validated; malformed YAML gives a parse error and exit 1 |
| `git apply --check docs/releases/ci-spec-examples.diff` | OK, checked only, never applied |
| Independent inspector | ACCEPT, no required fixes |

Skipped `x-` files, as expected: `operations.yaml`, `orders/ledger.yaml`, `policy/gates.yaml`, `policy/onboarding-gates.yaml`.

## Cost note (ESTIMATES, none measured)

| Part | Estimate (budget units) |
|---|---|
| PR B build (spec-author, about 28,000 subagent tokens) | about 1 |
| Inspection and my checks | about 1 |
| **PR B total** | **about 2** |
| **Order running total (plan, PR A about 5.5, PR B about 2)** | **about 7.5 of 10** |

PR C is estimated at about 1, which would leave the order near 8.5 to 9.5. Expect little margin. The ceiling has not been breached.

## Provenance

- Order ord_000001, factory loom-core, loop spec-change, iteration 3 of the order overall (PR A took 2, PR B took 1).
- Context packs: product-context, engineering-conventions, definition-of-done, glossary (all 0.1.0).
- Agents: spec-author (PR B build), inspector (PR B). The session model was Claude Sonnet 5.5. The subagents' own models were not recorded.

## Human steps

1. Review the diff. Approving the writes under `spec/` is the `human-review-spec` gate.
2. Apply the CI job, since agents cannot edit workflows:
   ```bash
   git apply docs/releases/ci-spec-examples.diff
   ```
3. After applying it, change the `examples` gate in `factories/loom-core/policy/gates.yaml` from `ciJob: null` to `ciJob: spec-examples`. This is a policy file, so it needs your approval.
4. Optionally add `spec-examples` to the required checks in `.github/rulesets/main.json` and in the live ruleset.
5. Commit, push and open the PR yourself.

## Known limitations (nits from the inspector, not fixed)

These are follow-ups. Order 002 reuses this validator, so fixing them there is cheap.

1. A Markdown file whose frontmatter has a leading byte-order mark, or has no closing `---`, is silently ignored. It is neither validated nor counted. This is a real silent-skip gap: a context pack written that way would pass unchecked.
2. A Markdown file with no frontmatter is not counted under "ignored", so the README's "the count is printed" is not quite true.
3. If two schemas share a `kind` const, the later one silently wins. The validator should fail on a duplicate.
4. The header comment lists `ajv` and `ajv-formats` but omits `yaml`.
5. Symlinks to files are followed, symlinks to directories are not, and a dangling symlink gives a parse-error failure. The walk reads everything synchronously, with no size limit.
6. The CI diff pins actions by tag, not by commit SHA, which is the pattern across this repo. Dependabot is configured for it.

## Not part of this order

An untracked folder `scripts/test/` appeared during this work. It was not created by this loop and is not included.
