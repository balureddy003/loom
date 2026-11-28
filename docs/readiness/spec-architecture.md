# Readiness: spec and architecture

Panel role: spec and architecture-readiness. Question: can Loom start shipping Loom capabilities through the `loom-core` factory?

Method: read every file named in the brief; ran the eight schemas and their examples in a throwaway venv outside the repo (all examples valid, formats checked); validated every `kind`-bearing YAML under `factories/loom-core/` against its schema (all 12 pass, the three `x-` sidecars have no schema); wrote a throwaway cross-reference check (station to loop, gate, work center, meeting, pack, order bill of context).

## 1. Verdict: Conditional go

Start capability work now, with one condition: the first order through `loom-core` is the runtime slice that makes `loom validate` real (`ord_000002`), and three small RFCs land first (section 5). Reasons:

- The schemas are individually sound and the examples validate. The factory is already manual, so starting costs nothing.
- The factory files pass structural validation but fail referential integrity (below). `loom validate` as scoped in `ord_000002` would pass on a factory whose references are mostly dangling, so "validated" would overstate quality.
- Custom infrastructure is not on the first-slice path. Slices 1 to 3 need no adapter host, policy engine or hash chain, so the adopt-first conflicts do not block starting.
- Do not publish "Loom built Loom" cost and yield numbers until slice 2 exists. Until then cost is a hand-typed PR note, flagged `estimated`.

## 2. Scores (1 to 5)

| Dimension | Score | Evidence |
|---|---|---|
| Schema coherence | 3 | Enums, ids and `kind` are consistent. Order statuses map to the architecture state machine, with `draft`, `ready` and `stopped` missing. Cross-schema references are bare strings, and none resolve in `loom-core` (F2, F3, F4). Money is defined three different ways (F9). |
| Completeness | 2 | 8 schemas against about 17 classes in the architecture class diagram. Missing: Factory instance, Plan, VerificationGate, Event envelope, Release Package, Supplier, Client, Station and WorkCenter as standalone kinds, `.loom/` layout. |
| Stability | 2 | Every gap is currently patched by `x-` sidecars, and three extension conventions coexist (F1). Any of them changing breaks `loom-core` files. Fine at 0.x, too soft to build a runtime on without the RFCs. |
| Architecture to adopt-first alignment | 3 | Conflicts are real but narrow (section 3). The custom hash chain does not exist in the architecture, only `sig?`. MCP and OPA/Cedar fit behind existing seams. |
| Traceability | 1 | No requirement IDs or quality scenarios anywhere (grep for `AR-`, `QS-` finds nothing). No PRD. `docs/adr/` is cited by a pack example and does not exist. ADR-11 to 17 live only in the adopt note. |
| First-slice clarity | 3 | `ord_000002` states a good acceptance test. It leaves unstated: unknown-kind behavior, YAML-frontmatter packs, cross-reference checks, exit-code contract, and whether `loom validate .loom/` or `factories/loom-core` is the path layout (F5, F10). |

## 3. Adopt-first conflicts and cheapest resolution

| Area | Conflict | Cheapest fix |
|---|---|---|
| Adapters | ADR-5 is a custom JSON-RPC host. MCP is JSON-RPC over stdio, so the transport is the same. | Adopt MCP for tool-shaped capabilities (`scm.pr`, `tracker.items`, `docs.sync`, `ci.checks`). Keep the Loom manifest (specRange, network, capabilities) as a thin wrapper. `agent.run` has no MCP equivalent; wrap vendor CLIs for now. Not needed before slice 3. |
| Policy | Architecture calls the engine "a pure function (policy, action, context)", which is already the Cedar/OPA shape. | Define `evaluate(policy, action, ctx) -> {effect, reason}` and ship a ~100-line glob evaluator as the reference. Specify precedence first (F6). Spike Cedar/OPA later. |
| Tamper evidence | The envelope has `sig?` only; no hash chain is specified. The reviewer ask stays unmet. | Do not build a chain. Sign release packages with in-toto/DSSE and require signed commits on `main`. Add Sigstore later. |
| Telemetry | CostEvent is a parallel schema. | Keep the log as source of truth. Map `usage` to OTel GenAI attributes in an exporter, pinned. Defer. |

The larger contradiction is documentary: the spec README says extensions use an `x-` key prefix, the adopt note says a namespaced `extensions` block, and the factory uses `x-` kinds. Pick one (F1).

## 4. Findings

| ID | Sev | File | Issue | Fix |
|---|---|---|---|---|
| F1 | blocker | `spec/README.md`, `docs/adopt-extend-differentiate.md`, `factories/loom-core/*.yaml` | Three extension conventions (`x-` keys, `extensions` block, `x-` sidecar kinds). All schemas set `additionalProperties:false`. | RFC-1: `extensions: {"<reverse-dns>/<name>": {...}}` on every schema, referencing a schema URI. Keep `x-` kinds only as a migration shim. |
| F2 | blocker | `spec/schemas/outcome-order.schema.json`, `factories/loom-core/orders/*.yaml` | `acceptanceTest.gates` is documented as gate ids; all 12 gate entries in the three orders are free text and none resolve to a gate id. Catalog `acceptanceTest` is a string while the order's is an object. | Write the VerificationGate schema. Allow `gates` items to be an id or an inline `{id, check}`. Make the catalog use the same object. |
| F3 | blocker | `factories/loom-core/policy/gates.yaml` | VerificationGate exists only as an `x-` file with `performedBy`, `ciJob`, `blocking`, `mechanism`, `appliesTo`. Stations, loops and the harness policy all point at it. | Promote to `verification-gate.schema.json` (kind enum: command, ci-check, llm-judge, human, manual; `blocking`, `appliesTo`, `onFail`). |
| F4 | should-fix | `factories/loom-core/factory.yaml` | `routing` has no `start` or `done` edges although the schema says they are reserved. Meeting `contextRules.load` holds file paths and prose ("closed orders", "the RFC issue") in all four meetings; the schema says pack ids. | Add the edges. Either rename the field `sources` or make the meetings reference packs. Add a referential-integrity check to `loom validate`. |
| F5 | blocker | `spec/validate.py`, `spec/README.md` | validate.py checks only schema validity and embedded examples. No invalid examples (order 001 demands them), no instance validation, no cross-references, no frontmatter packs. Cumulative `bad` makes every file after the first failure print FAIL. `__file__.rsplit` breaks when run from `spec/`. | Add `spec/examples/{valid,invalid}/`. The runtime reuses these as conformance fixtures. Fix the script as a nit. |
| F6 | should-fix | `spec/schemas/harness-policy.schema.json`, `policy/harness.yaml` | No rule precedence (first match, deny-overrides?). `match` values like `a\|b`, `{a,b}`, "public documentation", "over order costCeiling" are not machine-evaluable. `maxCostUsdPerRun` is USD while the economy is `XXX` budget units. | Declare deny-overrides, glob dialect, and a typed `spend` condition. |
| F7 | blocker | `docs/architecture.md` section 5, `spec/schemas/cost-event.schema.json` | Event envelope has no schema. CostEvent is a standalone doc with its own `id`, `ts`, `factory` and `order`, which duplicates the envelope. It is unclear whether `cost.recorded.data` is a CostEvent. CostEvent has `agent: "claude:sonnet"` as a packed string and no `humanMinutes`, `model`, `provider` or unit price. | RFC-2: `event.schema.json` with `oneOf` per `type`. CostEvent becomes the `data` payload without `kind`/`ts`/`id`. Add `humanMinutes`, `model`, `provider`, `unitPrice`. |
| F8 | should-fix | `docs/architecture.md` ADR-4, section 5 | Merge strategy is "proposal". Path is `YYYY/MM/DD.ndjson`, so two branches that append the same day always conflict textually. Hand edits are "allowed" while the "log wins" on drift, so a hand edit is reverted or ignored. | Path `events/YYYY/MM/DD/<writerId>.ndjson`; one writer per file. Define hand-edit as a `file.changed` event that the log accepts as input. |
| F9 | should-fix | order, cost-event, return-order, factory-template | Money is `{amount,currency}` in orders, flat `amount`+`currency` in CostEvent, and inline in two other places. `XXX` as a currency lacks a units concept. Numbers are floats. | Add `common.schema.json` with `$defs/money`, `$defs/id`, `$defs/semver`; use `$ref`. Define `XXX` units, or integer minor units. |
| F10 | should-fix | `docs/architecture.md`, `docs/roadmap.md` | `.loom/` layout is unspecified (LOOM-007), yet `loom validate .loom/` is the stated interface; `loom-core` lives in `factories/loom-core/`. Factory instance, template and lifecycle are conflated (`factory.yaml` is a FactoryTemplate carrying a lifecycle in `operations.yaml`). | Say in RFC-3 that `loom validate <path>` accepts any folder, dispatches on `kind`, and treats unknown kinds as a warning. Defer the `.loom/` layout. |
| F11 | should-fix | `docs/architecture.md` | No AR/QS IDs, no PRD links, ADRs have no status or "adopt, extend or build" field. ADR-5 and ADR-12 contradict. Visual ARD template unused. | Add an AR table and 5 quality scenarios (cost-ceiling enforcement, replay determinism, merge safety, adapter isolation, validate speed). Link ADR-11 to 17 in. |
| F12 | should-fix | `spec/schemas/*` | `specVersion` has a semver pattern only on FactoryTemplate. Pack `version` forbids prerelease while templates allow it. Order `status` lacks `draft`, `ready`, `stopped`. Policy `action` is a closed enum although architecture lists policy actions as an extension point. | Share `$defs`. Add statuses via RFC-3. Mark enums extensible by README convention. |
| F13 | nit | `spec/schemas/context-pack.schema.json` | Example cites `docs/adr/`, which does not exist. `owner` is `@TODO-founder` throughout. | Create or remove. |
| F14 | should-fix | `docs/architecture.md` sections 7 and 9 | Adapter isolation by process only; `network` allowlist is "enforced by the host", but a child process on a laptop has no network enforcement. Secrets via OS keychain are unspecified across CI. | State the enforcement tier honestly: advisory in `process` mode. Defer to slice 3 and note in ADR-5. |

## 5. Proposed runtime slices

**Slice 1: `loom validate`** (`ord_000002`, with scope tightened)
- Scope: TypeScript package using Ajv 2020; load YAML, JSON and Markdown frontmatter; dispatch on `kind`; unknown kinds warn; referential-integrity checks (F4); `--json` output; exit 0, 1 (invalid), 2 (usage). CI runs it on `factories/loom-core`.
- Acceptance: `loom validate factories/loom-core` exits 0; a fixture with a missing field exits 1 and names the path; the corpus in `spec/examples/invalid/` all fail; a fixture with a dangling gate id fails.
- Schema changes: RFC-1, RFC-3, VerificationGate schema, `common.schema.json`.

**Slice 2: append-only event log plus `loom event append`**
- Scope: write `.loom/events/YYYY/MM/DD/<writer>.ndjson`, ULID generation, validate against `event.schema.json`, and `loom log verify` (ordering, schema). No projections yet beyond `loom status` on one order.
- Acceptance: two branches appending the same day merge with no conflict; replaying the log reproduces an order's status; a malformed line is rejected.
- Schema changes: RFC-2 (envelope; `order.*`, `station.*`, `gate.*` types); order statuses.

**Slice 3: cost events and the ceiling check**
- Scope: `loom cost record` (human entry, `source: estimated|metered`, `humanMinutes`), ingestion of Claude Code usage from a transcript or `--output-format json`, `loom cost report` per order, ceiling check that warns at 80 percent and raises `order.stopped` at 100 percent.
- Acceptance: an order past its ceiling emits `order.stopped` and `loom status` shows it; cost per accepted outcome equals the hand sum on the first 3 `loom-core` orders.
- Schema changes: CostEvent payload (F7), `Client` deferred.

After slice 3, `loom-core` stops being manual in the two ways the pilot batch needs: validation and cost. Gate execution, policy and adapters follow.

## 6. RFCs required before slice 1

1. **RFC-1 Extensions** (`extensions` field plus namespacing rule; retire `x-` sidecars): resolves F1, F12.
2. **RFC-2 Event envelope and CostEvent payload** (also decides where `humanMinutes` goes): F7, F8. Can land during slice 1, but must precede slice 2.
3. **RFC-3 Gates, ids and references** (VerificationGate schema, order gate refs, reference-resolution semantics, `draft/ready/stopped`, `validate` contract): F2, F3, F4, F10, F12.

Not blocking: `Client`, Plan, Release Package, Supplier, MCP, Cedar/OPA, OTel. Schedule `Client` before the first outside factory, since two reviewers asked for it.

## Risky assumptions to watch

- Git as event store: raw cost events per model call will bloat the repo and the review diff. Consider committing per-order rollups and keeping the raw stream local.
- Multi-writer: CI, laptop and cloud runner are concurrent writers; the single-writer-per-file rule in F8 helps, but order snapshot files remain a conflict hot spot.
- LLM-judge gates (open question 4) are circular; the first slices avoid them.
- Prompt injection: the harness policy is advisory until the runtime exists. `.claude/settings.json` is the only enforcement, so say so in the cost and risk notes.
