# Loom Architecture

For the proposed generic order and adapter model, see [Configurable factory architecture](configurable-factory-architecture.md).

Status: draft 0.1. Items marked **(proposal)** are not settled.

Loom is a control plane that runs a product supply chain like a manufacturer and sells outcomes. It sits above existing tools (GitHub, Linear/Jira, Claude, Codex, Devin, Cursor, Fireflies/Otter, Notion, CI/CD) and replaces none. State is plain files in git; a local runtime reads them, runs loops, enforces policy, and appends events. Hosted Loom Cloud exists only for shared state. The architecture is being extended with a proposed [software continuity model](software-continuity-architecture.md): stable asset identity, revision-bound continuity records, and handover evidence.

## 1. System context

```mermaid
flowchart LR
  buyer(["Buyer / Product owner"])
  operator(["Operator / Engineer"])
  loom[["Loom: files, runtime, CLI, UI"]]
  git[("Git repo with .loom/")]
  scm["GitHub / GitLab"]
  tracker["Linear / Jira"]
  agents["Claude / Codex / Devin / Cursor"]
  meet["Fireflies / Otter / Notion"]
  ci["CI/CD"]
  cloud["Loom Cloud (optional)"]
  buyer -->|places and accepts orders| loom
  operator -->|configures, reviews| loom
  loom <-->|state as files| git
  loom <-->|PRs, checks| scm
  loom <-->|work items| tracker
  loom -->|dispatch under policy| agents
  meet -->|transcripts, notes| loom
  loom <-->|gate results| ci
  loom -.->|sync events, SSO, audit| cloud
```

### 1.1 The four planes

Loom is easier to reason about as four planes with explicit write boundaries. The contract plane says what is being bought. The control plane decides what may run. The execution plane does the work. The evidence plane proves what happened.

```mermaid
flowchart TB
  O["Contract plane<br/>order · acceptance · price · ceiling · SLA · warranty · parties"]
  H["Control plane<br/>scheduler · harness and policy · cost meter"]
  A["Execution plane<br/>agents and tools, scoped task"]
  G["Independent gate runner<br/>outside the agent's write scope"]
  L["Evidence plane<br/>append-only events · provenance · receipt"]
  O --> H
  H -->|"scoped task"| A
  A -->|"artifacts + usage"| G
  G --> L
  H --> L
  L -.->|"accept / return / warrant"| O
  classDef contract fill:#e8efff,stroke:#3b5bdb,color:#101a3a;
  classDef control fill:#f8f9fb,stroke:#868e96,color:#1b1f24;
  classDef execution fill:#e9f8ef,stroke:#2f9e44,color:#0b2e17;
  classDef evidence fill:#fff4e6,stroke:#e8590c,color:#3a1c00;
  class O contract;
  class H,G control;
  class A execution;
  class L evidence;
```

The agent never writes the event log, the gate configuration, or the receipt. Those are control-plane and evidence-plane objects. That separation is what makes the factory auditable even when generation is stochastic. The operating model is developed in [Inside the Factory](whitepapers/02-inside-the-factory.html) and the experience model in [design.md](design.md).

## 2. Containers and components

```mermaid
flowchart TB
  subgraph Repo["Git repository"]
    files[".loom/: context, loops, meetings, policy, orders, catalog, events"]
  end
  subgraph Runtime["Local runtime (TypeScript)"]
    cli[CLI]
    api["Local API server"]
    ui["Web UI (read-mostly)"]
    sched["Scheduler / loop runner"]
    harness[Agent harness]
    policy[Policy engine]
    gates[Gate runner]
    meter[Cost meter]
    ctx[Context store]
    log[Event log writer]
    host[Adapter host]
  end
  subgraph Adapters["Adapters (isolated processes)"]
    a1[github]
    a2[claude]
    a3[others]
  end
  cli --> api
  ui --> api
  api --> sched
  sched --> harness
  harness --> policy
  harness --> host
  sched --> gates
  harness --> meter
  sched --> ctx
  host --> a1 & a2 & a3
  ctx --> files
  log --> files
  sched --> log
  gates --> log
  meter --> log
  api -->|reads projections| log
```

The CLI, UI and API are thin. All writes go through the runtime so policy and the event log are never bypassed (hand edits to files are allowed; the runtime detects them as `file.changed` events and re-validates).

## 3. Object model

```mermaid
classDiagram
  class FactoryTemplate {
    +id
    +version
    +stations
    +routing
    +workCenters
    +catalog
    +commissioning
  }
  class Factory {
    +id
    +template
    +state
    +capacity
    +plan
  }
  class Plan {
    +week
    +capacityUnits
    +committedOrders
    +stockTargets
  }
  class OutcomeOrder {
    +id
    +outcome
    +acceptanceTest
    +price
    +costCeiling
    +sla
    +warranty
    +billOfContext
    +status
    +mode
  }
  class CatalogItem {
    +id
    +title
    +acceptanceTest
    +listPrice
  }
  class Station {
    +id
    +workCenter
    +loop
    +policy
    +gates
  }
  class WorkCenter {
    +id
    +kind
    +adapter
    +capacity
  }
  class ContextPack {
    +id
    +version
    +owner
    +sources
    +quality
    +freshness
    +writeBack
  }
  class LoopContract {
    +id
    +owner
    +phases
    +exit
    +budget
    +metrics
  }
  class MeetingTemplate {
    +id
    +cadence
    +participants
    +contextRules
    +requiredOutputs
    +writeBack
  }
  class HarnessPolicy {
    +id
    +rules
    +sandbox
    +secrets
    +budgets
    +gates
  }
  class VerificationGate {
    +id
    +kind
    +threshold
    +onFail
  }
  class ReleasePackage {
    +manifest
    +provenance
    +digests
  }
  class ReturnOrder {
    +id
    +reason
    +remedy
    +rootCause
  }
  class Supplier {
    +id
    +kind
    +scorecard
  }
  class Event {
    +id
    +ts
    +type
    +subject
    +actor
    +data
  }
  class CostEvent {
    +amount
    +usage
    +order
    +station
    +agent
    +status
    +reservationId
    +phase
  }
  FactoryTemplate "1" --> "*" Station
  FactoryTemplate "1" --> "*" CatalogItem
  Factory --> FactoryTemplate : instantiates
  Factory "1" --> "*" Plan
  Factory "1" --> "*" OutcomeOrder
  CatalogItem --> OutcomeOrder : ordered as
  Station --> WorkCenter
  Station --> LoopContract
  Station --> HarnessPolicy
  Station --> VerificationGate
  OutcomeOrder --> ContextPack : bill of context
  OutcomeOrder --> ReleasePackage : produces
  OutcomeOrder --> ReturnOrder : may spawn
  MeetingTemplate --> ContextPack : write-back
  Supplier --> ContextPack : source scorecard
  OutcomeOrder --> Event : projected from
  Event <|-- CostEvent
```

Concept summary (full fields are in `spec/schemas/`):

- **Factory**: instance of a template with a lifecycle state and weekly **Plan** (capacity vs. committed orders; make-to-stock targets).
- **Station / Routing / Work center**: routing is a directed graph of stations; each station names a loop, a policy, and exit gates; work centers pool human or agent capacity.
- **Outcome Order**: outcome, acceptance test (gate ids), price, cost ceiling, SLA, warranty, bill of context (pack versions), status.
- **Context Pack**: sources, owner, quality score, freshness, write-back mode. Packs are also scored as **Suppliers/Sources** (scorecard: accuracy, timeliness, downstream defect rate) **(proposal for scorecard fields)**.
- **Verification gate**: acceptance tests, first-pass yield thresholds, stop-the-line triggers.
- **Release package**: manifest of artifacts with digests plus provenance (which agents, packs, policies, commit SHAs produced it). Stored in the **build and component registry**.
- **Return Order**: failed acceptance or warranty claim with root cause category that feeds back into packs, gates, and loops.
- **Channels/Distribution, Service, Retire/harvest**: represented as catalog metadata, warranty records, and reusable-component extraction at decommission. **(proposal: schemas not yet written)**

## 4. State machines

### Outcome Order

```mermaid
stateDiagram-v2
  [*] --> Quoted
  Quoted --> Accepted: buyer accepts quote
  Quoted --> Cancelled: expires or declined
  Accepted --> InProduction: capacity planned, bill of context locked
  InProduction --> InProduction: loop iteration
  InProduction --> Inspecting: final gates requested
  InProduction --> Closed: cost ceiling hit, stop-the-line, refund
  Inspecting --> InProduction: gate failed, rework within ceiling
  Inspecting --> Delivered: all gates passed, release package built
  Delivered --> AcceptedByBuyer: buyer signoff or auto-accept window ends
  Delivered --> Returned: return order opened
  AcceptedByBuyer --> Returned: defect within warranty
  AcceptedByBuyer --> Closed: warranty ends
  Returned --> InProduction: remedy is rework
  Returned --> Closed: refund or credit
  Cancelled --> [*]
  Closed --> [*]
```

Invariants: no agent call is made when its reservation would cross the cost ceiling, and an actual breach moves the order to a human decision, never silently continues; `Delivered` requires a release package with provenance; revenue is recognized only at `AcceptedByBuyer`.

### Factory lifecycle

```mermaid
stateDiagram-v2
  [*] --> Designed
  Designed --> Commissioning: template installed
  Commissioning --> PilotBatch: installation and operational checks pass
  Commissioning --> Designed: checks fail
  PilotBatch --> InProduction: performance check passes (first-pass yield, cost per outcome)
  PilotBatch --> Commissioning: performance check fails
  InProduction --> Maintenance: drift, incident, or planned change
  Maintenance --> InProduction: re-check passes
  InProduction --> Decommissioned: retire
  Maintenance --> Decommissioned: retire
  Decommissioned --> [*]
```

Paid orders are accepted only in `PilotBatch` (capped) and `InProduction`. Make-to-stock production (catalog items built ahead of orders) is allowed only in `InProduction`.

## 5. Event model

An **append-only event log** under `.loom/events/YYYY/MM/DD.ndjson` (one JSON object per line, ULID ids). Everything else (order status, factory state, quality scores, cost rollups) is a **projection** that can be rebuilt by replay. Order and factory files in `.loom/orders/` hold the latest snapshot for readability; if they disagree with the log, the log wins and the runtime reports drift.

> **Today:** the runtime writes per-factory `audit/writes.ndjson`, `audit/receipts.ndjson` and `audit/runs/*.json`, not the event envelope above. Lines are now hash-chained and run snapshots self-hashed, and `loom audit verify` checks them. The chain is tamper-evident, not signed; see [audit-records.md](audit-records.md).

Envelope: `{ id, ts, type, subject: {kind, id}, actor: {kind: human|agent|system, id}, factory, order?, causedBy?, data, sig? }`.

Families:

- **Lifecycle**: `order.quoted`, `order.accepted`, `station.entered`, `gate.passed`, `gate.failed`, `order.delivered`, `return.opened`, `factory.state_changed`.
- **Cost**: `cost.recorded` (schema `cost-event`). Emitted by the cost meter per model call, runner minute, or human-time entry; includes order, station, agent, iteration.
- **Provenance**: `artifact.produced` with content digest, producing agent and version, policy id, pack versions, parent commit. Release packages are assembled from these (compatible with in-toto/SLSA-style attestations **(proposal)**).
- **Harness**: `action.allowed`, `action.denied`, `action.asked`, `sandbox.started`.
- **Context**: `pack.updated`, `pack.scored`, `writeback.proposed`, `writeback.approved`.

Control tower: a read model built by tailing the log into an in-memory (or local SQLite, disposable) index. It answers: open orders by state and age, SLA risk, capacity vs. plan, first-pass yield per station, cost per accepted outcome (sum of cost events per order, divided by accepted orders), stop-the-line alerts, pack freshness, return rate. The UI is read-mostly; actions (accept quote, approve write-back) call the API, which appends events.

## 6. Runtime components

- **Scheduler / loop runner**: advances orders along routing; runs plan-act-critique-improve per loop contract; enforces iteration and cost budgets; honors stop-the-line.
- **Agent harness**: wraps every agent invocation: builds the context bundle, applies the sandbox, brokers tools and secrets, captures traces. Vendor-neutral by design.
- **Policy engine**: evaluates `harness-policy` rules for each action, default deny; returns allow / ask / deny with reason. Pure function of (policy, action, context), so it is unit-testable and replayable.
- **Gate runner**: executes verification gates (commands, CI checks via adapters, LLM-judge with rubric, human sign-off); records pass/fail and first-pass yield.
- **Cost meter**: normalizes usage from adapters into cost events; reserves an estimate before the next call, refuses a reservation over the ceiling, then settles the hold with the actual. Only settled events are spend; a hold without a terminal event is visible and blocks headroom. `loom resume` replays completed steps from the journal after a crash, but it does not auto-close an open hold; a human settles or releases it.
- **Context store**: resolves bills of context to pack versions, computes quality and freshness, injects within token budgets, manages write-back proposals as PRs.
- **Adapter host**: starts adapters as separate processes, brokers capability grants, relays events.

## 7. Adapter interface

Adapters connect Loom to external tools. They declare capabilities and permissions in a manifest, authenticate through a credential handle, and exchange events with the host over JSON-RPC on stdio (or a socket).

```ts
export type Capability =
  | "agent.run"        // execute a task under a policy
  | "scm.pr"           // open/update PRs, read checks
  | "tracker.items"    // read/write work items
  | "meeting.ingest"   // pull transcripts/notes
  | "ci.checks"        // report gate results
  | "docs.sync";       // read/write docs for context packs

export interface AdapterManifest {
  id: string;                 // "github", "claude"
  version: string;            // semver of the adapter
  specRange: string;          // supported Loom spec range, e.g. "^0.1"
  capabilities: Capability[];
  auth: { type: "oauth" | "token" | "app" | "none"; scopes: string[] };
  network: string[];          // hosts it needs; enforced by the host
}

export interface Adapter {
  init(ctx: { credential: CredentialHandle; config: unknown }): Promise<void>;
  health(): Promise<{ ok: boolean; detail?: string }>;
  // Events in: adapter -> Loom (webhooks, polling results)
  subscribe(emit: (e: LoomEvent) => void): Disposable;
  // Events out: Loom -> adapter
  handle(cmd: AdapterCommand): Promise<AdapterResult>;
}

export interface AgentRunCommand extends AdapterCommand {
  capability: "agent.run";
  task: { instructions: string; contextBundle: BundleRef; workdir: string };
  policy: PolicyRef;          // already evaluated; adapter must honor sandbox limits
  budget: { maxCostUsd: number; maxTokens?: number };
}
// AdapterResult carries artifacts (with digests), usage (for cost events), and trace refs.
```

Rules: adapters never read secrets directly (they receive scoped handles resolved by the host); every command and result is logged as events; usage must be reported so the cost meter stays accurate; unreported usage is estimated and flagged `source: "estimated"`.

## 8. One order end to end

1. Buyer picks a catalog item or writes an order; Loom produces a **quote** (price, ceiling, SLA, bill of context) -> `Quoted`.
2. Buyer accepts. The weekly **Plan** reserves capacity; context pack versions are locked -> `Accepted` then `InProduction`.
3. Scheduler enters the first station. The harness builds a context bundle from the bill of context and selects the policy.
4. The loop runs: plan, act (adapter `agent.run` in a sandbox), critique, improve. Every model call emits cost events; every artifact emits provenance events.
5. Station gates run. Pass -> next station per routing. Fail -> iterate within budget, escalate, or stop-the-line.
6. After the last station, **final inspection** runs the order's acceptance test. Fail -> back to production while under the cost ceiling; otherwise a human decides.
7. Pass -> release package (manifest + provenance) is built and registered -> `Delivered`; a PR/release is published via the SCM adapter.
8. Buyer signs off (or auto-accept window ends) -> `AcceptedByBuyer`; cost per accepted outcome is finalized.
9. A defect inside warranty opens a **Return Order**; root cause updates packs, gates, or loops; the order closes at warranty end.

The same flow as a sequence, with the receipt as the closing artifact:

```mermaid
sequenceDiagram
  actor Buyer
  participant API as Loom API / CLI
  participant Order as Order contract
  participant Harness as Policy & harness
  participant Agent as Agent adapter
  participant Gates as Independent gates
  participant Log as Evidence log

  Buyer->>API: place order (outcome, acceptance, price, ceiling)
  API->>Order: quote and lock bill of context
  Buyer->>API: accept quote / fund
  API->>Harness: authorize scoped run
  Harness->>Agent: bounded task + context slice
  Agent-->>Harness: artifacts + usage
  Harness->>Gates: run acceptance and contract tests
  Gates-->>Log: gate results + artifact digests
  Harness-->>Log: cost + provenance events
  Log-->>API: receipt projection
  API-->>Buyer: accept / return / warranty
```

The receipt is not a UI summary. It is the projection a buyer can verify: order version, acceptance-test hash, artifact digest, cost actuals, signer, and warranty terms.

> **Today:** this is the target. The runtime writes a receipt line with the order, cost estimate, a self-declared signer and the latest run. Receipts are hash-chained, but the signer is not authenticated and there is no signature; see [audit-records.md](audit-records.md). See also [design.md](design.md#5-receipt-anatomy).

## 9. Security and trust model

- **Threat stance**: agents are untrusted code with good intentions. Loom assumes prompt injection will happen via context sources, tickets, and transcripts, and limits blast radius rather than relying on detection.
- **Sandboxing**: harness policy selects `process`, `container`, or `vm`; default network none or allowlist; filesystem restricted to declared roots; the policy files themselves are read-only to agents (deny rule shipped by default).
- **Secrets**: stored in the OS keychain locally or in the cloud KMS; policies reference handles; secrets are injected per action, short-lived where the provider allows, and redacted from traces.
- **Least privilege**: default deny; scoped tokens per station; money-moving and publishing actions are `ask` by default (human approval event).
- **Untrusted context**: packs carry sensitivity labels; meetings and write-back cannot raise a pack's sensitivity or edit policy; write-back lands as a reviewable PR.
- **Multi-tenant boundary (Loom Cloud)**: tenant id on every row and object key, enforced in a single data-access layer; per-tenant encryption keys; runners hosted per tenant in separate microVMs with no shared filesystem; audit log is append-only with retention controls. Local-only users never send data to Cloud.
- **Plugin supply chain**: adapters and marketplace items are signed (Sigstore/cosign **(proposal)**), pinned by digest in a lockfile (`.loom/plugins.lock`), declare capabilities and hosts in a manifest, run as separate processes with only the granted capabilities, and are scanned before listing. Release packages carry provenance so buyers can verify what built their outcome.

### 9.1 The verification trust boundary

The generator and the verifier must not share a write boundary. Tests, gate configuration, the verifier itself, and the evidence log are read-only to the agent.

```mermaid
flowchart TB
  Code["Agent write scope<br/>implementation files only"]
  Frozen["Frozen at order acceptance<br/>acceptance tests · policy · gate config · CI"]
  V["Independent verifier<br/>diff/AST · mutation · gate runner"]
  E["Signed evidence"]
  R["Receipt"]
  Code -->|"artifacts"| V
  Frozen -->|"rules and tests"| V
  V --> E --> R
  Code -.->|"cannot write"| Frozen
  Code -.->|"cannot write"| V
  classDef write fill:#e8efff,stroke:#3b5bdb,color:#101a3a;
  classDef frozen fill:#fff4e6,stroke:#e8590c,color:#3a1c00;
  classDef verifier fill:#e9f8ef,stroke:#2f9e44,color:#0b2e17;
  classDef proof fill:#f8f9fb,stroke:#868e96,color:#1b1f24;
  class Code write;
  class Frozen frozen;
  class V verifier;
  class E,R proof;
```

If the agent can edit the test, the verifier, the CI workflow, the test config, the fixtures, or the policy, the gate is advisory rather than binding. The write boundary is the control; the CI check is the backstop.

> **Today:** partly built. The Claude Code adapter denies agent writes to the factory's `policy/`, `orders/` and `audit/` folders and to `.git`, and makes plan and critique read-only; the gate runner is the engine's own process, not a separate verifier. Acceptance tests, fixtures, test config and CI files are not frozen at acceptance, and there is no "signed evidence" or mutation step. See [design.md](design.md#4-test-integrity-is-contract-integrity).

## 10. Extensibility and versioning

- Spec semver (see `spec/README.md`); each document declares `specVersion`; runtime supports a range and offers `loom migrate`.
- Extension points: adapters (capabilities), gate kinds, factory templates, meeting templates, policy actions. New enum values are additive minors.
- Template and pack versions are independent semver; orders pin the pack versions they consume.
- Deprecation: mark, warn in `loom validate`, remove no sooner than one minor release plus two months (post-1.0).
- Conformance suite lets third-party runtimes claim compatibility.

## 11. Local vs hosted

| Concern | Local (free, Apache-2.0) | Loom Cloud (paid) |
|---|---|---|
| Definitions, orders, packs, events | Files in git | Same files remain source of truth; cloud mirrors for sharing |
| Runner | Your machine / your CI | Hosted sandboxed runners |
| Control tower | Local UI over `.loom/` | Org-wide rollups across repos |
| Identity | Git identity | SSO, SCIM, RBAC |
| Audit | Git history + event log | Retention, export, legal hold |
| Cost | Per-repo | Cross-factory rollups, budgets |

Why: files in git give review, diff, ownership and zero lock-in; the hard problems that need a server are identity, long audit retention, aggregation across repos, and always-on runners. Cloud adds only those.

## 12. Architecture Decision Records

**ADR-1: TypeScript for the runtime and CLI.** Decision: TypeScript on Node (Bun optional **(proposal)**). Rationale: the target users live in JS/TS repos; JSON Schema tooling (Ajv) is first-class; agent SDKs and MCP SDKs ship in TS first; one language for CLI, local API and web UI. Alternatives: Go (single binary, but weaker SDK ecosystem and UI sharing), Rust (performance not our bottleneck, contributor friction), Python (strong AI libs but heavier distribution).

**ADR-2: Files in git, not a database, as source of truth.** Decision: all definitions and orders are plain YAML/JSON/Markdown in `.loom/`; any database is a disposable index. Rationale: reviewable, diffable, forkable, offline, trusted by engineers, free audit trail. Alternatives: Postgres/SQLite as primary (faster queries, but opaque, hard to review and merge), a hosted SaaS store (lock-in, contradicts open positioning).

**ADR-3: JSON Schema (2020-12) for the spec, not protobuf.** Decision: JSON Schema with semver. Rationale: human-authored files, editor validation, LLM-friendly, ubiquitous tooling. Alternatives: protobuf (compact and typed, but poor for hand-written config), TypeSpec/CUE (nice authoring, smaller ecosystem; could generate JSON Schema later).

**ADR-4: Append-only event log with projections.** Decision: NDJSON events are the record; state is derived. Rationale: audit, replay, cost attribution, provenance, time travel in the control tower. Alternatives: mutable rows (simple but loses history), full event-sourcing framework (overkill). Merge conflicts are avoided by one file per day per writer shard **(proposal)**.

**ADR-5: Plugin isolation by process, capability manifest, and signing.** Decision: adapters run as child processes speaking JSON-RPC; host enforces declared capabilities and network hosts. Rationale: language-agnostic, crash isolation, auditable. Alternatives: in-process JS plugins (fast, but full trust), WASM components (strong sandbox; revisit once WASI networking matures).

**ADR-6: Apache-2.0 for spec and runtime.** Decision: Apache-2.0. Rationale: patent grant, enterprise-friendly, encourages third-party runtimes and conformance. Alternatives: MIT (no patent grant), AGPL/BSL (protect cloud revenue but chill adoption and contributions). Cloud differentiation comes from operating shared services, not license restriction.

**ADR-7: Vendor-neutral adapters; Loom never builds its own coding agent.** Decision: Loom orchestrates and governs; it replaces no tool. Rationale: matches positioning, avoids competing with partners, lets harness policy apply uniformly. Alternatives: bundled default agent (simpler onboarding, but scope creep).

**ADR-8: Default-deny harness policy.** Decision: policies have no `allow` default; unmatched actions are denied or ask. Rationale: agents are untrusted; a safe default is the only one that survives a misconfigured template. Alternatives: allow-by-default with deny lists (easier, unsafe).

**ADR-9: Cost per accepted outcome is the north-star metric.** Decision: cost events are mandatory per model call; rework cost is attributed to the order. Rationale: aligns with selling outcomes; exposes waste. Alternatives: per-token dashboards only (hides rework).

**ADR-10: Local-first, cloud for shared state only.** Decision: runtime is fully functional offline; Cloud adds SSO, audit retention, rollups, hosted runners. Rationale: trust and adoption; clear paid boundary. Alternatives: cloud-first (faster collaboration features, lock-in perception).

## 13. Open questions

1. Event log merge strategy across branches: per-writer shards, or only append on the default branch via the runtime?
2. How are orders from outside the repo (a customer who isn't a git user) represented before Cloud exists? An inbox adapter?
3. Price and revenue recognition: does Loom hold any money, or only record it? (Assumed: records only; payments via an adapter.)
4. LLM-judge gates: how do we calibrate and audit them to avoid circular grading?
5. Pack quality score: one number, or a vector per consumer? Definition of "accuracy" without ground truth.
6. Are Return Orders and Service/warranty one object or two?
7. Signing: Sigstore keyless vs. maintainer keys for the marketplace.
8. Make-to-stock: how are stock items invalidated when a pack or dependency changes?
9. Naming: `.loom/` subfolders `events/` and `registry/` extend the settled set; confirm.
