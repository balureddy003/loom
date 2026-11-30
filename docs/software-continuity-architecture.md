# Software continuity architecture

Status: **proposed architecture**, not implemented in v0.1. This proposal refines Loom around a problem that becomes more important as AI makes the first version of software cheaper to create: the software may outlive the person, conversation, or model that created it.

## The architectural shift

Loom currently treats the **Outcome Order** as the unit of work and the **Release Package** as its output. Keep both.

Add a persistent identity for the software being changed. An order is no longer only a request to produce an artifact; it is a request to create or change a piece of software that has a history and may have future owners.

The distinction:

- **Outcome Order:** the work someone wants done now.
- **Software Asset:** the software that continues to exist between orders.
- **Release Package:** a particular accepted version of that asset.
- **Continuity Record:** the revision-bound knowledge and evidence needed to understand and safely change that asset.

An initial order creates an asset. Later orders change the same asset. A fork or genuinely separate product creates a new asset identity. An accepted release does not erase the previous release or its evidence.

## 1. The lifecycle Loom should follow

```mermaid
flowchart LR
  I["Idea / need"] --> O["Create order"]
  O --> B["Build first version"]
  B --> V["Verify and accept"]
  V --> A["Software asset + release"]
  A --> U["Use it in real life"]
  U --> C["Change / bug / new owner"]
  C --> R["New change order"]
  R --> K["Reconstruct context"]
  K --> X["Make bounded change"]
  X --> G["Verify against baseline"]
  G -->|accepted| N["New release + updated continuity"]
  G -->|failed / unclear| H["Stop, investigate, or return"]
  N --> U
  H --> R
```

The asset is the long-lived thing. Orders, runs, agents and releases are events in its life.

## 2. Minimal object model

### SoftwareAsset

A stable identity for a software product or independently maintained component.

Required concepts:

- `id`
- `name`
- `purpose` (short human statement)
- `repository` and primary branch or source location
- `owner` and current maintainer, if known
- `lifecycle`: `active`, `maintenance`, `ownerless`, `retired`
- `currentRelease` (reference, not a copy)
- `continuityRecord` (current revision reference)

The asset is not a Factory and is not an Order. A factory produces and maintains assets; orders request changes to assets.

### ContinuityRecord

A versioned record of what is known about the software. It is not a long AI-generated README and it is not a transcript archive.

Organise it around questions a new maintainer needs answered:

| Area | Questions it should answer |
|---|---|
| Intent | Who uses this? What problem does it solve? What is deliberately out of scope? |
| Behaviour | What must the software do? Which behaviours are relied on, including awkward edge cases? |
| Invariants | What must not change, even during a refactor? |
| Architecture | What are the main components and boundaries? Where does data flow? |
| Dependencies | Which external services, libraries, schemas and versions matter? |
| Operations | How is it run, configured, deployed, observed, recovered and retired? |
| Decisions | Why were important choices made? Which alternatives were rejected and why? |
| Risks and unknowns | What is fragile, unverified, inferred or still understood poorly? |

Keep the record small enough to review. Link to code, tests, issues and operational docs instead of copying them.

### Continuity claims and evidence

Important statements in the record must be distinguishable from verified facts. Each claim should carry:

- **kind:** intent, behaviour, invariant, architecture, dependency, operation, decision, risk or unknown
- **statement**
- **source:** file, test, issue, accepted decision, operator observation or conversation reference
- **source digest or immutable reference**, where available
- **status:** observed, inferred, human-confirmed, stale or superseded
- **valid for:** commit, release or version range
- **last verified** and the event that should trigger re-verification
- **owner**, if one exists

Do not collapse these into one confidence score. A human-confirmed product intent and an inferred dependency relationship are different kinds of knowledge.

A model's explanation is not evidence by itself. A test result proves only the behaviour it exercised. A conversation can explain the origin of a decision, but it is not the canonical record until the relevant fact is reviewed and written back.

## 3. How an order changes an asset

```mermaid
sequenceDiagram
  actor Owner
  participant Loom as Loom control plane
  participant Record as Asset + continuity
  participant Agent as Agent harness
  participant Verify as Independent gates
  participant Evidence as Audit / release evidence

  Owner->>Loom: Request a change
  Loom->>Record: Pin current release and continuity revision
  Loom->>Agent: Cold-start context bundle + bounded task
  Agent->>Agent: Explain impact, constraints and unknowns
  Agent-->>Loom: Proposed plan and affected areas
  Loom->>Agent: Authorised implementation
  Agent-->>Verify: Diff + candidate artifacts
  Verify->>Evidence: Test, gate and provenance results
  Loom->>Record: Propose continuity updates
  Owner->>Loom: Accept or return
  Loom->>Evidence: Record decision
  Loom->>Record: Advance current release only on acceptance
```

Every change order should reference:

- `assetId`
- the baseline release or source commit
- the continuity revision used
- the requested change and acceptance criteria
- the expected affected area, if known
- the resulting release and continuity revision, after acceptance

The order's existing bill of context remains. Add a separate software-continuity reference; do not put codebase-specific history into reusable factory Context Packs.

## 4. The continuity bundle

Before an agent touches an existing asset, Loom should build a bounded **continuity bundle** from the pinned baseline.

It should include:

1. the asset's purpose and current lifecycle status
2. relevant behaviour and invariants
3. architecture and dependency map for the requested change
4. decisions and known exceptions that affect the change
5. current operational instructions relevant to the task
6. known unknowns and stale claims
7. the current release, source revision and verification evidence
8. links to the source material, not just summaries

The bundle is assembled for the order, not dumped wholesale into the prompt. It should be traceable: Loom records which claims and source revisions were included.

**Important:** the bundle is a starting point, not authority to skip discovery. The agent must be able to report a conflict between the record and the current code or tests.

## 5. Continuity is maintained through change

A static document will become stale. Loom should treat continuity as a maintained part of the change lifecycle.

After each accepted change:

- capture the new source revision and release digest
- compare the diff with the continuity record
- identify claims that may have become stale
- propose changes to intent, behaviour, architecture, dependencies, decisions or operations
- link new or changed claims to evidence
- mark unsupported claims as unknown rather than silently retaining them
- require human review for material intent, invariant or operational changes

A change that updates code but leaves a known architecture or operational claim contradicted should not be marked continuity-complete. This is a separate condition from passing the software's tests.

### Drift triggers

Start with deterministic triggers, not an AI score:

- a dependency or lockfile changes
- a public API, schema or data model changes
- a configuration or deployment path changes
- a test, fixture or acceptance contract changes
- an operational command or environment variable changes
- a component boundary or directory responsibility changes
- a maintainer reports that a recorded statement is wrong

These triggers mark affected claims **needs review**. They do not automatically declare the software incorrect.

## 6. Handover as a test, not a document

The strongest test of continuity is to remove the original creator's private context.

A future Loom gate should run a **cold-start maintenance exercise**:

1. Give a fresh agent or maintainer the repository, the continuity bundle and a small change order.
2. Do not provide the original chat or private notes.
3. Ask it to explain the relevant architecture, identify invariants and unknowns, and propose a safe change.
4. Let it make the bounded change under the existing harness.
5. Run independent gates and have a human assess whether the explanation and change preserved the intended behaviour.

Record practical outcomes, not a magical continuity score:

- time to first correct explanation and safe change
- missing or contradictory context found
- rework caused by missing context
- verification result
- human acceptance or rejection

A passing exercise is evidence that a particular handover worked for a particular baseline and task. It is not proof that the software is fully understood or secure.

## 7. Lifecycle and ownership

Software can outlive its creator. Loom should make that visible.

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> Active: first release accepted
  Active --> Maintenance: change, incident or drift
  Maintenance --> Active: checks pass and owner accepts
  Active --> Ownerless: maintainer leaves / no owner
  Maintenance --> Ownerless: unresolved handover
  Ownerless --> Maintenance: successor takes responsibility
  Active --> Retired: owner retires it
  Maintenance --> Retired: decision to stop
  Ownerless --> Retired: abandon or replace
  Retired --> [*]
```

`ownerless` is not the same as `retired`. It means the software may still be used, but no person has explicitly accepted responsibility for it. Loom should show this as a risk, not quietly treat the last successful build as ongoing ownership.

## 8. How this fits the current Loom architecture

Keep the existing four planes and add continuity responsibilities across them:

- **Contract plane:** an Outcome Order names the asset and baseline it intends to change.
- **Control plane:** resolves the continuity bundle, checks staleness, and decides whether the requested change needs human review.
- **Execution plane:** the agent receives the bounded bundle and reports conflicts, missing context and proposed record updates.
- **Evidence plane:** records source revision, continuity revision, claim references, gate results, accepted release and handover evidence.

The existing objects remain useful:

- **ContextPack** = reusable factory or organisational knowledge.
- **SoftwareAsset** = identity and lifecycle of a specific software product.
- **ContinuityRecord** = product-specific, revision-bound knowledge.
- **OutcomeOrder** = a request to create or change something.
- **ReleasePackage** = immutable evidence for a particular accepted version.
- **ReturnOrder** = a failed acceptance or warranty remedy linked back to the asset and release.

Do not make the agent the writer of the canonical continuity record. It may propose changes; Loom validates structure and provenance; a human accepts material changes. This follows the existing separation between agent write scope and control/evidence state.

## 9. Local-first storage proposal

Keep the repository as the source of truth. A minimal layout could be:

```text
.loom/
  assets/
    <asset-id>/
      asset.yaml
      continuity/
        intent.md
        behavior.md
        architecture.md
        operations.md
        decisions/
        claims.yaml
      releases/
        <release-id>.yaml
```

This is a proposed layout, not a settled schema. Do not copy the entire source tree into Loom. Store references and digests to source, tests, CI, dependency manifests and operational systems.

The current audit/journal remains the execution record. Continuity files are reviewed state, not a replacement for the append-only audit log.

## 10. Implementation sequence

### First continuity slice

Add only enough to make one existing project maintainable across a fresh session:

1. introduce `SoftwareAsset` identity and lifecycle
2. let an Outcome Order target an asset and pin its baseline commit/release
3. create a small continuity record with intent, invariants, architecture, operations and unknowns
4. include a continuity bundle in the agent's task input
5. capture proposed continuity updates alongside the release
6. require human acceptance before advancing the asset's current release

This can be local and file-based. No cloud graph, vector database, autonomous documentation agent or new orchestration framework is required.

### Next slice

- deterministic drift triggers
- continuity claim/source validation
- cold-start maintenance gate
- ownerless asset and handover workflow
- measures for context-related rework and handover time

### Defer

- automatic rewriting of the whole continuity record
- a universal software knowledge graph
- a single continuity or maintainability score
- cloud-wide asset registry before the local lifecycle works
- claiming that generated documentation equals understanding

## 11. Acceptance criteria for this architecture

The design is useful only if it changes what Loom can demonstrate.

For one sample asset, a new session with no original conversation should be able to:

- identify what the software is for and what must not change
- locate the relevant architecture and operations
- identify stale or unverified claims
- make a small requested change without editing its own acceptance tests or Loom policy
- pass independent gates
- produce a release linked to its baseline, continuity revision and evidence
- propose a reviewed continuity update
- leave the asset's history understandable after the original session is gone

If Loom cannot demonstrate this, it has produced another build receipt, not software continuity.
