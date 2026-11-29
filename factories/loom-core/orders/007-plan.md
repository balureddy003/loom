# Plan for ord_000007: interface write path (create pack and order, record cost, move state)

Order: [007-interface-write-path.yaml](007-interface-write-path.yaml). Status: **superseded in part by the SPLIT AND DECISIONS section at the end: 007a (this order) is ready; 007b is ord_000014 (draft)**. This file is the `/plan-order` output; no code or spec is written. Verdict up front: the single-order estimate is about 13.5 units against a ceiling of 15 (estimate, not measured), a 10 percent margin on the riskiest order so far (the first one that can change files from a browser). The security design needs maintainer decisions before build (questions 1 to 4). Ledger stays `draft`. Recommendation: split into 007a (library, write API, state moves, about 7) and 007b (forms, accessibility, usability test, about 7).

## Status checks (what exists today)

Files read: the order, ledger, factory.yaml, operations.yaml, 006-plan.md, 006/011/012 hand-offs (011 hand-off file does not exist in this tree, only 012 and 006), 012-plan.md, docs/build-path.md, docs/surfaces.md, docs/experience/*, `runtime/src/api/{server,ui}.ts`, `runtime/test/safety.test.ts`, `runtime/bin/lib/{workspace,template}.mjs`, `runtime/schemas/ledger.schema.json`, spec ContextPack schema, engineering-conventions.

| Item | State |
|---|---|
| Dependencies | ord_000011 (floor UI), ord_000006 (workspace library) and ord_000012 (motion) are all `accepted` |
| API today | Fastify, bound to 127.0.0.1, GET only, Host allowlist (`localhost`, `127.0.0.1`, `[::1]`), no CORS, 405 plus `allow: GET` for any other method. `safety.test.ts` enumerates routes and asserts every one is GET, asserts POST/PUT/PATCH/DELETE/HEAD/OPTIONS are 405, and that only `src/reader/` imports `node:fs` and nothing under `src` writes, uses the network or `child_process`. ESLint enforces the same |
| UI today | `/ui/` static, CSP `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. One fetch plus a 5 s poll; `localStorage` only for motion. No form, no write call |
| Library | `runtime/bin/lib/workspace.mjs`: `createOrder` (lock, id allocation, exclusive hard-link claim, ledger edit, rollback), `editLedger(root, factoryId, mutate)` (lock, schema check, temp-file rename, comments kept), `WorkspaceError{problems}`. No `setState`, `recordCost`, `createPack`, audit log |
| Templates | Only `factories/templates/manual-lite` exists. `instantiate` writes the manifest's literal file list into a target folder and never overwrites. **It does not fit a single Context Pack**: file names in the manifest are literal, so the pack file cannot be named from an id parameter, and there is no pack template. See design D5 |
| Ledger schema | `runtime/schemas/ledger.schema.json` (runtime-owned, not `spec/`). `actuals` has `additionalProperties: false` with `costUnits`, `iterations`, `estimated` only; there is no field for a cost **source** |
| WIP today | Ledger: 8 accepted, 4 draft, 1 ready (ord_000005). Zero in progress, so ord_000007 can start within `totalInProgressOrders: 3`. Plan station 1 of 2 |
| Lifecycle | Commissioning; no paid orders; prices are placeholder units |
| `loom validate` | Skips `x-OrderLedger`, so ledger validity is checked by the library only (006 hand-off) |

## Design (the tension and how it is resolved)

The read API is GET-only on purpose and the tests enforce it. A write path must not weaken that for everyone who runs `npm run tower`.

**D1 Write surface: an opt-in plugin in the bin layer, same origin, same process as the read API.**
- New `runtime/bin/lib/write-api.mjs` (a Fastify plugin; Fastify is already a dependency) and a new entry `runtime/bin/serve.mjs` (`npm run serve`). `serve.mjs` calls the existing `buildServer` (built `dist/` or `tsx`, same as `npm run tower`) and then registers the write plugin on that instance, **only when started with `--write`**. Without the flag it is exactly the read-only server.
- Nothing under `runtime/src` changes except the pieces named in D7. `safety.test.ts` stays green unchanged: `buildServer` still lists only GET routes, `npm run tower` still 405s every write, the "only the reader imports fs" scan is untouched because the writer lives in `bin/` beside `workspace.mjs`.
- Why not a separate port or process: the page is served from the read origin, so a write server on another origin would need CORS (a permission we refuse) or a proxy. Same origin means no CORS at all and the CSP needs no change.
- New safety tests cover the new surface: a source scan of `bin/lib/write-api.mjs` (no `child_process`, no outbound `http` client, no `fetch`, no `eval`), a route list (exactly the write routes below, all under `/api/v1/write/`), and `buildServer` alone still read-only.

**D2 Request defences (every POST, checked in this order, any failure is a plain 4xx and writes nothing).**
1. Host allowlist (same function as the reader's) to block DNS rebinding.
2. `Origin` header must be present and exactly equal `http://<the Host header>`; `Sec-Fetch-Site`, if present, must be `same-origin`. Missing Origin is refused (no "legacy client" path).
3. `Content-Type: application/json` exactly (a form post or `text/plain` simple request is refused, so no cross-site form can reach it); body limit 32 KiB; unknown fields refused.
4. Per-session token in header `x-loom-token`, compared with `timingSafeEqual`. Token is 32 random bytes made at server start, held in memory only, **never written to a file, never in the repo or logs**. It reaches the page through the URL fragment that the terminal prints (`http://127.0.0.1:4173/ui/#token=...`); fragments are not sent to the server. The page moves it to `sessionStorage` (this tab only) and strips it from the address bar. Restarting the server invalidates it. There is no endpoint that returns the token.
5. Loopback only: `serve.mjs` refuses any `--host` other than 127.0.0.1 and prints that it is write-enabled. Local-user-only is the operating-system boundary (any local process of the same user can read the printed token only if it can read the terminal; it cannot read another origin's page). Stated as a limit, not a guarantee.
6. Rate limit: at most 30 writes a minute (in-memory), so a loop cannot flood the files.
7. Responses carry `cache-control: no-store`, the existing nosniff and CSP headers. CSP unchanged: `connect-src 'self'` already allows same-origin POST. `form-action 'none'` stays; forms submit through `fetch`, never a native post.

**D3 Every write is validated, atomic, audited, undoable, and never overwrites.**
- Validate input in plain words (reuse the `WorkspaceError{problems}` shape), then validate the resulting files against `outcome-order`, `context-pack` and `ledger` schemas before anything is written.
- Atomic: ledger edits go through `editLedger` (lock, temp file, rename). New files are claimed by temp file plus hard link (exclusive, as `createOrder` does). No write replaces a file other than the ledger, and the ledger only by rename.
- Audit log: append-only `factories/<id>/audit/writes.ndjson`, one JSON line per write (time, action, ids, paths touched, before and after of the changed ledger fields, `via: "local-ui"`, never the token, never request headers). Appended under the same ledger lock. It is a plain file in git.
- Undo: every write touches only known paths, and the response lists them. Undo is `git restore <paths>` or `git revert`, and the UI success message says so. The tests prove that the listed paths are the only ones that changed (tree hash diff). The server does not run git (no `child_process`).
- Writes only inside `<root>/factories/<id>/` (orders/, context/, audit/). Paths come from ids that match the existing patterns; nothing in a request is ever used as a path.

**D4 State-transition table, WIP and cost limits (new library function `setOrderState`, with the table as data so tests and UI read one source).**

| From | Allowed to |
|---|---|
| draft | ready, stopped |
| ready | draft, in-progress, stopped |
| in-progress | in-inspection, ready, stopped |
| in-inspection | accepted, returned, stopped |
| returned | in-progress, stopped |
| stopped | draft, ready |
| accepted | none (a changed mind is a new order) |

Any other move is refused with the allowed list. Rules on top:
- **WIP**: a move into `in-progress` or `in-inspection` that would take the in-progress count above `totalInProgressOrders` (read from operations.yaml), or a station above its `perStation` limit, returns `409 wip-limit` with the counts. Dependencies not `accepted` also return a warning. Both can be proceeded past only with an explicit `override: { reason }` (reason 10 to 200 characters), which is written into the audit log and into the ledger entry's `history` (an existing optional field). The UI shows a second, deliberate confirm; there is no "always override".
- **Cost**: moving an order whose recorded cost is over 1.0x its ceiling into `in-progress` or `in-inspection` is a stop-the-line condition in operations.yaml and needs the same override.
- The transition table is a proposal built from the lifecycle in the ledger comment and `operations.yaml`; the repo has no written transition table. Question 5.

**D5 Record cost and create a Context Pack.**
- `recordCost({ root, factoryId, orderId, units, source, note })`: adds `units` (greater than 0, up to 2 decimals, at most 1000) to `actuals.costUnits`, keeps `estimated: true` unless `source` is `provider-invoice`, and records the source. Source is a fixed list: `token-estimate`, `manual-estimate`, `provider-invoice`. The UI says "estimate" next to every figure unless the source is an invoice; there is no field to claim "measured" otherwise. Adding, not setting, so a double click is visible in the audit log and fixable by one more entry. **Ledger schema needs one optional field `actuals.source`** (runtime-owned; see questions). If you prefer no schema change, the source lives only in the audit log and the UI cannot show it per order; I do not recommend that, it weakens the honesty rule. Cost events (`cost-event.schema.json`) are not written: that is the later runtime's job; this order records the ledger actual.
- `createPack({ root, factoryId, id, title, owner, sources, body })`: new first-party template folder `factories/templates/context-pack/` (manifest plus one `pack.md` skeleton with frontmatter and a Quality checklist, the convention in engineering-conventions.md) rendered with the same placeholder rules as `instantiate`, then written as `context/<id>.md` by exclusive claim. Validated as ContextPack frontmatter. Quality is written as `score: 0.0` and shown in the UI as "not scored" (never invented). This reuses `validateTemplate` and the substitution but not `instantiate` itself (file name cannot come from a parameter). The small change is to export the substitution helper from `template.mjs`. Alternative: a built-in skeleton string and no template folder (cheaper by about 0.5, but then "from a template" is weaker). Question 6.
- `createOrder` is reused as is.

**D6 UI (in the existing floor UI, 007b).** A "New" menu and an order-drawer "Actions" area: Create order, Create Context Pack, Record cost, Move state. Native `<dialog>` (focus trap, Esc closes, focus returns), labelled fields, errors in an `aria-live` list tied to fields by `aria-describedby`, submit by Enter, a visible "Write mode is on" badge only when the token is present, and a read-only fallback with a plain explanation when it is not (no write token, or server started without `--write`). Honesty rules from `docs/experience`: cost always labelled estimate or invoice; WIP and stop-the-line warnings in words, not colour alone; "detected at" wording for changes the poll sees afterward; no optimistic update (the floor changes only after the next poll or a refetch confirms the files changed). Motion rules from ord_000012 hold: new elements use transform and opacity only, Off and reduced motion leave nothing running, and the move produced by a state change goes through the existing real-change path. CSP unchanged. No new dependency.

**D7 Pieces outside the bin layer.** The only edits under `runtime/src` or `runtime/schemas`: ledger schema (optional `actuals.source`, and `history` already exists), and the matching reader type and cost view so the order drawer can show the source (additive field in the GET API, regenerated OpenAPI/types). Everything else is in `bin/` and `web/`.

## Acceptance checks as runnable commands

`T` is a temp workspace made by `loom init`; the server is `node runtime/bin/serve.mjs --root T/.loom --factory <id> --write`. e2e uses the existing Playwright setup via `npm test -w runtime`.

| # | Gate | Command / evidence |
|---|---|---|
| G1 | A tester creates a Context Pack from a template and an Outcome Order in the interface, and both pass `loom validate` | e2e fills both dialogs, then `loom validate T/.loom` exits 0; the pack file exists with `quality.score: 0.0`; the ledger lists the new order as `draft` |
| G2 | Recording a cost and moving state change the ledger and the cost-against-ceiling view | e2e records 2.5 as `token-estimate`: ledger `costUnits` rises by 2.5, `estimated: true`, source shown as estimate; the cost bar and `/api/v1/cost` reflect it after refetch. Move draft to ready: ledger `state: ready`, floor shows the order in its new station |
| G3 | Invalid input writes nothing, plain message | Table of cases (empty title, no gate, negative or text units, unknown order id, bad pack id, disallowed transition, oversize body, extra fields, wrong content type): each returns 4xx with a plain sentence, the UI shows it, and a tree hash before and after is equal |
| G4 | Writes stay inside the project folders; no network beyond localhost | Tree-diff test: changed paths are a subset of `orders/`, `context/`, `audit/` of that factory; a path-escape fixture (`id: "../x"`, symlinked `context/`) is refused; source scan: no outbound network or `child_process` in `bin/lib/write-api.mjs`; `serve.mjs` refuses non-loopback `--host` |
| G5 | Security defences hold | Tests: no token, wrong token, no Origin, foreign Origin, `Sec-Fetch-Site: cross-site`, bad Host (rebinding), `text/plain` or form content type, oversize, rate limit 31st request: all refused and nothing written. Without `--write`, every write URL is 405 and `buildServer` alone lists only GET routes; `safety.test.ts` passes unchanged. No `access-control-*` header on any route. The token string appears in no file under T or the repo (grep after a full run) |
| G6 | WIP and stop-the-line are honoured | Fixture at the WIP limit: a move to in-progress returns 409 with the counts and writes nothing; the same with `override.reason` succeeds and the reason is in the audit log and ledger history; an over-ceiling order cannot enter in-progress without override |
| G7 | Audit and undo | Every write appends one valid line to `audit/writes.ndjson`; `git restore` of the listed paths in a git fixture returns the tree to its previous hash (test runs git in the test harness, not in the server) |
| G8 | Accessibility and keyboard | axe-core (already a dependency) finds no violations with each dialog open; Playwright completes both creations using only the keyboard; Esc closes and returns focus; reduced-motion and Off leave `getAnimations()` empty |
| G9 | Three testers each create their first order in under 10 minutes without help [H] | Human gate: recorded in the PR with times; the agent cannot satisfy it. A timed script and a written task card are provided, no coaching |
| G10 | Tests, typecheck, lint pass; deviations from docs/ux.md listed | `npm run test:tower` from `runtime/`; a short deviations list in the PR |

## Route

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| build | builder | build-feature, up to 2 runs per half if split | Slices S1 to S5; failing check first |
| inspect | inspector (read-only) | build-feature critique | Runs G1 to G10; the security tests are the focus |
| package | release-packager | none | Changelog, cost note |
| release | maintainer | none | Reviews the security design and the audit log, runs G9, merges |

Catalog item `implement-runtime-feature` (ceiling 10 in the catalog, 15 on this order). Stop-the-line fires at 15 units.

## Slices and files

| Slice | Content | Files | Est. units |
|---|---|---|---|
| S1 library | `setOrderState` plus table, WIP and cost checks, `recordCost`, `createPack`, audit append, types | `runtime/bin/lib/workspace.mjs` (or new `write.mjs`), `.d.mts`, `template.mjs` (export helper), `factories/templates/context-pack/**`, `runtime/schemas/ledger.schema.json`, tests | 3.5 |
| S2 write API | plugin, `serve.mjs`, token, Origin/Host/content-type/rate checks, `npm run serve` | `runtime/bin/lib/write-api.mjs`, `runtime/bin/serve.mjs`, `runtime/package.json` (script only), tests incl. safety scans | 3.0 |
| S3 UI forms | dialogs, token handling, errors, labels, keyboard | `runtime/web/{index.html,app.css,src/write.ts,src/main.ts,src/ui.ts}` | 3.0 |
| S4 reader and view | optional `source`, drawer shows it; OpenAPI regenerated | `runtime/src/reader/*`, `runtime/src/generated/*` (generated) | 0.5 |
| S5 tests and docs | e2e, axe, keyboard, security table, README, user task card, hand-off | `runtime/test/write.*.test.ts`, `runtime/README.md`, `docs/releases/ord_000007-deviations.md` | 2.5 |
| Plan reading and PR | | | 1.0 |

Not touched: `spec/`, `.github/`, `policy/`, `.claude/settings.json`, any `CODEOWNERS`. No new dependency. No new GitHub Action.

## Cost estimate against the ceiling (estimate, not measured)

Expected about 13.5 units against a ceiling of 15 (margin 1.5, about 10 percent). Rough P90 about 17, over the ceiling, driven by the security test table and a second build run on the UI. Calibration: 006 (library plus CLI, similar to S1) came in near 5 against a plan of 11.5; 012 (UI plus e2e) near 4.5 against 7. If those ratios held the order would land near 8 to 10, but both are single data points and this order has the browser-to-disk trust boundary. **The estimate is under the ceiling only narrowly and with a fat tail; the split below removes the tail.**

| Option | Estimate | Ceiling | Verdict |
|---|---|---|---|
| Whole order as written | about 13.5 (P90 about 17) | 15 | under on expectation, over on P90 |
| 007a: S1, S2, S4 and their tests (no UI) | about 7.5 | 8 | under |
| 007b: S3, S5 UI part, G8, G9 | about 6 | 7 | under; starts after 007a is accepted |

Splitting costs about 0.5 (a second plan and PR) and gives a security review of the write surface before any UI exists, which is where a mistake would be expensive. Splitting changes the ledger (new order ids), so it is the maintainer's call. Question 7.

## WIP check

Ledger today: 0 in progress (limit 3), plan station 1 of 2, open PRs per work center under 2. Starting 007 (or 007a) as `in-progress` leaves 1 of 3. ord_000005 is `ready` but blocked on the founder guide, so it holds no slot.

## Risks

1. **Browser-to-disk trust boundary.** A bug in D2 lets a web page write files. Mitigation: the defences are layered (Host, Origin, Fetch-Metadata, content type, token), all tested negatively, opt-in `--write`, loopback only. Residual: malware running as the same user can read the terminal or the files anyway; this is not a defence against a hostile local user.
2. **Token in the URL fragment** can land in terminal scrollback and browser history. It is per-session and in memory only, and dies on restart. An alternative is typing a printed code into the page (worse first-run time, G9). Question 2.
3. **Stale reads.** Poll interval 5 s means a write is visible up to 5 s later in other tabs; the writing tab refetches. The UI never shows a change before the files confirm it.
4. **Concurrent writers.** The editor, the CLI and the UI can write at once. `editLedger` locking handles ledger races (tested in 006 with 4 processes); an edited-by-hand ledger that fails schema validation blocks writes with a plain message rather than being repaired.
5. **Audit log is not tamper evident.** It is plain, append-only by convention, and git-tracked; the author of a change could rewrite it (docs/experience/05-assurance.md names this gap). Not solved here.
6. **Transition table is invented by this plan.** It matches the ledger's state list and operations rules but is not written anywhere in the repo.
7. **Ledger schema change** (`actuals.source`) touches the shape the reader, OpenAPI and MCP (ord_000008) will share.
8. **G9 is a human gate** with three testers; the agent cannot satisfy it, and the order cannot be accepted until it is recorded.
9. **Dependency of `serve.mjs` on the built or tsx reader.** `bin/` is plain `.mjs`; importing the TypeScript `buildServer` needs `dist/` or `tsx`. `tsx` is already a dev dependency and `npm run tower` uses it, so `npm run serve` follows the same route; the packaged story is for a later order.
10. **Scope creep.** Edit-in-place, delete, cost corrections, bulk moves, MCP write tools and hosted writes are out; each is its own order (docs/surfaces.md keeps MCP writes until harness approvals exist).

## Questions for the maintainer

1. **Write surface:** approve D1 (opt-in `--write` plugin in `bin/`, same origin, read server unchanged)? Alternative is a second process on another port, which needs CORS and is not recommended.
2. **Token delivery:** URL fragment printed by the terminal (recommended), or a code the person types into the page?
3. **Local-user trust:** is "same OS user, loopback, session token, no accounts" acceptable for Commissioning, with real authentication deferred to the hosted first value journey?
4. **Rate limit and body size:** 30 writes a minute and 32 KiB fine?
5. **Transition table and override:** approve the table in D4, the explicit override with a written reason, and the stop-the-line rule on over-ceiling orders? Should `draft` to `ready` require anything (for example a plan file) or stay a plain move?
6. **Pack template:** add `factories/templates/context-pack/` (a new first-party template, reviewed as a template change), or use a built-in skeleton in the library?
7. **Split:** 007a library, write API, state moves, cost (no UI) then 007b UI forms and the usability gate? Recommended. If yes, I will create the two ledger lines and re-split the order file's gates (a human edit; I may not change the order file except via the ledger line and this plan).
8. **Approvals needed (nothing in `spec/`, `.github/` or policy):** the optional `actuals.source` field in `runtime/schemas/ledger.schema.json` (runtime-owned, flagged because three readers share it); the new `npm run serve` script in `package.json`; the new template folder if question 6 says yes. No new dependency and no new Action.
9. **G9:** who are the three testers, and may the order be accepted on the other gates with G9 recorded in a follow-up?
10. **Ledger placeholders:** price 20 and ceiling 15 stay unless you re-price after the split.

## Ledger

`ord_000007`: stays `draft` (needs your answers to questions 1 to 3, 5 and 7 first). On approval: `ready` (or two ready lines if split); `slaNote` updated to the plan reference and estimate; `actuals` stay `null` with `estimated: true`. `status` in the order file stays `quoted`.

## SPLIT AND DECISIONS (2026-11-29, maintainer)

Status change: the plan is approved with the split below. `ord_000007` is now 007a and `ready`; `ord_000014` (file `014-interface-write-forms.yaml`) is 007b and `draft`.

**Explicit decisions**
- Q1: approved, opt-in `--write` same-origin plugin in `bin/` (D1).
- Q2: token delivered through the URL fragment printed by the terminal.
- Q6: new first-party template `factories/templates/context-pack/` plus an exported substitution helper from `template.mjs`.
- Q7: SPLIT. 007a keeps id `ord_000007`: library, write API, state moves, cost recording, no UI; estimate 7.5, ceiling 8, price 10, SLA 120 hours. 007b is `ord_000014`: UI forms, accessibility, usability gate; estimate 6, ceiling 7, price 8, SLA 96 hours, `dependsOn: [ord_000007]`.

**Maintainer-approved defaults, still reviewed in the build PR**
- Q3: same-OS-user loopback session-token trust is acceptable for Commissioning; real authentication is deferred to the hosted journey.
- Q4: 30 writes per minute and 32 KiB body limit.
- Q5: transition table in D4, explicit override with a written reason, and the stop-the-line rule on over-ceiling orders approved; `draft` to `ready` is a plain move.
- Q8: optional `actuals.source` in `runtime/schemas/ledger.schema.json`, the `npm run serve` script and the new template folder are approved in principle and reviewed in the PR (no `spec/`, `.github/` or policy change; no new dependency or Action).
- Q10: price and ceiling re-quoted per split (above).

**Open item**
- Q9: the three testers for the human usability gate G9 are NOT decided. G9 belongs to 007b only (ord_000014); 007a has no G9. 007b must not start until Q9 is answered.

**Gate allocation**
- 007a: G1 to G7 and G10 at API level (slices S1, S2, S4 and tests; reader `source` field included).
- 007b: UI forms, G8 (accessibility, keyboard), G9 [H], UI-driven G1 to G3, G10 (slices S3, S5 UI part).

**Dependencies**: 007a keeps `[ord_000011, ord_000006]`, both accepted, so the semantics are unchanged. 007b depends on `ord_000007`. No other order lists ord_000007 in `dependsOn`, so none needs to change.

