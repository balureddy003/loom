# Plan for ord_000002: the loom validate command line

Order: [002-loom-validate-cli.yaml](002-loom-validate-cli.yaml). Status: built in this PR, one iteration; acceptance is the merge. Narrowed on 2026-11-28 from "scaffold runtime package with loom validate".

## What ord_000003 already delivered, and what was left

| The original order asked for | State |
|---|---|
| `runtime/` is a TypeScript package | Delivered by ord_000003: `package.json`, `tsconfig`, eslint, vitest, `src/reader`, `src/api` |
| `npm test` passes in `runtime/` | Already true (56 tests before this order, 62 after) |
| typecheck and lint pass, README documents install and usage | Already true |
| `loom validate <path>` checks a factory folder and exits non-zero on failure | **Missing.** `spec/validate.mjs --instances <path>` does the work, but there is no `loom` command |

So the order was narrowed rather than duplicated. A new order id would have broken the dependency chain in `ledger.yaml`: both `ord_000004` (First Value Journey) and `ord_000006` (`loom init` and order commands) depend on `ord_000002`, and a fresh id would mean editing a top-priority parent order's dependencies to point at something one unit long. The price and ceiling moved with the scope (13/10 to 4/3).

## Design

`runtime/bin/loom.mjs` is a thin front door: it parses the command, resolves `spec/validate.mjs`, and runs it with `--instances <path>`, passing the output and exit code straight through. One validator, not two that drift.

- **Why `bin/` and not `src/`:** `eslint.config.js` and `runtime/test/safety.test.ts` forbid process, network and file-write APIs under `runtime/src/`, so the HTTP server cannot shell out. A command line is not the server. Putting it at `runtime/bin/` keeps that gate exactly as it was, instead of widening it for convenience.
- **Why not re-implement the checks in TypeScript:** the schema walk (kinds, `x-` sidecars, frontmatter, embedded examples) is about 150 lines in `spec/validate.mjs`. A second copy would drift, and `spec/` needs a human's approval to change. The front door keeps the current behaviour and adds nothing to maintain.
- **Why `.mjs`:** it runs on any supported Node with no build step and no `tsx` dependency, which matters for a command a maintainer types.

## The order's gates, as run again for this PR

| Gate | Command and result |
|---|---|
| `npm test` passes in `runtime/` | `npm run test:tower`: typecheck, lint, 62 tests in 5 files, 0 failed |
| `loom validate factories/loom-core` exits 0 | `npm run loom -- validate factories/loom-core` → `OK`, 26 files checked, 4 skipped, 0 failures |
| A fixture with a missing required field exits 1 and names the field | test `loom-cli.test.ts`: exit 1, output contains `must have required property 'outcome'` |
| typecheck and lint pass; `runtime/README.md` documents install and usage | `npm run test:tower`; new README section "The command line" with both commands and the three exit codes |

Five extra tests cover the command itself: help on stdout with exit 0 and nothing on stderr, an unknown command, a missing path, and a second path (all exit 2 with a message).

## Cost (estimate) vs ceiling 3

| Stage | Estimate (units) |
|---|---|
| plan | 0.2 |
| build, one iteration | 0.8 |
| README and this plan | 0.2 |
| **Total** | **1.2** of ceiling 3 |

An estimate from token use, not a measurement. Trend on an estimate of 1.2.

## Risks and open questions

- The command resolves the validator relative to the repository (`../../spec/validate.mjs`), so it works from a checkout and does not pretend to work when the package is installed on its own. That matches the pre-alpha state; a published binary is a separate order.
- `npm run loom -- validate …` rather than a bare `loom` until the package is published. The double dash is npm's, not ours.
- Not done, deliberately: `--examples` passthrough and a `--json` mode. Both are cheap but neither is in this order's gates.
- Later: if the validator moves into `runtime/` (it would need to leave `spec/`, which needs approval), `bin/loom.mjs` becomes a direct import. Until then the front door is the honest shape.