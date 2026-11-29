# Plan for ord_000006: loom init and order new|list|show

Order: [006-loom-init-and-order-commands.yaml](006-loom-init-and-order-commands.yaml). Status: **plan for approval, not ready**. This file is the `/plan-order` output; no code or spec is written. Verdict up front: the estimate (about 11.5 expected) is under the ceiling of 12 but with a 0.5 margin, and three things block `ready`: (1) ord_000009 is not merged, so `instantiate` exists only on an unmerged branch and its spec change still needs human review; (2) the order text says ".loom directory" but the reader reads `<root>/factories/<id>/` (question 1); (3) a few design calls are the maintainer's (questions 2 to 5). The ledger stays `draft`. All numbers are estimates, not measured.

## Status checks (what exists today)

| Item | State |
|---|---|
| Dependency ord_000002 | Accepted. `runtime/bin/loom.mjs` has `validate` and `template`; unknown commands exit 2; `loom-cli.test.ts` asserts the help text |
| Dependency ord_000009 | **In progress, not merged.** `order/ord_000009-templates` has `instantiate({ templateDir, target, params, allowNonEmpty })` in `runtime/bin/lib/template.mjs` (plus `.d.mts`) and `factories/templates/manual-lite/`. Its PR carries a `spec/` change a human must approve. This plan was cut from that branch; the build cannot start on main until 009 merges. Rebase onto main after the merge |
| Layout the reader expects | `readSnapshot(root, factoryId)` and `buildServer({ root, factory })` read `<root>/factories/<id>/{factory.yaml,operations.yaml,orders/ledger.yaml,orders/*.yaml,context/}`. `listFactories(root)` lists folders under `<root>/factories/`. Nothing in `runtime/src` mentions `.loom`. `docs/architecture.md` and `factories/README.md` do say `.loom/` for a target repo |
| What `manual-lite` writes | `factory.yaml`, `operations.yaml`, `context/product-context.md`, `orders/ledger.yaml` (`orders: []`, with a comment), `README.md`. No order files |
| Order schema | `spec/schemas/outcome-order.schema.json`: required `kind, specVersion, id, factory, outcome, acceptanceTest.gates (min 1), price, costCeiling, status`; `id` matches `^ord_[0-9a-z]{6,}$`; `status` enum `quoted ... cancelled` (a different vocabulary from the ledger state) |
| Ledger | `kind: x-OrderLedger`, documented by the runtime-owned `runtime/schemas/ledger.schema.json` (entry requires `id, file, title, state`; `id` has the same pattern). `spec/validate.mjs --instances` **skips** `x-` kinds, so `loom validate` does not check the ledger today. The ledger holds state (`draft, ready, in-progress, in-inspection, accepted, returned, stopped`), `dependsOn`, `loop`, `slaNote`, `actuals` |
| Reader rules | Only the reader imports `node:fs` under `runtime/src`; no process APIs there; `safety.test.ts` and `eslint.config.js` enforce. The write path therefore lives in `runtime/bin/lib/`, as `instantiate` does. `bin/` is plain `.mjs`, so it cannot import the TypeScript reader without a build or `tsx` |
| Walker | `spec/validate.mjs` skips only `.git` and `node_modules`, so a `.loom/` folder is walked |
| WIP | In progress: ord_000009 (1 of 3). ord_000012 is `ready`. Plan station: fine |

## Acceptance checks as runnable commands

`T` is a fresh temporary folder. `loom` is `node runtime/bin/loom.mjs`. Layout per question 1 (recommended: workspace at `T/.loom`, factory at `T/.loom/factories/<id>/`).

| # | Gate | Command / evidence |
|---|---|---|
| G1 | `loom init` in an empty folder makes files `loom validate` accepts | `cd T && loom init` exits 0 and lists files written; `loom validate T/.loom` exits 0; a test also instantiates with `--id demo` and checks the factory id in `factory.yaml` and the ledger |
| G2 | `init` refuses to overwrite | Run `loom init` twice: second exits 1, names the existing `.loom`, and a hash of the whole tree is equal before and after. Also: a pre-existing `.loom` that is a file, a symlink, or an empty directory is refused (empty directory is the question 6 call) |
| G3 | `order new` with valid input writes a file `loom validate` accepts, and the ledger gains a matching entry | `loom order new --title ... --outcome ... --gate "..." --ceiling 5 --price 8` exits 0, prints the new id; `loom validate T/.loom` exits 0; the ledger lists the id with `state: draft` and `file` pointing at an existing order file; a second call gets the next id |
| G4 | Invalid input exits 1, writes nothing, names the problem | Fixtures: missing outcome, no gate, negative ceiling, non-number ceiling, bad currency, unknown flag, an id that does not match the pattern, an unknown `--depends-on` id, an unsafe title. Each: exit 1 (exit 2 for unknown flags), stdout/stderr contains a plain-words message (for example `outcome is required`), and a tree hash is unchanged. Tests assert no message is a raw Ajv path |
| G5 | `order list` shows id, state and cost against ceiling | `loom order list` prints one line per order, such as `ord_000001  accepted  8.5 / 10 (estimate)`; null actuals print `not recorded / 12`; an over-ceiling order is marked; `--json` prints the same data. A parity test compares the rows with `readSnapshot(root, id).orders` for the same fixture so the two readers cannot drift |
| G6 | `order show <id>` shows acceptance checks | Prints outcome, state, dependsOn, price, ceiling, bill of context and every `acceptanceTest.gates` entry; unknown id exits 1 with `no order ord_xxxxxx; known ids: ...` |
| G7 | Tests, typecheck, lint pass; no network | `npm run test:tower` from `runtime/`; a source scan of `runtime/bin/**` asserts no import of `http`, `https`, `net`, `dns`, `child_process`, no `fetch`; `safety.test.ts` stays green unchanged. (The existing `loom.mjs` already imports `child_process` for `validate`; the scan allows it only in `loom.mjs`, not in the new library) |
| G8 | README documents each command with an example | `runtime/README.md` gains sections for `init`, `order new`, `order list`, `order show`; a test greps for each command string |

Library gates (design, so order 007 can reuse it; all additional to the order text, no extra scope): the exported functions return data and throw a typed error with a `problems` list, and the CLI is a thin printer. A test calls the functions directly with no `process` involvement.

## Route

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| build | builder | build-feature, up to 3 runs | Slices S1 to S5; failing check first. No design station: no spec change is planned (see question 7) |
| inspect | inspector (read-only) | build-feature critique | Runs G1 to G8 and gives a verdict |
| package | release-packager | none | Changelog, cost note |
| release | maintainer | none | Merges |

Matches the catalog item `implement-runtime-feature` (plan, build, inspect, package, release; ceiling 10 in the catalog, 12 on this order).

## Design (so order 007 can build on it)

A library, `runtime/bin/lib/workspace.mjs` (with `.d.mts`, like `template.mjs`), and `loom.mjs` as a thin printer:

- `initWorkspace({ dir, template = "manual-lite", params, allowNonEmpty })` returns written paths. Calls `instantiate` with target `<dir>/.loom/factories/<id>`; checks the id against the factory id pattern first (the known free-string id gap in 009's hand-off).
- `createOrder({ root, factoryId, title, outcome, gates, price, costCeiling, currency, dependsOn, catalogItem, loop })` returns `{ id, file }`.
- `listOrders({ root, factoryId })` and `showOrder({ root, factoryId, id })` return plain objects; reading uses `fs` and `yaml` from `bin/lib`, then checks each file with the order schema and `runtime/schemas/ledger.schema.json`.
- Every function takes `root` and `factoryId` explicitly (no `process.cwd()` inside the library), so the interface server can call them later.
- Order 007's `move state` and `record cost` are **not** here. I keep a `ledger.mjs` internal module (read, add entry, atomic replace) so 007 can add `setState` next to it. See risk 5 on the transition rules.

Write protocol for `createOrder` (the heart of the risk list):

1. Load and validate the ledger and the existing order files; refuse to proceed on a ledger that does not validate (we do not write into a broken workspace).
2. Validate the input against the order schema (the real file, loaded from `spec/schemas`) and add checks the schema lacks (non-empty trimmed strings, finite non-negative numbers, `dependsOn` ids exist, no cycles, not self).
3. Allocate the id: highest numeric suffix across ledger entries **and** order files on disk, plus one, zero-padded to 6. Never reuse a retired id.
4. Claim the order file with exclusive create (`wx`), written whole to a temp file first then `link`/`rename` with no-replace semantics, so two racing calls cannot take the same id or overwrite. On `EEXIST`, re-scan and retry (bounded, 5 tries).
5. Update the ledger: lock via an exclusive lock file `orders/.ledger.lock`, re-read, edit with the `yaml` Document API so comments and flow-style lines survive, write to a temp file in the same directory, `rename` over the ledger (atomic on one filesystem), release the lock in `finally`; a stale lock older than 60 seconds is reported, not silently broken.
6. If step 5 fails after step 4, remove the order file we just created (only that file, only if its bytes equal what we wrote) and report; if even that fails, say so with the path. Check order: after both writes, re-read and validate the pair; on failure report and leave a clear message.

## Slices

**S1, library core (about 2.0 units).** Layout resolution, id allocation, atomic write and lock helpers, ledger edit that preserves comments, typed errors. Tests for racing allocation (two processes via `Promise.all` on the library, one via spawned CLI), never overwrite, comment preservation.

**S2, `loom init` (about 1.0).** Wraps `instantiate`; id pre-check; refuse existing `.loom`; prints files written and a next step (`loom order new`). Gates G1, G2.

**S3, `loom order new` (about 2.0).** Flags `--title`, `--outcome`, `--gate` (repeatable), `--ceiling`, `--price`, `--currency` (default `XXX`), `--depends-on`, `--catalog-item`, `--loop`, `--factory`, `--root`. New order file has `status: quoted`, ledger `state: draft`, `actuals` null and `estimated: true`, `specVersion` taken from the factory file. Plain-words validation. Gates G3, G4.

**S4, `loom order list` and `show` (about 1.5).** Reading, formatting, `--json`, parity test against the reader. Gates G5, G6.

**S5, wiring, help text, README (about 1.0).** `loom.mjs` routes `init` and `order`, usage text and `loom-cli.test.ts` updated together; README sections; the source scan for G7.

## Files touched

- New: `runtime/bin/lib/workspace.mjs`, `runtime/bin/lib/workspace.d.mts`, `runtime/bin/lib/ledger.mjs` (internal)
- Edit: `runtime/bin/loom.mjs` (routes, usage), `runtime/README.md`
- Tests: `runtime/test/init.test.ts`, `order-new.test.ts`, `order-read.test.ts` (list, show, parity), `workspace.safety.test.ts` (G7 scan), `loom-cli.test.ts` (help), fixtures under `runtime/test/fixtures/`
- Ledger: this order's line only (`slaNote`), and `actuals` at the end of the build
- Not touched: `spec/`, `policy/`, `.github/`, `.claude/settings.json`, `runtime/src/`, `runtime/schemas/` (read, not edited), `factories/templates/` (consumed)

## Cost estimate (ESTIMATE, not measured) vs ceiling 12

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | This plan |
| S1 library core | 2.0 | Races, lock, comment-preserving ledger edit |
| S2 init | 1.0 | Thin wrapper over `instantiate` |
| S3 order new | 2.0 | Validation messages, fixtures for G4 |
| S4 list and show | 1.5 | Reading plus parity test |
| S5 wiring, README | 1.0 | |
| inspect | 1.5 | Eight gates |
| package, cost note, PR | 0.5 | |
| Subtotal | 10.0 | Under the 12 ceiling |
| Contingency (one rejected inspection) | 1.5 | |
| Expected total | 11.5 | 0.5 under ceiling; range about 8 to 13 |

Calibration: ord_000002 about 1.2, ord_000003 5.5, ord_000009 5.5 (against 9), all under estimate, so this may be pessimistic. Risk to the ceiling: the race and rollback tests (S1) and a rejection that touches the write path. If the first build lands above about 8 units, stop and ask before inspect. The order price is 15 (the build-path table still says 12 as a placeholder ceiling; the order file governs).

## Risks

1. **Dependency not merged.** The build cannot begin until ord_000009 is merged; if review changes `instantiate`'s signature or the manifest schema, S2 reworks. Mitigation: depend only on `instantiate`'s documented signature.
2. **Layout mismatch.** The order says `.loom`; the reader, API, and every test fixture say `factories/<id>`. See question 1. Getting this wrong makes the control tower unable to read a freshly initialised workspace.
3. **Ledger and order file drift.** Two files change per order and no transaction exists. The protocol above orders the writes (order file first, ledger second, remove the file on ledger failure) and re-validates; a crash between steps can still leave an orphan order file. The reader already reports unlisted order files, so the failure is visible; I propose `list` also warns about orphans. Not claimed solved.
4. **Id allocation races.** Exclusive create of the order file is the claim; the ledger lock serialises ledger edits. Not proven across network file systems or Windows (untested, as in 009).
5. **State and transitions.** `order new` only ever writes `draft`. Move rules (draft to ready needs a plan and WIP room; ready to in-progress needs the WIP check against `totalInProgressOrders` and `perStation`; accepted needs an inspection; `stopped` on ceiling breach) belong to ord_000007, which should consume a transition table. I keep that out of 006 to protect the ceiling; the library leaves a seam. Question 3.
6. **Schema validity of everything written.** The order file is checked against the real schema before it is written, and the ledger by the runtime ledger schema; but `loom validate` skips `x-OrderLedger`, so the "always passes `loom validate`" claim covers the order files only. Say so in the README; do not overclaim.
7. **Hostile values.** Titles and outcomes go into YAML. Write through the `yaml` library (never string-templated), cap lengths, reject control characters; a test with quotes, colons, `---`, `{{`, newlines and a very long string.
8. **Reader duplication.** `list` and `show` re-read files in `bin/lib` because the TypeScript reader cannot be imported by plain `.mjs`. The parity test is the guard; the alternative (run through `tsx`, already a dev dependency, or build `dist`) is question 4.
9. **Ceiling margin.** 0.5 units. See above.
10. **`--allow-non-empty`** from 009 is not exposed by `init` unless the maintainer wants it (question 6); default is refuse.

## Questions for the maintainer

1. **Layout (decision, no spec change).** Recommended: `loom init` creates `<dir>/.loom/factories/<id>/...`, so the workspace root is `<dir>/.loom`; `loom validate <dir>/.loom` and `npm run tower -- --root <dir>/.loom` both work with no reader change, and the order's ".loom directory" holds. Alternatives: `<dir>/factories/<id>` (matches the repo layout, but no `.loom`), or `.loom/` as the factory folder itself, which needs a reader change in `runtime/src` (out of scope). Confirm.
2. **Split?** (a) One order at 11.5 expected under 12 (recommended once 009 merges). (b) 006a `init` plus the library core and `order new` (about 6.5), 006b `list`, `show`, README for those (about 3.5): lowers the ceiling risk, adds a PR, plan and inspect repeat (about 2.0 more in total). (c) Keep as is and raise the ceiling to 14. State moves are not in this order, so no third slice here; they stay in ord_000007 either way. Needs a new order file for (b), which I did not create.
3. **Transition table.** Should the order of states and their WIP rules be written down now (a doc or a small data file under `factories/loom-core/`) for 007 to consume? Not planned in 006.
4. **Read path for list/show.** Plain `.mjs` reading with a parity test (recommended, no new dependency), or run the CLI through `tsx` (dev dependency already present, changes how `loom` is launched and breaks the "plain node" bin), or build `dist` (new build step). Any of these touches the `bin` convention, so confirm.
5. **Dependency flags.** None new planned: `yaml` and `ajv` are already runtime dependencies; no new package, no GitHub Action. Confirm that using `ajv` and `yaml` from `bin/lib` (as `template.mjs` does) is fine.
6. **`init` behaviour.** Refuse any existing `.loom` including an empty folder (recommended), or allow an empty one? Expose `--allow-non-empty`, which 009 asks you to confirm or drop? Default template `manual-lite` and default id `my-factory`, or derive the id from the folder name?
7. **Spec or schema changes needing approval.** None planned. Candidates the build might trip over, to be raised rather than done: promoting `x-OrderLedger` into `spec/` so `loom validate` checks it (an RFC, not this order); a validator hole where the ledger is skipped; the two status vocabularies (order `status` versus ledger `state`) written by `order new` as `quoted` and `draft`. If the maintainer wants `order new` to accept a `--status`, say so.
8. **Order text.** "cost against ceiling" on `list` uses the ledger `actuals.costUnits`, which is a manual estimate; confirm that "not recorded" is acceptable display for null.

## Ledger

`ord_000006` stays `draft`: the estimate is under the ceiling, but ord_000009 is not merged (and its spec change awaits a human) and question 1 needs an answer. Options: (A, recommended) merge 009, answer questions 1 and 4 to 6, then set `ready` with this estimate; (B) split per question 2(b) after 009 merges; (C) raise the ceiling to 14 for margin. `actuals` stay `null` and `estimated: true`; `status` in the order file stays `quoted`.

## Maintainer decisions (2026-11-28)

One order, ceiling stays 12 (estimate 11.5; stop and ask if the first build lands above about 8). Layout: `loom init` writes `<dir>/.loom/factories/<id>/`; list and show are plain .mjs with a parity test against the reader. Remaining questions take the plan defaults: state moves stay with ord_000007 behind a seam, init refuses a non-empty .loom unless the plan says otherwise, and "not recorded" is shown for null cost. Ready, but the build must start only after ord_000009 (009a) is merged, because `instantiate` lives there.

Note (2026-11-29): ord_000009 (009a) is now merged to main (PR #13, with a review fix that quotes YAML placeholders and keeps integer and boolean types on substitution). The plan is re-based onto main; read runtime/bin/lib/template.mjs on main for the current instantiate behaviour. The ledger still shows ord_000009 as in-progress until a close-out PR records it as accepted.
