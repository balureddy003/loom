# Configurable factory architecture

Design proposal for the local-first Loom runtime. The [interactive workbench](prototype/factory-e2e.html) uses simulated orders to exercise the design. The [current architecture](architecture.md) describes the existing model.

## What stays fixed and what varies

An Outcome Order follows the same lifecycle whether the work is performed by a person, an external service, or an agent. The order retains its acceptance criteria, cost ceiling, identity, and evidence when the executor changes. A Factory Template describes the stations, responsibilities, inputs, and deliverables for one repeatable outcome.

| Owner | Responsibilities |
|---|---|
| Runtime core | Validate commands, enforce order and attempt transitions, authorize decisions, reserve costs, apply verification results, and write audit events. |
| Factory Template | Define intake fields, typed artifact slots, station dependencies, executor capabilities, gate requirements, rework routes, and presentation defaults. |
| Organization | Bind roles to identities, choose allowed executors and integrations, set policy and budget constraints, and approve template versions. |
| Role and personal views | Choose a landing view, saved filters, column order, density, and terminology where the template permits it. Decisions and evidence use the same underlying records. |

The core owns the meaning of acceptance. An operator can choose a different eligible executor for a new attempt. Changing the criteria, agreed deadline, or approved ceiling requires an explicit, attributable amendment with its own policy check.

## Runtime boundaries

```mermaid
flowchart LR
  Intake[UI · CLI · External intake] --> Commands[Validated commands]
  Template[Versioned Factory Template] --> Core[Order runtime]
  Commands --> Core
  Core --> Work[People · Vendors · Agents]
  Work --> Artifacts[Versioned artifacts]
  Artifacts --> Gate[Independent verification]
  Gate --> Core
  Core --> Events[Audit journal]
  Events --> Views[Inbox · Orders · Evidence · Cost]
```

Keep the first implementation in one local runtime. Separate state transitions from I/O so policies, gates, and cost commitments can be tested with deterministic fixtures. The runtime dispatches work through narrow adapters and owns every transition. A person can receive a work request and submit an artifact through the same command boundary as an agent result. A vendor can submit an invoice and a deliverable through that boundary. The local pilot can simulate these identities with test fixtures. Real multi-user decisions require authenticated, attributable principals and role checks.

Use four extension families as a design target. **Executor** accepts a scoped assignment and returns status, artifacts, and usage. **Verifier** evaluates pinned criteria and evidence, including a human checklist or approval. **Connector** translates intake and delivery at the boundary. **Exporter** projects evidence and telemetry for other systems. Keep policy evaluation core-owned and executable adapters behind the existing [extension contract RFC](rfcs/RFC-8-extensions-and-plugin-contract.md). Extend that RFC through review rather than introducing a parallel protocol. A plugin manifest records requested permissions. Only controls the host can prove it enforces count as enforced permissions.

Reuse the repository's local template machinery, step journal, cost events, gate runner and signed receipt implementation where their semantics fit. The research snapshots describe several of these at earlier stages. Their presence in this checkout does not establish conformance for human work, all adapters or hosted deployments.

## Order, evidence and cost

- **Admission.** Pin the template version, acceptance criteria, context pack versions, and initial pricing terms. Validate station dependencies, role bindings, compatible gate kinds and the permitted cost basis. Capture the effective policy revision used for each decision. Stricter current safety constraints still apply.
- **Execution.** Create a station attempt with an idempotency key, assignee, scope, and budget reservation. A hybrid route is a sequence of assignments with explicit handoffs. Reserve committed labor, vendor fees, or forecast token costs before dispatch. Track in-flight reservations separately from realized costs. External work can exceed an estimate, so record overruns, block new commitments and route an exception to the owner.
- **Verification.** Pin the artifact digest or immutable revision, gate definition, verifier identity and result. Support command or CI results, structured checklists, and named approval. A changed artifact invalidates the affected result. The submitter cannot approve their own work where separation of duties applies.
- **Rework.** Return the failed criterion and evidence to a configured station. Create a new attempt and retain the earlier submission, result and costs. A decision against an outdated artifact or order revision must fail. Require a reason and explicit authority for overrides.
- **Acceptance and service.** Record who accepted which artifacts against which criteria. Include the full cost of failed attempts and the split between reported, estimated, and reconciled amounts. Export a receipt with policy and template versions, approvals, evidence references and any access restrictions. A warranty return links a new order to the accepted receipt.
- **Recovery.** Start with the current ledger and journal. Establish a recovery contract before making audit replay authoritative. Use deterministic sequence numbers, idempotent commands and rebuildable projections. After a crash between dispatch and response, reconcile with the executor or surface an indeterminate attempt for review. Retrying side effects requires an idempotent external operation or explicit operator action.

Keep durable files and event capture local for the first slice. Stream projections to the UI when warranted. Add a disposable index only when query or replay measurements justify it. Expose standard telemetry and attestation formats at export boundaries. Keep protocol translation, hosted tenancy, durable workflow infrastructure, and external catalog interoperability behind those boundaries until a pilot requires them.

## Configurable workbench

One renderer registry serves the Inbox, Orders, Order detail, Evidence, Cost, and template preview. The template controls which fields, roles, gates, and artifact slots appear. Use schema-derived forms with a small allowlist of widgets and accessible fallbacks. Resolve presentation settings by whole-object replacement at a declared key, using core defaults → template → organization → role → user. Display the winning layer in preview. Resolve effective authorization separately on the server, with restrictive organization constraints. Presentation settings confer no permission.

The Inbox shows each waiting decision with its owner, required evidence, and next action. Order detail keeps the acceptance criteria, latest artifact revision, and cost ceiling visible across views. A timeline exposes failed attempts and their costs. A role preview lets template authors test different views on the same order. Store private evidence by reference or digest, with access enforced when it is opened or exported.

The prototype demonstrates software delivery and customer onboarding in the same renderer. It illustrates Factory's evidence-at-the-point-of-decision pattern and the research pack's declarative UI approach. Its sample controls exercise executor selection, reviewer decisions, rework, cost stops, and a template preview without requiring an external account.

The standalone prototype is the design reference for this slice. The separate React workbench in `loom-ui/` already has a component registry in `lib/wb/registry.ts`. A production integration can extend that registry with the typed projections above and migrate its existing views one at a time.

## Build sequence and acceptance checks

| Slice | Proof |
|---|---|
| Human-first local order | A tester can submit and independently review two different workflows with the same core commands and view components. One should work entirely without an agent. |
| Evidence and rework | A failed criterion produces a new attempt. Changed artifacts cannot satisfy an earlier gate. A cold reviewer can identify the accepted revision and explain their decision from the record. |
| Economics | An unaffordable reservation blocks dispatch. Retries include earlier costs. Abandoned reservations are reconcilable. The interface distinguishes a simulated stop, an estimate, and reconciled spend. |
| Configuration and recovery | A prior template version still opens. Unauthorized and stale decisions fail. Replaying the journal rebuilds projections consistently. Keyboard navigation, focus and status announcements work across both templates. |
| External and agent executors | Each passes the same assignment, cancellation, evidence, and reconciliation fixtures. Policy failure blocks dispatch. Executors cannot modify gate definitions or audit records. |

## Research and decisions

- The concept pack's **Architecture v2** and **End-to-end architecture** support a small control core. The modular standards notes broadened the adapter options. This design groups intake and delivery, keeps policy enforcement core-owned, and treats replay migration as an explicit decision.
- **Loom app UX layer patterns**, the **Port versus Loom** mapping and the raw configuration and templating notes informed the closed renderer registry, layered overrides and typed template forms. The concept pages and reviews informed the decision to demonstrate failure and recovery as part of the journey.
- The harness, provenance, hosting, context, and eval notes informed the trust boundary, local journal, calibration fixtures and verifiable receipt. Vendor comparisons and technology recommendations in the archives have varying verification depth. They are design inputs rather than procurement decisions.
- In the signed-in Factory session, visible files, checks and rework made the run legible. Workstream and review flows supplied the decision-queue pattern. Factory's documented cost attribution makes spend reporting table stakes for agent workflows. Loom's design adds labor, vendor commitments and acceptance to the same order record. [Factory Workstreams](https://docs.factory.com/workstreams/overview) · [Agent Effectiveness](https://docs.factory.com/agent-effectiveness/overview)

Human approval is required before changes to the canonical schemas or policy. The contracts above are proposals for review. Evaluate the first pilot before committing to a new event store, plugin protocol, or hosted identity boundary.
