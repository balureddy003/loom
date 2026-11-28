# Plan for ord_000003: Ship the local control tower prototype (the factory floor)

Planner output. Every number is an ESTIMATE unless marked measured. Nothing here was run or built. Order file: `003-local-control-tower-prototype.yaml`. Catalog item: implement-runtime-feature. Loop: build-feature. Written 2026-11-28.

## Verdict

Expected cost is about 17 units (plausible range 12 to 24) against the order ceiling of 15. The estimate exceeds the ceiling, so the ledger stays `draft` and this order is not marked `ready`. Re-scope options are in "Cost" below. Recommended: split into 003a (reader, API, schemas, data gap) and 003b (the floor and lists).

## Status checks

- WIP (operations.yaml): totalInProgressOrders 3, plan 2, build 2, openPrsPerWorkCenter 2. In progress today per ledger: ord_000001 only (1 of 3). Starting 003 makes 2 of 3. Within limits. Order 001's three branches (`order/ord_000001-examples`, `-instances`, `-release-notes`) are local only; `gh pr list` shows no open PRs for them (only a dependabot PR), so the per-work-center PR limit is not yet tested. Keep builder PRs for this order to 2 open at a time.
- Dependencies: ledger says `dependsOn: []`. See "Dependency note" below; it should be `[ord_000001]` (weak).
- Ceiling: order costCeiling 15 overrides the catalog ceiling 10 (ceilingRule). Price is 20, so the margin on paper is 5 only if cost stays at ceiling. Loop budget (build-feature maxCostUsd) caps each run, not the order.
- Stale text: the ledger `slaNote` for ord_000003 says "after ord_000002 accepted", but build-path.md moved 003 ahead of 002 (F4 depends on F1 only). Fix the slaNote when the ledger is next edited.
- Repo state: no `runtime/` folder; spec/validate.mjs and the Node toolchain exist on branch order/ord_000001-* (committed in this branch's history, so `package.json` here already has ajv, ajv-formats, yaml and `engines: node >=20`). Uncommitted today: `package.json` (test scripts added), `scripts/test-suite.sh`, `scripts/test/`. Expect a merge touch on `package.json`.
- Machine: Node v26.8.2 locally (measured); CI and `engines` should name an LTS.

## 1. Acceptance checks as runnable commands

Commands are proposed names; the builder creates them. Run from the repo root.

- [ ] C1 One command starts it. `npm run tower` starts the server on `127.0.0.1:4173` (default) against `factories/loom-core`, prints the URL, serves the UI. Check: test `npm test -w runtime -- floor-smoke`, which boots the server and asserts the 7 loom-core stations and 9 orders are returned. Manual: open the URL and see orders by station.
- [ ] C2 WIP breach is flagged. Fixture `runtime/test/fixtures/wip-breach/` has 3 orders at `build` (limit 2). Test asserts `/api/v1/floor` returns `station.over: true` and the UI test asserts the build cell has `.over`, a stop lamp with accessible name, and a visible text "3 of 2" (not colour alone).
- [ ] C3 Cost against ceiling from ledger actuals. Test compares `/api/v1/cost` to `orders/ledger.yaml` actuals and order `costCeiling` for every loom-core order; ord_000001 shows 8.5 of 10, `estimated: true`, level `warn` at 80 percent or more (prototype rule). UI test asserts the "(estimate)" label shows.
- [ ] C4 HTTP JSON API with response schemas. `npm run test:api -w runtime` validates every response of every route against `runtime/schemas/api/*.schema.json` using Ajv (draft 2020-12), and fails if a route has no schema. `GET /api/v1/openapi.json` returns an OpenAPI 3.1 document generated from those schemas. A test asserts the UI source imports nothing from `runtime/src/reader` (it reads only the API).
- [ ] C5 Local only, no writes. Three tests: (a) a read-only proof: hash the fixture tree before and after a full UI and API run and compare; POST, PUT, PATCH, DELETE return 405; (b) a lint rule (`no-restricted-imports` for `fs` write functions, `child_process`, `http.request`, `https`, `net.connect`) over `runtime/src` and `ui/src`; (c) Playwright records every request and asserts the host is `127.0.0.1` or `localhost` only. The server also rejects requests whose Host header is not local (DNS-rebinding guard). Also `npm test` passes.
- [ ] C6 Matches the approved prototype. Four sub-checks, see "Parity approach" below: data parity, structure parity, screenshot parity at two widths, and a written deviation list in the PR.
- [ ] C7 Phone width. Playwright at 390x844 and 360x740: no horizontal page scroll, the floor stacks top to bottom (prototype breakpoint 820px), tap targets are at least 24px (ux.md 8), no clipped text.
- [ ] C8 Keyboard. Playwright keyboard-only script: Tab reaches every order pallet and card, Enter opens the drawer, focus moves into the drawer, Escape closes it and returns focus to the opener, a visible focus ring in `--thread`. `@axe-core/playwright` reports zero serious or critical issues in both themes.
- [ ] C9 Reduced motion. Playwright `emulateMedia({ reducedMotion: 'reduce' })`: computed `animation-name` is `none` for `.belt.live`, `.pal.wait`; drawer transition duration is 0.
- [ ] C10 Template swap. See section 4. Test `template-swap`: with fixture factory B the floor changes; no station name from loom-core appears.
- [ ] C11 DoD (definition-of-done pack): evidence in PR, cost note filled, typecheck and lint pass, docs updated (`runtime/README.md`), no TODO without an issue, inspector verdict accept.

### Parity approach (C6)

The prototype is one HTML file with data inlined (`const D = {...}`), loads Google Fonts from the network, and hard-codes layout and words. Four checks, cheapest first:

1. Data parity. A fixture factory is the loom-core files plus the same annotations the Ruby generator holds (station, waitingFor, gateStatus, needsHuman, history), written into the fixture ledger. The test extracts `D` from `docs/prototype/control-tower.html` (regex on `var D=`) and asserts the API output matches on shared fields: stations and limits, each order's station and state, ceiling, actual, gate text and status, needsHuman. This proves the API can feed the picture. It is the strongest and cheapest check.
2. Structure parity. A Playwright script extracts a normalised signature from both pages: landmark and heading texts in order, the ordered list of station cells (id and name), pallet ids per cell, count of board columns and cards, KPI labels. Compare as JSON. The prototype side is loaded from `file://` with network blocked.
3. Screenshot parity. Playwright screenshots of the floor section and full page at 1180 and 390 px, fonts blocked on both sides so both use the same fallback stack, animations disabled. Compare with `pixelmatch` at a tolerance (propose 2 percent of pixels, to confirm). Baselines are generated from the prototype, so a diff means the real UI drifted. Expect a few listed deviations, not zero.
4. Deviation list in the PR. Known deviations to plan for: no Google Fonts request (vendor `@fontsource` files or system fonts, because C5 forbids non-local requests); the Replay and Sample run buttons (see section 7); the "Suggested next action" copy derived from data rather than hard-coded; "quality gate" tag derived from station gates, not the id `inspect`; wording moves from hard-coded to the view definition.

## 2. Architecture

```
plain files (factory.yaml, operations.yaml, views/floor.yaml, orders/*.yaml, ledger.yaml, context/*.md)
   -> reader (runtime/src/reader)       read-only, validates with spec schemas, never throws on one bad file
   -> API (runtime/src/api)             GET only, 127.0.0.1, /api/v1/*, response JSON Schemas, /openapi.json
   -> UI (ui/)                          static SPA, fetches /api/v1/* only
   -> later: MCP (ord_000008), mobile (same web app), CLI (ord_000002/006)
```

Routes (v1, all GET): `/factory`, `/floor` (stations resolved through the view definition, occupancy, limits, lamps, bins), `/orders`, `/orders/{id}`, `/cost`, `/wip`, `/context-packs`, `/needs`, `/health`, `/openapi.json`. Every datum that is not a plain file value carries `source: file | derived | annotation | unknown`, plus `asOf` and `estimated`. The honesty rules in factory-floor-twin.md are enforced by the schema: a field that is not known is `null` with `source: unknown`, never a guess. Order text is returned as data and rendered with `textContent`, never as HTML (surfaces.md MCP risk).

### Stack recommendations (all RECOMMENDATIONS to confirm; adopt-first rule, from general knowledge, versions not checked)

| Choice | Recommendation | Reason | Cheaper alternative |
|---|---|---|---|
| Language | TypeScript on Node, strict, ESM | ADR-1, engineering-conventions | none |
| Node target | `engines >=22`, CI on 22 and 24 | Node 20 reached end of life in April 2026 (general knowledge, verify); package.json today says >=20 | keep >=20, not advised |
| Server | Fastify | JSON-Schema-first routes, Ajv built in (already a dependency), schemas double as OpenAPI source, `inject()` for tests without sockets | Hono, or `node:http` with hand-rolled routing (fewer deps, more code) |
| Response description | JSON Schema 2020-12 files in `runtime/schemas/api/`, OpenAPI 3.1 generated (e.g. `@fastify/swagger`, verify 3.1 support) | surfaces.md picks OpenAPI 3.1 aligned with JSON Schema; types generated with `json-schema-to-typescript` (schema-first per conventions) | hand-written OpenAPI |
| UI framework | React 19 + Vite, plain CSS ported from the prototype (CSS variables as tokens), no Tailwind or shadcn in v1 | adopt-ext-diff names React and Vite; ord_000007 will want schema-driven forms (JSON Forms or similar) which are React-first; prototype CSS is about 140 lines and already approved, so porting it is cheaper and closer than re-deriving it in Tailwind | Preact or Lit with the same CSS: smaller, cheaper by about 1 unit, weaker fit for ord_000007 |
| Data fetching | TanStack Query | adopt-ext-diff; later write path needs invalidation | `fetch` and `useEffect` |
| Floor drawing | Plain CSS flex (as prototype), no React Flow in v1 | the line is linear; React Flow is for branching routes later | React Flow when routing branches are drawn |
| Build | Vite; server serves `ui/dist` as static files in production mode; `vite dev` proxies `/api` in development | standard | none |
| Unit and API tests | Vitest | TypeScript native, fast, works with Fastify `inject` | `node:test` |
| Browser tests | Playwright (chromium) with `@axe-core/playwright` and `pixelmatch` | keyboard, viewport, reduced motion, request interception and screenshots in one tool | Cypress |
| Lint and types | ESLint with `typescript-eslint`, `tsc --noEmit` | DoD: typecheck and lint | Biome |
| Fonts | `@fontsource/*` bundled locally | no network beyond localhost | system fonts only |

Licence check (adopt-ext-diff): all of the above are MIT or Apache-2.0 per general knowledge; the builder must confirm each before adding it.

## 3. The data gap

The prototype used annotations that no file holds: what an order waits for, per-gate status, needs-human items, and replay history. Also the station of an in-progress order: ledger `state` has no station, and ord_000001 is `in-progress` but really sits at Release.

Proposal (recommended default: Option 1):

- Option 1, new OPTIONAL fields on `x-OrderLedger` entries (hand-written today by the planner or maintainer, later written by `loom order` and the write path):
  `station` (current station id), `waitingFor` (a human role or `null`), `summary` (one sentence), `gates` (a list of `{ index, status: open|met|failed, evidence }`, evidence a file path or PR reference), `needsHuman` (list of `{ what, why }`), `history` (list of `{ at, station, event, costUnits, estimated, flash?, hold? }`, optional and for replay only).
  Why: no new files, no spec/ write, the ledger is already the status sidecar, and `orders/` is in planner scope. It is backward compatible: absent fields stay absent.
- Derivation when a field is absent (labelled `source: derived`): station from a `stateToStation` map in the view definition (`draft` and `ready` to the inbox; `in-progress` to build; `in-inspection` to inspect; `accepted` to the done bin; today's prototype map); gate status `open` for every gate with `source: derived`; no waitingFor, no needsHuman, no history. The UI shows "not recorded" for missing items and never fills them in.
- Option 2 (not recommended for v1): parse the PR hand-off notes (`001-pr-*-handoff.md`). Brittle free text, invents structure.
- Option 3 (later): an append-only event log (backlog LOOM-015, CostEvent records) replaces `history`, `gates` and cost actuals. Replay and what-if wait for it.

Schema and RFC implications:
- `x-OrderLedger` has no schema, and the validator skips `x-` kinds. To avoid a spec/ write, v1 ships a runtime-owned schema `runtime/schemas/ledger.schema.json` and the reader validates the ledger against it, reporting problems as API warnings rather than failing.
- Human/spec-author follow-up (not in this order): an RFC to promote `x-OrderLedger` (and the view definition) into `spec/`, tied to the unresolved extension convention (ord_000001 decision 5) and to ord_000009. Any write under spec/ needs human approval.
- To make the data parity test honest, the loom-core ledger needs the same annotations, added by the maintainer or planner (ledger is in orders/). Until then, the fixture copy carries them and the real loom-core floor shows ord_000001 at Build with "derived" labels. The plan flags this as a visible gap, not a bug.
- Per-gate status needs a stable key. Order gates are free-text strings; Option 1 keys by array index, which breaks if gates are reordered. Mitigation: test that `gates[].index` is within range and warn on mismatch. A text hash is the alternative; recommend index for v1.

## 4. Template-based design

- The floor draws stations, workers, work-center kind (agent or human), routing order and gates from `factory.yaml`; WIP limits and lifecycle from `operations.yaml`. No station id, name or count appears in UI code.
- A minimal view definition, `factories/loom-core/views/floor.yaml`, `kind: x-ViewDefinition` (a sidecar like the others, skipped by the validator, validated by `runtime/schemas/view.schema.json`). Contents (target 25 lines): `layout: line` (stations in `factory.yaml` order), `bins: { inbox: { label, states: [draft, ready] }, done: { label, states: [accepted] } }`, `stateToStation`, `thresholds: { costWarnAt: 0.8 }`, `stationBadges` (which station gets the "quality gate" tag: default any station whose gates include `acceptance-test`), `modes: { now: true, replay: auto, sample: false, whatIf: false }`, and the KPI list. If the file is absent the reader uses built-in defaults, so any factory renders.
- Only `layout: line` ships. Non-linear routing (plan to design or build, inspect back to build) is shown in the drawer as text; drawing branches is a later order (React Flow).
- Template-swap test (C10): a second fixture, `runtime/test/fixtures/factory-b/` (3 stations of different names, 1 human and 2 agents, different limits, different state map). Assert via API and DOM: 3 cells in the new order, new names and limits, no loom-core station name present, WIP breach flagged against the new limits. A second assertion: renaming a station in fixture B changes the floor with no code change.
- Relation to ord_000009: the view definition here is a deliberate minimal precursor. 009 decides whether view templates are separate kinds or sections of the Factory Template (templates-framework open decision 3). Keep the file small so migration is cheap.

## 5. File-by-file change list

Folder layout (recommended): two npm workspaces, `runtime/` (reader and API, TypeScript) and `ui/` (Vite and React). `runtime/` is the folder named in engineering-conventions; `ui/` stays separate so the API package has no browser dependencies and ord_000008 (MCP) can import `runtime` without React.

Relation to order 002 and the future `loom` CLI: 003 runs before 002 (build-path F4 before F2), so 003 creates the `runtime/` package skeleton with only what it needs (package.json, tsconfig, eslint, vitest, `src/reader`, `src/api`, `src/bin/tower.ts`). Order 002 then adds the `loom` CLI framework and `loom validate` on top of the same package and reuses `src/reader` instead of writing a second one (surfaces.md risk "duplicated state reading"). `loom tower` becomes an alias for `npm run tower` when 002 lands. Order 002's plan must be revisited: its gate "runtime/ is a TypeScript package" is partly satisfied by 003's skeleton.

New under `runtime/` (builder, build-feature loop):
- `package.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `README.md` (install, run, routes, read-only guarantees, deviations)
- `src/reader/` : `load-factory.ts`, `load-orders.ts`, `load-ledger.ts`, `load-packs.ts`, `view.ts` (defaults and resolve), `validate.ts` (Ajv against `spec/schemas/*.schema.json`, same setup as spec/validate.mjs, copied not imported because that file is a script), `derive.ts` (station, lamps, WIP, cost levels), `index.ts`. Pure functions of a root path; no network, no fs writes.
- `src/api/` : `server.ts` (Fastify, bind 127.0.0.1, Host check, GET only, static serving), `routes/*.ts`, `openapi.ts`
- `src/bin/tower.ts` (`--root`, `--factory`, `--port`, `--open` off by default)
- `schemas/api/*.schema.json` (one per response), `schemas/ledger.schema.json`, `schemas/view.schema.json`
- `src/generated/` types from schemas (checked in or generated in `prebuild`; recommend generated, gitignored, with a test that fails if stale)
- `test/` unit and API tests, `test/fixtures/{loom-core-annotated,wip-breach,factory-b,broken-order}/`

New under `ui/` (builder): `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/api/client.ts` (typed from the same schemas), `src/tokens.css` (ported prototype variables, light and dark), `src/components/` (`Header`, `Kpis`, `NeedsYou`, `Floor`, `Cell`, `Pallet`, `Board`, `CostBars`, `PackList`, `OrderDrawer`), `src/a11y/` (focus trap, live region), `e2e/` (Playwright specs: floor, drawer, keyboard, phone, reduced-motion, parity, no-network, template-swap), `e2e/baseline/` screenshots.

New under `factories/loom-core/` (planner or maintainer; `orders/` and `views/` are not under spec/ or policy/, but `views/` is a new folder, confirm write scope in harness): `views/floor.yaml`. Optional annotation fields in `orders/ledger.yaml` for ord_000001 and ord_000005 (maintainer decision, section 3).

Edited: root `package.json` (add `workspaces`, scripts `tower`, `test:tower`; merge with the uncommitted test-script change), `.gitignore` (`node_modules/`, `ui/dist`, `runtime/dist`, `runtime/src/generated` if gitignored), `docs/build-path.md` (state of F4), `docs/prototype/README` note freezing the prototype (optional). No edits to `spec/`, `policy/`, `.github/`, `.claude/`, `CLAUDE.md`.

Human-owned (agents cannot): a CI job for `npm ci && npm test -w runtime && npm run test:e2e -w ui` with `setup-node` (workflow edit; the builder writes the diff to `docs/releases/ci-tower.diff` as in order 001); Playwright browser install in CI.

## 6. Cost (ESTIMATE, one calibration point)

Calibration: order 001 cost about 8.5 units across 4 iterations (ledger, estimated, not measured). It produced 32 or more small JSON fixtures, a 227-line validator, release notes and 3 PRs. Order 003 is larger and different in kind: two packages, an API with a dozen schemas, a UI with about 10 components, and browser tests. Because the UI is visual, expect more iterations to tune against screenshots. I judge it about 2 times order 001. With a single calibration point and a different kind of work, uncertainty is high: plausible range 12 to 24 units, and I could be wrong about the conversion (1 unit approximates 1 USD, uncalibrated).

| PR | Scope | Estimate (units) |
|---|---|---|
| plan | this plan, reading about 20 files | 0.7 |
| A | runtime skeleton, reader, view and ledger schemas, API with response schemas, OpenAPI, fixtures, read-only and local-only tests, `npm run tower`, README | 5.0 |
| B | `ui/` scaffold, tokens, floor and cells and pallets from the API, header, KPIs, WIP breach flag, data parity test, template-swap test | 4.5 |
| C | order drawer, board, cost bars, context quality, needs-you, empty states, structure parity | 3.5 |
| D | keyboard, phone, reduced-motion, axe, screenshot parity, deviation list, docs, CI diff file | 3.0 |
| Sum | | 16.7 |
| Rework contingency (order 001 needed 1 rejection in 3 PRs) | one extra iteration | 1.5 |
| Expected total | | about 17 to 18 |

Verdict: about 17 expected against a ceiling of 15 is roughly 115 percent. It exceeds the ceiling. Stop-the-line fires at 1.0x actual, so the order would stop around PR D. Do not mark `ready`.

Loop budget: build-feature caps one run, not the order. Four PRs means at least four runs; each should stay under its cap.

### Re-scope options (maintainer to choose)

1. Recommended: split into two orders, each under 15 on its own. 003a "Read-only API and reader on plain files" (PR A plus the data-gap schemas and fixtures): about 6 expected. 003b "Floor and lists from the API" (PRs B, C, D): about 11 expected. Total is the same (17) but each has its own ceiling, inspection and stop-the-line; ord_000008 (MCP) could depend on 003a only, which unblocks it earlier. Needs two order files and ledger rows; the planner can draft them on request.
2. Trim inside one order: drop the Orders by station board (the floor already shows stations; list view moves to 003b), drop the context-quality panel, drop the theme toggle. Saves about 2 units, so about 15, which leaves no margin. Not advised.
3. Cheaper UI stack: Preact or Lit with the ported CSS saves about 1 unit but weakens the later write path. Not advised alone.
4. Raise the ceiling to 20 (equal to the price of 20, zero margin). Maintainer's call; not advised before ord_000001 actuals are firm.

## 7. Risks and open questions with recommended defaults

Questions (approve in one pass; each default is my recommendation):

1. UI framework: React 19 + Vite + plain ported CSS (TanStack Query). Default: yes. Alternative Preact.
2. Where the code lives: `runtime/` (reader and API) plus `ui/`, as npm workspaces. Default: yes.
3. Replay and what-if in v1: Now mode only. What-if stays a disabled control with the reason text (as in the prototype). Replay and Sample run are not built in v1; if an order has `history` it appears as a static timeline in the drawer, labelled estimate. The animated replay and the labelled sample run become a follow-up order that needs the event log (LOOM-015). Listed as a deviation. Default: yes.
4. Data gap approach: Option 1, optional fields on `x-OrderLedger`, runtime-owned schema, derivation labelled `derived`, RFC to promote later. Default: yes. Also: may the planner add the annotations for ord_000001 and ord_000005 to the real ledger? Default: yes, maintainer reviews.
5. Node LTS target: `engines >=22`, CI on 22 and 24. Default: yes, verify the support dates.
6. MCP and mobile reuse: the API and its schemas are the single contract. MCP (ord_000008) imports the reader or calls the API and reuses the response schemas; mobile is this same responsive app, no native app. v1 adds no auth because it binds to localhost only. Default: yes.
7. Prototype generator and the real UI: freeze `scripts/build-control-tower-prototype.rb` and `docs/prototype/control-tower.html` as the design reference and the parity baseline. The real UI does not use or extend them. The generator is Ruby, outside the Node toolchain, and must not enter CI. Retire it (delete the script, keep the HTML) once ord_000003 is accepted. Default: yes.
8. Port, name and command: `npm run tower`, port 4173, later `loom tower`. Default: yes.
9. Screenshot tolerance 2 percent and baselines taken from the prototype. Default: yes, adjust after the first run.
10. View definition as a sidecar kind `x-ViewDefinition` in `factories/<id>/views/floor.yaml`. Default: yes; ord_000009 may move it.
11. Split into 003a and 003b (re-scope option 1). Default: yes.

Risks:
- Cost over ceiling (above). The largest risk.
- Parity is judged on a prototype that embeds a snapshot and Google Fonts; the baseline must be built with network blocked or screenshots will differ by font. Mitigated in C6.
- Data gap shows real loom-core as less informative than the prototype (no waitingFor, no history) until annotations are added; reviewers may read that as a regression. Mitigated by section 3 and the deviation list.
- Gate status keyed by index is fragile.
- Conflict with order 002: both want to create `runtime/`. Decide that 003 owns the skeleton now and revisit 002's plan.
- Extension convention is still unresolved (x- key vs x- kind vs sidecar); the new sidecar kinds (`x-ViewDefinition`, extended `x-OrderLedger`) add to the pile. Documented, not resolved.
- Untrusted text: order titles and outcomes from files render in a local page. Render as text only; test with an order whose title contains `<script>` and an instruction.
- Local-server risks: DNS rebinding and other local pages calling the API. Mitigated by 127.0.0.1 binding, Host header check, GET only, no CORS headers.
- New dependencies are an "ask" in the harness; about 15 packages across both workspaces. The maintainer approves one list up front.
- Playwright in CI adds minutes and a browser download; the screenshot test may be flaky across OSes. Recommend generating baselines on one OS and running screenshot parity locally only, with the structure and data checks in CI.
- The uncommitted `package.json` change on this branch.

## 8. What needs a human

- Approve the open questions above and choose a re-scope option (the order cannot be `ready` until it is under 15 or the ceiling is changed).
- Any write under `spec/` (none planned now) and any RFC to promote the ledger and view definition (human-review-spec).
- The CI job: agents cannot edit workflows, so the maintainer applies a diff; the Playwright install and screenshot policy are the maintainer's call. Also any policy change (`policy/`), none planned.
- Approve the new dependency list, merge, and push (git push is denied for agents).
- Merge order 001 first (see below), and set an Anthropic spend limit before the first run (order 001 plan advice: under the weekly capacity, estimate 100 units per week, uncalibrated).
- Buyer sign-off (`buyerSignoff: true`): the maintainer compares the running floor to the prototype and signs off the deviation list.

## 9. Dependency note

Ledger `dependsOn: []`. My view: it should start after ord_000001 is merged, and the ledger should say `dependsOn: [ord_000001]`, but the dependency is weak.
- Real reasons: the Node toolchain (`package.json`, ajv, yaml, `engines`), the CI `setup-node` and `npm ci` pattern the maintainer applies with order 001's CI diff, and the 8 schemas with examples used for fixtures. Without a merge, 003's PRs would stack on unmerged branches.
- Not a reason: 003 imports no code from `spec/validate.mjs` (it is a script); it copies the Ajv setup.
- It does not need ord_000002 (ledger slaNote text is stale). The order 002 plan must change because 003 now creates `runtime/`.
- Plan-stage work (this plan, the fixtures design, schema drafting) can proceed now without a merge. Build PR A should wait for the merge, or branch from the order 001 branch and rebase after the merge (maintainer choice).

## Ledger

Not changed. ord_000003 stays `draft` because the estimate (about 17) exceeds the ceiling (15). I did not edit `dependsOn` or `slaNote` either; the proposed fixes are in the Status checks and Dependency note.

## Addendum: fully animated interface (2026-11-28)

The maintainer requires a fully animated interface. The motion language is in [docs/experience/motion.md](../../../docs/experience/motion.md), and the prototype now implements it: entrance choreography, state-driven lamps, a three-level motion setting, a replay of order 1 and a labelled simulated live feed with real station limits.

Effect on this plan (all ESTIMATES):

- Scope grows: an event-diff engine (poll, diff, animate), the motion setting, tests that Off and reduced motion stop all animation, and keeping text equivalents. I estimate about 2 to 3 more units, so the order is about 19 to 21 against the ceiling of 15.
- The recommendation to split stands and is stronger: 003a (reader, API, schemas) and 003b (floor, drawer, accessibility, motion). Put the motion work in 003b, and re-quote both.
- Open question 3 changes: replay and the sample run are no longer deferred as a deviation from the prototype. Replay needs recorded history, which comes from the new optional `history` ledger field. The simulated feed stays a labelled demo, off by default.
- Motion in v1 is driven by real state changes between API responses. There is no event log yet, so replay covers only orders that have recorded history.
- Ledger: `dependsOn` is now `[ord_000001]` and the stale `slaNote` is corrected, as the plan suggested. The state stays `draft` because the estimate is over the ceiling.

## Split into 003a and 003b (2026-11-28)

The maintainer approved the planner's recommendation to split. Mapping of this plan onto the two orders:

| Order | Scope | Plan PRs | Estimate (ESTIMATE) | New ceiling |
|---|---|---|---|---|
| ord_000003 (003a) | Reader, local API, response schemas, fixtures, read-only and local-only proofs | PR A | about 6 (PR A about 5, plus a share of planning) | 8 |
| ord_000011 (003b) | Factory floor, order drawer and lists, full motion, accessibility, parity with the prototype, docs and CI diff | PRs B, C and D, plus the motion addendum | about 14 to 16 | 16 |

- The two orders together are quoted at 24 units of ceiling, up from the single 15. The scope grew with the animation requirement, and the single estimate was already over the old ceiling.
- Order 003 (003a) is `ready`: its estimate is under its ceiling, and the PR A detail above is its plan. It should start after order 001 is merged.
- Order 010 (003b) stays `draft` and should be re-planned after 003a, because its plan depends on the real API contract. The acceptance checks for the floor, drawer, motion, accessibility and parity moved to its order file.
- Order 007 (the interface write path) now depends on order 010 instead of 003.
- The MCP server order (008) still depends on 003, because it reuses the reader.
