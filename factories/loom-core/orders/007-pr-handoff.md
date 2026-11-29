# PR hand-off for ord_000007 (007a: interface write path, no UI)

Status: first build pass complete, **not inspected**. Ledger state stays `in-progress`. Branch `order/ord_000007-write-api`, changes uncommitted at hand-off.

## What it is
- Opt-in write mode: `npm run serve -- --root <workspace> --factory <id> --write` (`runtime/bin/serve.mjs`) registers the plugin `runtime/bin/lib/write-api.mjs` on the existing Fastify server (same origin, no CORS). `buildServer`, `npm start` and `safety.test.ts` are untouched; without `--write` every write URL is 405.
- Routes `POST /api/v1/write/{orders,packs,cost,state}`. Library: `runtime/bin/lib/write.mjs` (`createOrderAudited`, `createPack`, `recordCost`, `setOrderState`, `TRANSITIONS`), types in `write.d.mts`; `workspace.mjs` gains `withFactoryLock`.
- Defences, in order: Host allowlist, exact Origin, Sec-Fetch-Site, `application/json` only, session token (constant-time compare, memory only, printed to the terminal as a URL fragment), 30 writes/min (429), 32 KiB body (413), unknown fields refused. Writes only in the factory's `orders/`, `context/`, `audit/`; symlinks refused; no overwrite; one audit line per write in `audit/writes.ndjson`.
- Context Pack from a new first-party template `factories/templates/context-pack/` through the exported `renderTemplateFile` in `template.mjs` (009a behaviour and tests unchanged). Quality is written as 0.0 (not scored).
- Cost: adds to `actuals.costUnits`, labelled estimate unless `provider-invoice`; new optional `actuals.source` in `runtime/schemas/ledger.schema.json` (`mixed` when sources differ).
- State moves follow the transition table in `007-plan.md` D4 (data in `TRANSITIONS`); WIP (total and per station) and stop-the-line return 409 unless an override reason (10 to 200 chars) is sent; it lands in the audit log and the ledger entry's `history`. draft to ready is a plain move.
- `runtime/README.md` has a new "Write API" section. Tests: `runtime/test/write.lib.test.ts`, `runtime/test/write.api.test.ts` (59 tests).
- Failing test first: both test files were written before any implementation and run once to show they failed (modules did not exist); the code was then written until they passed. Several negative cases passed on the first run because the design already covered them, so they were not each seen failing individually.

## Cost note (ESTIMATE, not measured)
About 5 units spent against a ceiling of 8 (plan already paid separately): library and template 1.5, plugin and serve 1.2, tests 1.5, README, hand-off and gates 0.8. Estimated from token use; recorded in the ledger as `costUnits: 5, iterations: 1, estimated: true`. Under the 6 unit stop point.

## Gates run in this worktree
`npm run test:tower` passes (typecheck, lint, 220 tests). `node spec/validate.mjs` plain, `--examples` and `--instances factories/loom-core`: see the final report.

## Needs a human (flag before merge)
- Review the security design and the audit log format; this is the first path from a browser origin to disk.
- Approve the new optional `actuals.source` (shared by readers), the `npm run serve` script and the new template folder (all approved in principle in 007-plan.md).
- **Spec gap:** `spec/schemas/template-manifest.schema.json` allows only `kind: factory`, so the context-pack template uses `kind: factory`. A `context-pack` kind needs a spec change (not made here, `spec/` is human-approved).
- Deviations from the plan: `mixed` added to the source enum; `pack` accepts one source only (the template has one source line); dependencies not accepted are a warning, not a 409; the pack body is the template skeleton (no free text).
- Open: Q9 (testers) belongs to ord_000014, not here. No docs/ux.md UI exists in this order, so no UX deviations to list.

## Not proven
- `provider-invoice` is self-declared and unverified under local-user trust: `estimated: false` means "claimed invoiced", not verified.
- The context-pack template uses `kind: factory` until a spec change allows a `context-pack` kind (human approval).
- The inspector did not independently run adversarial live-socket probes (its sandbox denied them); only inject-based tests and one real-socket test exist.
- Undo: response paths are absolute; `git restore` works from inside the repo, and restoring `ledger.yaml` reverts all earlier writes to it.
- An override sent with nothing breached is not applied; the response has `overrideIgnored: true` and the audit line records it.
- Not real authentication: same-OS-user trust with a session token; anyone who can read the terminal can write. The token is in scrollback and browser history (fragment).
- Browser behaviour is not tested (no real cross-site page); defences are tested with crafted headers through `inject`, and one real-socket test of `serve.mjs`.
- Undo: `git restore` works for modified paths; new files (a pack, an order file, the first audit file) are untracked, so undo is delete (`git clean`), not `git restore`. Tested in a temp git repo; the server does not run git.
- A crash between the ledger rename and the audit append leaves a change without an audit line (the order file claim and ledger edit are not one transaction either, as in 006).
- Per-station WIP uses the ledger `station` annotation or build/inspect by state; a stale `station` annotation is not updated on a move.
- Concurrency tested with 4 local processes and parallel injects on one machine; not on network file systems or Windows. Rate limit is per server process, in memory.
- Symlink races between the check and the write are narrowed (O_NOFOLLOW on the audit file, hard-link claim for new files) but folder-level swaps after the check are not excluded.
- `loom validate` skips `x-OrderLedger`, so the ledger is validated by the library only.
- The cost-against-ceiling API reflects a recorded cost (tested through the reader), but no UI shows it yet.
