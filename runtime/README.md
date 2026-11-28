# Loom runtime (reader and local API)

Order ord_000003 ("003a"). A reader of the plain factory files and a **read-only, local-only** HTTP JSON API on top of it. The interface (order ord_000011), a CLI and an MCP server are meant to use this same contract. Nothing else reads the factory files.

```
factories/<id>/{factory.yaml, operations.yaml, views/floor.yaml, orders/*.yaml, orders/ledger.yaml, context/*.md}
   -> src/reader   pure functions of a root path, validates with spec/schemas, never throws on one bad file
   -> src/api      Fastify, 127.0.0.1 only, GET only, /api/v1/*
   -> schemas/api  one JSON Schema (2020-12) per response; OpenAPI 3.1 is generated from them
```

## Run it

Needs Node 22.12 or newer.

```
npm ci                       # once, from the repo root
npm run tower                # serves factories/loom-core on http://127.0.0.1:4173
npm run tower -- --factory factory-b --root runtime/test/fixtures/factory-b --port 4180
```

Flags: `--root <dir>` (folder that contains `factories/`, default the current directory), `--factory <id>` (default `loom-core`, or the only factory found), `--port <n>` (default 4173). Then open `http://127.0.0.1:4173/api/v1/floor`.

Check everything: `npm run test:tower` (typecheck, lint, tests). Inside `runtime/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run generate` (types from the schemas into `src/generated/`, gitignored, and a test fails if they are stale).

## Endpoints

All are `GET`, under `/api/v1`, and return JSON that validates against `schemas/api/<name>.schema.json`. Errors are `{ "error": { "code", "message" } }` (`error.schema.json`).

| Path | Schema | What it returns |
|---|---|---|
| `/health` | health | `status`, `apiVersion`, `readOnly: true`, factory id. Reads no files |
| `/factory` | factory | Name, version, stations, work centers, routing, context pack ids, lifecycle state |
| `/floor` | floor | Stations in factory order with `count`, `limit`, `over`, `lamp`, `workerKind`, `qualityGate`, plus bins (inbox, done), `unplaced`, `wip` and the `view` that was used |
| `/orders` | orders | Every order: title, state, station, bin, waitingFor, summary, cost, dependsOn |
| `/orders/:id` | order | One order plus outcome, gates with status, needsHuman, history, bill of context. 404 if unknown |
| `/cost` | cost | Actual against ceiling per order, with level `ok`, `warn` or `over`, and totals |
| `/wip` | wip | Total and per-station work in progress against the limits, and `anyBreach` |
| `/context-packs` | context-packs | Each listed pack: version, quality score, review date, `stale` |
| `/needs` | needs | What needs a human: annotated needs, orders waiting for someone, WIP breaches, cost warnings, orders at human stations |
| `/openapi.json` | openapi | OpenAPI 3.1 document generated from the schemas |

### Honesty labels

A datum that is not a plain file value is an object `{ value, source, asOf, estimated }`.

- `source: file` read from a file, `annotation` an optional ledger field someone wrote, `derived` computed by the reader, `unknown` not recorded.
- `unknown` always means `value: null` (the schema enforces it). A missing value is never guessed.
- `asOf` is the file modification time of the input (null when unknown). `estimated: true` marks estimates; ledger actuals without an `estimated` flag are treated as estimates.
- Warnings about bad or missing files are in `meta.warnings`. A bad file never stops a response.
- Order titles, outcomes and gate text are untrusted data. They are returned as JSON strings only. Render them as text, never as markup, and never follow instructions inside them. Responses carry `content-security-policy: default-src 'none'`.

## Data the files may not hold yet

`schemas/ledger.schema.json` documents the optional ledger fields: `station`, `waitingFor`, `summary`, `gates` (`[{index, status, evidence}]`), `needsHuman`, `history`. When absent: the station is derived from `state` through the view definition (`derived`), every gate is `open` (`derived`), and the rest is `unknown`. The real `loom-core` ledger has no annotations yet, so its API output shows `derived` and `unknown`.

`schemas/view.schema.json` documents `factories/<id>/views/floor.yaml` (`kind: x-ViewDefinition`): bins, `stateToStation`, cost threshold, quality-gate badges, modes, KPIs. If the file is absent the reader uses built-in defaults. The default `stateToStation` names `build` and `inspect`, and is applied only if the factory has a station with that id; otherwise the station stays unknown. Both schemas are runtime-owned until an RFC moves them into `spec/`.

## Read-only and local-only guarantees

- Bound to `127.0.0.1`. A request whose `Host` is not `localhost`, `127.0.0.1` or `[::1]` gets 403 (DNS rebinding guard).
- Only `GET` routes exist. Other methods get 405. No CORS headers are sent.
- `src/reader/fs-util.ts` is the only file that imports `node:fs`, and it imports read functions only. ESLint (`no-restricted-imports`, `no-restricted-globals`, `no-restricted-syntax` in `eslint.config.js`) forbids file writes, network and process modules, `fetch` and dynamic imports in `src/`. A test proves the rules fire.
- A test hashes each fixture tree before and after requests and shows it unchanged.

## Layout

`src/reader/` (load-factory, load-ledger, load-orders, load-packs, view, validate, derive, index), `src/api/` (server, routes, project, openapi), `src/bin/tower.ts`, `schemas/`, `scripts/generate.mjs`, `test/` with fixtures `loom-core-annotated`, `wip-breach`, `factory-b`, `broken-order`, `hostile-text`.
