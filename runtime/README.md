# Loom runtime (`loom-factory`)

**Install and use:** `npm i loom-factory`, then `npx loom init . --id my-factory`. The step-by-step guide is [docs/quickstart.md](https://github.com/balureddy003/loom/blob/main/docs/quickstart.md). This is a pre-alpha technical preview; cost figures are estimates. The rest of this page is for people working on the runtime itself.

## Reader and local API

Order ord_000003 ("003a"). A reader of the plain factory files and a **read-only, local-only** HTTP JSON API on top of it. The interface (order ord_000011), a CLI and an MCP server are meant to use this same contract. Nothing else reads the factory files.

```
factories/<id>/{factory.yaml, operations.yaml, views/floor.yaml, orders/*.yaml, orders/ledger.yaml, context/index.yaml, context/*.md}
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

Flags: `--root <dir>` (folder that contains `factories/`, default the current directory), `--factory <id>` (default `loom-core`, or the only factory found), `--port <n>` (default 4173). Then open `http://127.0.0.1:4173/api/v1/floor` for the JSON, or `http://127.0.0.1:4173/ui/` for the interface. `npm run tower` builds the interface first (`tsc -p web/tsconfig.json`, about a second) and serves it from the same process and port.

Check everything: `npm run test:tower` (typecheck, lint, tests). The interface tests drive a real headless Chromium: run `npx playwright install chromium` once, or set `PLAYWRIGHT_CHROMIUM` to an existing binary. Inside `runtime/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run generate` (types from the schemas into `src/generated/`, gitignored, and a test fails if they are stale).

## The command line

```
npm run loom -- validate factories/loom-core     # this repository's factory
npm run loom -- validate .                       # everything under the current directory
npm run loom -- help
```

`loom validate <path>` is a front door over `spec/validate.mjs --instances`: one validator, not two. It compiles every schema and its embedded examples, then checks every factory, order, ledger and context file under the path against the schema for its `kind`. Exit codes: **0** all valid, **1** validation failed (the output names the file and each failing field), **2** bad usage.

### Protected files during a run

`loom run` fingerprints a protected list before the run and diffs it after. If any entry changed, the run fails with the files named and the order stops. The defaults are `.git/hooks`, `.git/config`, `.claude/`, `.mcp.json`, `.vscode/tasks.json`, the common shell startup files, the interpreter names at the project root (`node`, `python`, `bash`, ...) and `.venv/bin` / `venv/bin`. Set `LOOM_PROTECTED_PATHS` to a comma- or newline-separated list to replace the defaults; an empty value means check nothing. The engine also refuses an order or ledger file that does not match its JSON Schema before it uses it.

The list also contains the Loom gate definitions (`factories/loom-core/policy/gates.yaml`), the gate fixtures, the gate verifier and the gate test. Those are runtime-owned even if a future policy accidentally allows a write to `runtime/`.

### Prove a gate can fail (order ord_000025)

A gate that cannot fail is not a gate. `loom gates prove` reads every id in `factories/<factory>/policy/gates.yaml`, creates a clean detached worktree at `--ref` (default `HEAD`), and runs each gate against a committed seeded defect. It also runs the clean checkout first for command and in-code checks. A gate that passes its defect, a missing verifier, or a failing clean baseline makes the command exit 1.

```
npm run loom -- gates prove --ref HEAD
npm run loom -- gates prove --held-out /path/to/ci-only-cases
npm run loom -- gates prove --keep                 # print the clean checkout path, do not delete it
```

The fixture-backed gates are `acceptance-test`, `cost-note`, `human-review-spec` and `human-review-policy`; they are **simulated** where the production mechanism is a person, a PR body or GitHub branch protection. `wip-limit` runs the real ledger checker in the clean checkout. Their fixtures prove the local rule the runtime can check; GitHub review and branch protection remain authoritative. `docs-lint` is checked against a fixture tree because the repository already has non-blocking docs-lint debt. The output labels fixture-backed gates instead of implying that a local JSON file can approve a PR.

`--held-out <dir>` takes the same layout as `runtime/test/fixtures/gates/` (`<gate>/bad`, and `good` for fixture-backed gates) from outside the repository. A CI job can point it at a checkout or artifact the acting agent cannot read. A public repository cannot hide a committed case from an agent that can read the repository, so a local run says `held-out: none configured` rather than pretending it ran one.

`loom gates lint-diff --base <ref>` rejects a diff that removes a test assertion, adds a `skip`/`only` marker, updates a snapshot, deletes a test, or edits a protected gate file. It can also read `--diff-file <file>` for a saved diff. Exit codes: **0** no weakening finding, **1** finding, **2** bad usage or git error. The verdict is the command exit code; the runner does not read an agent-reported result.

### Regression-test the harness (order ord_000026)

`loom eval run` is a thin deterministic eval over `runtime/test/eval/cases.yaml`. It runs each case twice by default, compares the recorded decision with `runtime/test/eval/baseline.ndjson`, prints one NDJSON row per repeat and a summary, and exits 1 on any mismatch, naming each failing case.

```bash
npm run loom -- eval run
npm run loom -- eval run --repeat 3
npm run loom -- eval run --update-baseline   # explicit; review the baseline diff
npm run loom -- eval run --policy /tmp/flipped-harness.yaml
```

The deterministic cases cover Cedar allow, deny and ask decisions; gate verdicts on the seeded fixtures; loop stop, accepted, exhausted and failed states; and CostEvent shape. They assert decisions, not prose. `--policy` overrides the policy for every Cedar case, which is how the test proves that one flipped decision fails the baseline and names `cedar-allow-docs-write`.

Results are NDJSON and credential-shaped keys are redacted. The baseline is a committed file, not a protected one: an agent can edit it, so a human must review baseline changes in the PR. No LLM judge and no promptfoo dependency are used in this order; a fuzzy judge should stay advisory and behind a flag until calibrated.

The proposed `eval` gate for `factories/loom-core/policy/gates.yaml` is drafted in `factories/loom-core/orders/026-plan.md` and is **not applied**; policy changes need human approval.

### Context Pack hygiene (order ord_000030)

`loom context` reads the index and the packs; it never writes either. The spec and the operating guide are in [docs/context-packs.md](../docs/context-packs.md).

```bash
npm run loom -- context check --require-index
npm run loom -- context check --now 2027-03-01T00:00:00Z --json
npm run loom -- context lint --base origin/main
npm run loom -- context ablate --pack product-context
```

- `check` validates `context/index.yaml` and all five packs: sorted unique ids, versions, owner, sources, `expiresAt >= reviewBy`, and a stale pack past `reviewBy` or the derived `freshness.reviewedAt + maxAgeDays`. It also compares every order `billOfContext` with the index and rejects the same source marked `public` and `internal` across packs. Exit 0 pass, 1 problem, 2 bad usage. `--json` is stable; `--now` makes a test deterministic. A missing index is a warning unless `--require-index` is set (CI sets it).
- `lint` checks only packs changed from `--base` (or a saved `--diff-file`): owner, `reviewBy`, provenance, sources, one H1, unique headings, 400 non-empty body lines (warning over 250) and secret patterns. It never edits the pack.
- `ablate` removes one body line at a time in a temp copy and runs only the `context` eval cases. It prints `effect`, `inert` or `UNMEASURED`; it is advisory and writes only to the temp directory. The new `context` case kind asserts exact pack lines, not an LLM judgment.

The check is structural only. It does not claim to find contradictions in prose, and `UNMEASURED` is never a pass. `loom order new` warns when the index is absent and refuses a bill entry missing from the index or carrying a different version.
### Sandboxing

`loom run ... --executor claude-code --sandbox` opts into Claude Code's built-in Bash sandbox using the harness policy's sandbox block. It refuses native Windows and a policy that cannot be sandboxed. The container profile in [`sandbox/README.md`](sandbox/README.md) runs the whole harness with the workspace mounted and no egress by default. Read [docs/sandboxing.md](../docs/sandboxing.md) for what each layer does and does not cover.

### Create a workspace and orders (order ord_000006)

```
loom init ./my-project --id my-factory        # writes ./my-project/.loom/factories/my-factory/ from manual-lite
loom validate ./my-project/.loom              # accepts it
cd ./my-project
loom order new --title "Add login" --outcome "Users can sign in" --gate "tests pass" --gate "lint clean" --ceiling 5 --price 8
loom order list
loom order show ord_000001
npm run tower -- --root ./my-project/.loom --factory my-factory   # the control tower reads the same files
```

- `loom init [dir] [--id <factory-id>] [--name <text>] [--template <name>]` scaffolds `<dir>/.loom/factories/<id>/` (default dir `.`, id `my-factory`, template `manual-lite`). It refuses any existing `.loom`, even an empty one, and writes nothing in that case.
- `loom order new --title --outcome --gate (repeat) --ceiling --price [--currency XXX] [--depends-on ord_...] [--catalog-item] [--loop] [--context <pack>]...` reads `context/index.yaml` first (warns if absent), refuses a bill entry missing from the index or with a different version, then writes `orders/<number>-<slug>.yaml` (status `quoted`) and adds a ledger entry (state `draft`, actuals not recorded, estimated). The id is the highest on the ledger or on disk plus one. It never overwrites, validates the order against `spec/schemas/outcome-order.schema.json` before writing, and on invalid input exits 1 with a plain-words message and writes nothing.
- `loom order list [--json]` prints id, state and cost against ceiling, for example `ord_000001  draft          not recorded / 5  Add login`. A missing cost is shown as "not recorded"; an order over its ceiling is marked `OVER CEILING`.
- `loom order show <id> [--json]` prints the outcome, state, dependencies, price, ceiling, bill of context and every acceptance check.
- `loom audit verify [path]` checks every `audit/**/*.ndjson` and `*.jsonl` chain and run/journal snapshot under a workspace, factory folder, `audit/` folder or one file. It prints the first `file:line: reason` for a broken link and exits 0 (valid or legacy warnings), 1 (broken or no audit files), or 2 (no such path). Tail truncation needs a signed checkpoint and a receipt that names it. See [docs/audit-records.md](../docs/audit-records.md).
- `loom state <order> accepted --receipt-key <file>` also emits a signed in-toto Statement in a DSSE envelope under `audit/receipts/`, plus a signed `audit/checkpoints/<head>.checkpoint.json`. Without a key it writes an unsigned Statement and warns; the legacy `receipts.ndjson` line is always unchanged. See [docs/receipts.md](../docs/receipts.md).
- `loom receipt keygen --out <file> --repo <dir>` writes an Ed25519 PKCS#8 key with mode `0600` outside the repo. `loom receipt sign <statement> --key <file> --out <envelope>` signs one. `loom receipt verify <envelope> --trust <file> --repo <dir> [--audit <file>] [--checkpoint <file>]` verifies offline and exits 0/1/2. `list` and `show` label legacy or unsigned records; they never call one verified.
- `loom run` reserves an estimate before each agent phase, refuses the call if spent + held + estimate would exceed the order ceiling, and writes one `reserved` and one `settled` `CostEvent` to `audit/cost-events.ndjson` (chain-verified by `loom audit verify`). The iteration limit, wall clock and a repeated failing assertion stop by design with exit 3 and write a redacted `x-ExceptionCard` next to the order. See [docs/audit-records.md](../docs/audit-records.md).
- `loom run` also writes `audit/journal/<order>/steps.jsonl` (intent before every agent call, result after it, hash-chained) and `snapshot.json` (the xstate snapshot). `loom resume <order> --executor ...` replays completed steps without calling the agent or charging again and continues at the first step with no result. If a step has an intent but no result, the agent may have run and its output was lost: `loom resume` stops with `resume-unsafe`, writes a card and does not re-run it. Pass the same executor options as the original run. See [docs/audit-records.md](../docs/audit-records.md).
- The order commands take `--root <dir>` (the folder that holds `factories/`, default `./.loom`) and `--factory <id>` (default: the only factory found). Exit codes: 0 done, 1 refused (nothing written), 2 bad usage.

The code is a library, `bin/lib/workspace.mjs` (`initWorkspace`, `createOrder`, `listOrders`, `showOrder`, `editLedger`), taking `root` and `factoryId` explicitly and throwing `WorkspaceError` with a `problems` list; the command line only prints. `list` and `show` read the files in plain `.mjs`; a test compares them with the TypeScript reader so the two cannot drift. Two files change per new order, with no transaction: the order file is created first, the ledger is edited under a lock file (`orders/.ledger.lock`) and replaced by temp-file rename (comments survive), and the order file is removed if the ledger write fails. A crash between the two steps can leave an order file the ledger does not list; `loom order list` warns about it. `loom validate` skips the `x-OrderLedger` file, so it checks the order files, not the ledger (the library checks the ledger against `schemas/ledger.schema.json`). Moving an order between states is not part of this order (ord_000007).

It lives in `bin/` rather than `src/` on purpose: the rules in `eslint.config.js` and `test/safety.test.ts` forbid process and file-system APIs under `src/`, so the server cannot shell out. A command line is not the server.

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

## Write API (opt-in, `npm run serve -- --write`, order ord_000007, no UI yet)

`npm start` stays read-only. `npm run serve -- --root <workspace> --factory <id> --write` starts the same server plus four POST routes under `/api/v1/write/`. Without `--write` they are 405. The UI forms come in ord_000014; until then use a client such as `curl` or a test.

Start it and the terminal prints one address, `http://127.0.0.1:<port>/ui/#token=<random>`. The part after `#` is a per-session token, held in memory only (never in a file, never logged, gone on restart). Send it as header `x-loom-token`. This is a guard against web pages and other origins, not authentication of people: any process of the same OS user that can read your terminal can use it.

| Route | Body (all fields required unless marked) | Does |
|---|---|---|
| `POST /orders` | `title, outcome, gates[], price, costCeiling`; optional `currency, dependsOn, catalogItem, loop` | New order, state `draft` (same as `loom order new`) |
| `POST /packs` | `id, title, owner, source{type, ref, sensitivity?}` | Writes `context/<id>.md` from `factories/templates/context-pack`, quality `0.0` (not scored) |
| `POST /cost` | `orderId, units, source`; optional `note` | Adds units (up to 2 decimals, at most 1000) to `actuals.costUnits`. `source` is `token-estimate`, `manual-estimate` or `provider-invoice`; anything but an invoice stays labelled an estimate. `provider-invoice` is self-declared and unverified under local-user trust: `estimated: false` means "claimed invoiced", not verified |
| `POST /state` | `orderId, to`; optional `override{reason}` | Moves state by the table below |

State table (`TRANSITIONS` in `bin/lib/write.mjs`): draft to ready or stopped; ready to draft, in-progress or stopped; in-progress to in-inspection, ready or stopped; in-inspection to accepted, returned or stopped; returned to in-progress or stopped; stopped to draft or ready; accepted to nothing. Entering in-progress or in-inspection is refused with 409 `wip-limit` (total or station limit in `operations.yaml`) or `stop-the-line` (cost over the order ceiling) unless the request has `override: { reason }` (10 to 200 characters); the reason goes to the audit log and the ledger entry's `history`. An override sent when nothing is breached is not applied: the response has `overrideIgnored: true` and the audit line records it. Open dependencies only produce a warning.

Every POST is checked in this order: Host allowlist, `Origin` equal to `http://<Host>` (missing is refused), `Sec-Fetch-Site` same-origin if present, `Content-Type: application/json` only, token (constant-time compare), 30 writes a minute (429), body at most 32 KiB (413). Unknown fields are refused. Nothing in a request is used as a path: ids must match their patterns, and writes go only to the factory's `orders/`, `context/` and `audit/` folders (a symbolic link in the way is refused, files are never overwritten, the ledger is replaced atomically under its lock). Invalid input returns a plain message and writes nothing.

Each write appends one JSON line to `factories/<id>/audit/writes.ndjson` (time, action, ids, paths, before and after; never the token or headers). The response lists `paths` (absolute) and an `undo` block: run `git restore -- <path>` for a `modified` path from any folder inside the git repository that holds the workspace (a workspace outside a repo cannot be undone this way). Restoring `ledger.yaml` reverts ALL earlier writes to it, not just this one. A `created` path is new, so delete it (`git clean -f -- <path>`); `git restore` does not remove it. The server never runs git. Cost recording adds one optional field, `actuals.source`, to `schemas/ledger.schema.json` (`mixed` means several sources were added up).

## The interface (`/ui/`, order ord_000011)

A static factory floor served by the same process as the API, on the same port: `http://127.0.0.1:4173/ui/`. It reads only `GET /api/v1/*` and holds no factory or station name of its own, so a second factory renders itself.

- Stations in factory order, each with its orders, count against limit, lamp and quality-gate badge. A breach says "over limit" in text.
- Every number and text carries its source (`file`, `derived`, `annotation`, `unknown`), and an estimate says so. An unknown value reads "unknown": it is never drawn as zero or left blank.
- Selecting an order opens a drawer with outcome, state, station, what it waits for, cost against ceiling, dependencies and its acceptance checks. Escape closes it and returns focus to the card.
- Replay, sample feed and what-if are shown as the API reports them; nothing is invented.
- No inline script, no inline handler, no eval, no external URL. Order text enters the page through `textContent` only, and the response carries a Content-Security-Policy that forbids the rest.
- Works at phone width (390 pixels, no horizontal scroll) and by keyboard alone.


## Motion (`/ui/`, order ord_000012)

The floor polls the local API (every 5 seconds; `?pollMs=` between 250 and 60000) and animates only what a poll shows has really changed: an order that is in a different station than in the last response glides there, and a line in the "Changes detected" list (an `aria-live` region) says, for example, `ord_000001 moved from Build to Inspect, detected at 09:05:03`. It says "detected at", with the browser's clock, because the API is a snapshot and cannot say when a change happened. Polling stops while the tab is hidden and resumes with one poll on return.

| Setting | What moves |
|---|---|
| **Full** (default when the system has no preference) | Entrance of the stations, lamp breathing and blinking, hover lift, drawer slide, a 700 ms glide for a real move and the belt flowing only while it runs |
| **Calm** | Entrance, hover and a 333 ms slide for a real move. No loops: no lamp breathing, no belt |
| **Off** | Nothing. Every change is still announced in text |

- The control is the Motion menu in the header. The choice is stored in `localStorage` under `loom.motion.v1` (no cookie, no network).
- A system "reduce motion" preference forces Calm and turns every CSS animation and transition off; a real move then gets only a 333 ms fade. Full is disabled in the menu while it is set. Off always means none.
- Only `transform` and `opacity` animate, nothing cycles faster than 333 ms (a test reads the CSS and the scripted animations), and presence motion (entrance, hover, lamp) is not tied to counts or throughput. The simulated feed is not built and stays off.
- Tests: `web.motion.e2e.test.ts` (polling, announcements, settings, hidden tab), `motion.test.ts` (rules), `parity.e2e.test.ts` (data, DOM signature, computed styles, deviations).
- Screenshots: `npm run test:shots -w runtime` compares the floor at 1180 and 390 pixels, animations disabled, against a baseline recorded on the same platform and browser build. Record one with `UPDATE_SHOTS=1`. It is not part of `npm test` or CI. Differences from the prototype are in [docs/releases/ord_000012-deviations.md](../docs/releases/ord_000012-deviations.md).

## Templates (`loom template`, order ord_000009)

A template is a folder that `loom template instantiate` turns into a working factory. Code: `bin/lib/template.mjs` (outside `src/`, because it writes files; `src/` stays read-only). Manifest schema: `spec/schemas/template-manifest.schema.json` (proposal stage). First template: `factories/templates/manual-lite/`.

### Author a template

```
factories/templates/<name>/
  template.yaml     # the manifest
  files/            # body files, copied to the same relative path in the target
```

```yaml
kind: factory            # only "factory" exists in v0
specVersion: 0.1.0
name: my-template        # same as the folder name
version: 0.1.0
parameters:              # at most 12; types string, integer, boolean, enum; every parameter has a default
  - { name: id, type: string, default: my-factory }
  - { name: mode, type: enum, default: make-to-order, values: [make-to-order, hybrid] }
files: [factory.yaml]
```

In a body file write `{{ name }}`. Quote it in YAML (`id: "{{ id }}"`) so the file stays valid YAML. A quoted placeholder is the rule, because an unquoted one is not valid YAML; for an **integer or boolean** parameter the quotes are dropped on substitution, so the file keeps its type (`paidOrdersAllowed: "{{ paidOrders }}"` becomes `paidOrdersAllowed: true`), while a string parameter keeps them (`id: "{{ id }}"`). Every YAML body file is parsed by a test, so this cannot quietly regress. Substitution is plain replacement of declared parameters, in one pass: no conditionals, no loops, no expressions, and a value is never rescanned. A placeholder for an undeclared name is an error, and so is a declared parameter that is never used or a listed file that is missing. A literal `{{ ... }}` therefore cannot appear in a body file.

`extends` is allowed by the schema but reserved: `instantiate` refuses a template that sets it until order ord_000013.

```
node bin/loom.mjs template validate ../factories/templates/manual-lite
```

### Instantiate a template

```
node bin/loom.mjs template instantiate manual-lite ./my-factory --param id=my-factory --param wipLimit=3
node bin/loom.mjs validate ./my-factory
```

`<template>` is a name under `factories/templates/` or a path. Options: `--param key=value` (repeat), `--allow-non-empty`. Exit 0 done, 1 refused (nothing written), 2 bad usage. From code: `instantiate({ templateDir, target, params, allowNonEmpty })` returns the relative paths written.

Safety, each covered by a test: all checks run before the first write; a target that is not empty is refused unless allowed; an existing file is never overwritten (the whole run is refused); listed paths that are absolute, contain `..` or a backslash are refused; symbolic links in the template, in the target or below it are refused; string values may not contain a double quote, backslash, `{{`, `}}`, a control character or newline, and are limited to 200 characters. No network and no process is used. Body files are text, up to 1 MB each. `loom validate` on a folder that holds a template body will flag it, because the unfilled placeholders are not valid yet: validate templates with `loom template validate`. `id` is a free string in the manifest: instantiate does not enforce the factory id pattern (`^[a-z][a-z0-9-]{1,62}$`), and `loom validate` on the output catches a bad id. Enforcing it is a follow-up for ord_000013.

## Layout

`src/reader/` (load-factory, load-ledger, load-orders, load-packs, view, validate, derive, index), `src/api/` (server, routes, project, openapi, ui), `src/bin/tower.ts`, `web/` (index.html, app.css, src/ compiled to dist/), `bin/` (loom.mjs, serve.mjs, lib/template.mjs, lib/workspace.mjs, lib/workspace-cli.mjs, lib/write.mjs, lib/write-api.mjs), `schemas/`, `scripts/generate.mjs`, `test/` with fixtures `loom-core-annotated`, `wip-breach`, `factory-b`, `broken-order`, `hostile-text`.