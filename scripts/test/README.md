# Loom test suite

A small, **offline, token-free** test suite for the parts of the Loom repository
that can be tested today: the schema validator, the manual-kit generator, and
the example outcome order end to end on a scratch Python project.

It exists so you can keep poking at the repo without burning model tokens.
Every assertion here is a shell script or a small Node/Python program; nothing
calls an LLM.

## Quick start

```sh
# from the repo root
bash scripts/test-suite.sh          # everything
npm test                            # same thing
npm run test:fast                   # everything except the slow journey
npm run test:kit                    # just make-manual-kit.sh
npm run test:schema                 # just spec/schema regression
npm run test:journey                # just the greet() example order
```

Flags the orchestrator accepts:

- `--fast` — drop the journey test (skips the Python unittest run)
- `--keep` — keep `/tmp/loom-test/*` after the run, for post-mortem (or
  `KEEP_TEST_TMP=1` works too)
- `<test-name>` — run only the listed tests, e.g. `test_kit_generation.sh`
- `--help` — usage

`scripts/test-suite.sh` exits 0 when every test passes and 1 otherwise.

## What is tested

| Script | What it covers |
|---|---|
| `test_kit_generation.sh` | `scripts/make-manual-kit.sh`: fresh run, idempotent re-run, parser, factory-name validation, target path with spaces, missing target, `--help` cleanliness, generated files match the documented list, no template placeholders remain, generated `factory.yaml` has the canonical station ids. |
| `test_schema_examples.mjs` | For every schema under `spec/schemas/`: every file in `valid/` validates; every file in `invalid/` fails **for exactly the reason in its filename** (`missing-`, `wrong-type-`, `extra-`, `bad-value-`); embedded examples validate. Adds a `--strict` mode that enforces ≥2 valid + ≥2 invalid per schema. |
| `test_journey.sh` | Exercise the example outcome order (`greet(name)`) end to end on a scratch Python project: RED (no test) → GREEN (test passes) → scope gate (only `greet.py` and `test_greet.py` touch the project); then verify the implementation is sensitive to the greeting contract and that the Loom repo working tree has not changed. |

## What is not tested here

- Claude Code's slash commands and subagents — they require a live Claude Code session. The README and `CLAUDE.md` describe them; trust the published docs until you can verify by hand.
- The GitHub setup script (`scripts/gh-project-setup.sh`) — needs `gh`, `jq`, `ruby`, `python3` and a GitHub token. It is dry-run by default. Run it locally with `--apply --limit 0` to confirm the dry-run output before touching a real repo.
- Network calls — the suite is offline by design.

## Existing defects that the suite flags as `KNOWN`

These are tracked because they are real bugs in the current `scripts/make-manual-kit.sh`. They are reported as `KNOWN`, not `FAIL`, so a re-run prints the defect without claiming a regression.

- `--help` leaks the `set -euo pipefail` interpreter line. The script's `--help` text uses `sed -n '2,10p'` but line 10 is the `set -euo pipefail`, so the help ends with that line. Fix: `sed -n '2,9p'`.
- A second kit run on a directory that already has a `CLAUDE.md` writes a stray `CLAUDE.loom.md` next to it. The kit only checks whether `CLAUDE.md` exists at write time, not whether the kit itself just created it on the prior run. Fix: remember the chosen CLAUDE path and reuse it on subsequent runs, or `put()` directly without the second case.

When a fix lands, the corresponding assertion flips to a real `PASS`. You can search the suite for `KNOWN` to find all of them.

## Files

```
scripts/test-suite.sh        # entry point
scripts/test/lib.sh          # shared bash helpers (assert_eq, scratch, ...)
scripts/test/test_kit_generation.sh
scripts/test/test_schema_examples.mjs
scripts/test/test_journey.sh
scripts/test/README.md       # this file
```

## Adding a new test

1. Drop a `test_*.sh` (or `.mjs`) file into `scripts/test/`.
2. Source `lib.sh` for shell tests, or import `ajv` (already in `node_modules/`) for Node.
3. Add the file name to the `ALL_TESTS` array in `scripts/test-suite.sh`.
4. Add a `scripts.test` target in `package.json` if you want it on `npm test:foo`.

The suite auto-cleans `/tmp/loom-test/*`. If you need to inspect leftovers, run
with `--keep` (or set `KEEP_TEST_TMP=1`). The default scratch root lives under
`/tmp/loom-test/`; override with `LOOM_TEST_TMP=/some/path`.

## What "passing" means here

A green run today is: **all 50+ bash assertions + all schema fixtures + the
greeting acceptance order, with the two known defects reported as `KNOWN`**.
Updating the kit or any schema that breaks a fixture will turn the run red and
tell you exactly which file and which reason broke. The journey test will go
red if the loop ever widens scope or stops writing the failing test first.
