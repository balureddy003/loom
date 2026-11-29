# PR hand-off for ord_000006 (loom init and order new|list|show)

Status: first build pass complete, **not inspected**. Ledger state stays `in-progress`.

## What it is
- `loom init [dir] [--id] [--name] [--template]` writes `<dir>/.loom/factories/<id>/` from `manual-lite`; refuses any existing `.loom`.
- `loom order new|list|show` create and read orders in `<root>/factories/<id>/orders/` (`--root` default `./.loom`).
- Library `runtime/bin/lib/workspace.mjs` (+ `.d.mts`): `initWorkspace`, `createOrder`, `listOrders`, `showOrder`, `editLedger` (seam for ord_000007 state moves). Typed `WorkspaceError` with `problems`. CLI printer: `runtime/bin/lib/workspace-cli.mjs`; routing in `runtime/bin/loom.mjs`.
- Tests: `runtime/test/workspace.test.ts`, `workspace.safety.test.ts`. README: `runtime/README.md`.
- Write protocol: validate input and ledger, take `orders/.ledger.lock`, allocate id (max of ledger and disk, plus 1), claim the order file by temp file plus hard link (never overwrites), edit the ledger with the yaml Document API (comments kept), replace by temp-file rename, remove the order file if the ledger write fails.
- No new dependency, no network, nothing under `spec/`, `policy/`, `.github/`, `.claude/settings.json` or `runtime/src` changed.

## Cost note (ESTIMATE, not measured)
About 5 units of the ceiling of 12 (plan 0.5 already spent; library 2, CLI 1, tests 1, README and handoff 0.5). Under the 8 unit stop line. Recorded in the ledger as `costUnits: 5, iterations: 1, estimated: true`.

## Gates run (in this worktree)
`npm run test:tower` (typecheck, lint, 161 tests) passes; `node spec/validate.mjs`, `--examples`, `--instances factories/loom-core` all OK.

## Needs a human
- Review and merge; inspection (G1 to G8) has not been run by the read-only inspector.
- Maintainer's call: `price` and `--ceiling` are both required on `order new` (the plan did not say whether price may default).

## Not proven
- Race safety was tested with 4 local processes only; not on network file systems or Windows.
- A crash between the order-file write and the ledger rename can leave an unlisted order file (`list` warns); not tested by a real crash, only by an injected failure.
- `loom validate` skips `x-OrderLedger`, so the ledger is checked only by the library, not by `loom validate`.
- `list`/`show` refuse a ledger that fails `ledger.schema.json` (for example the `broken-order` fixture), unlike the tolerant TypeScript reader; parity is tested on valid fixtures only.
- Failing-test-first was not followed strictly: the library draft was written before its tests in one pass.
- No `loom help` text assertion was added to `loom-cli.test.ts` (the existing one still passes).

## Inspector fixes (applied after inspection, ESTIMATE +0.3 units, total about 5.3 of 12; ledger actuals left at 5)
Filesystem errors (EACCES, ENOSPC) now print a plain message and exit 1 (test with a read-only orders folder); `init` usage lists `--template`, with a help-text test; stale slaNote text removed.
