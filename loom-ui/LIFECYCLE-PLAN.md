# Loom lifecycle plan: factory setup, knowledge, and the phases still to build

Status: prototype slice on top of the workbench (`/workbench`). Everything below says what is real code, what is scripted, and what does not exist.

## 1. What this slice is

| Layer | Real | Scripted or example |
| --- | --- | --- |
| Rules | Assessment scoring, architecture fit, provisioning dependency and failure rules, check evaluation, readiness gates, autonomy derivation, line diff, claims-at-revision, ranked search, context package assembly (deterministic ids), health items, cold-start answering, permission checks on every action | none |
| Inputs | What you type and click in the session | Discovery answers, source contents, documents, claims |
| Outcomes | Gate state follows from the check results, which follow from your provisioning and knowledge state | Agent scores, scenario metrics, the billing-batch failure, provisioning durations |
| Services | none | The policy service is a local mock. No connectors, no model calls, no semantic index, no persistence beyond the session |

Nothing here touches the Loom runtime in `runtime/`. The repo itself is unchanged.

## 2. Mapping to the repository (not re-verified in this pass)

Taken from `docs/gap-register.md`, `docs/software-continuity-architecture.md`, `factories/loom-core/operations.yaml`, and the runtime README as read earlier. Re-check before relying on any row.

| Target capability | In the repo today | Gap |
| --- | --- | --- |
| Local order loop, harness, cost ceilings, WIP | Exists in `runtime/` | Single executor and template |
| Policy, audit, signed receipts | Cedar fail-closed hook, hash-chained audit log, DSSE receipts | Not wired to this UI |
| Commissioning | Lifecycle state in `operations.yaml` with hand-recorded checks | No staged commissioning engine, no gates as code |
| Provisioning, connectors | None | Whole area |
| Knowledge, passports, records | Architecture doc defines SoftwareAsset, ContinuityRecord, claims, evidence | No implementation; the cold-start gate is only proposed |
| Verification gates | `policy/gates.yaml`; `npm test` gate in runtime | No security verification gate (listed in the gap register) |
| Release, operations, incidents | None | Whole area |

## 3. Interlocks in the prototype

- Plan and Execute are refused until the development gate is open (the refusal names the first unmet requirement).
- Production never opens: there is no release workflow, rollback or incident handling to prove.
- Accepting the factory records environments and the provisioning version. Changing configuration afterwards marks the gates stale until re-commissioning.
- Commissioning knowledge checks read real ingestion state, including a live permission probe. An inaccessible source is reported as inaccessible, never empty.
- A context package is built automatically at execution start and records what was included, excluded and why.
- AI-generated documentation is created as a draft. A person must submit, approve and publish it. It never overwrites a published version.

## 4. Phased plan

All seven phases now exist as a front-end prototype with no backend. "Prototype" means: real rules in the browser, scripted content, nothing persisted, no real systems called.

| Phase | Scope | Where | State |
| --- | --- | --- | --- |
| 1 | Factory discovery, assessment, blueprint, provisioning, commissioning, autonomy | Factory tabs | Prototype |
| 2 | Knowledge: sources, ingestion, docs, passport, search, context packages, health, cold start | Knowledge tabs | Prototype |
| 3 | Software estate discovery, baselines, Heritage behavioural evidence, three profiles | Understand > Software estate | Prototype |
| 4 | Requirements with traceability, estimation and delivery plan, architecture decisions, engineering board, verification matrix | Plan, Design, Execute, Verify | Prototype |
| 5 | Release (environment promotion, canary, rollback, evidence), software operations (incidents, approval by impact) | Release, Operate | Prototype |
| 6 | Software evolution, factory operations centre, factory evolution (experiments), economics | Evolve, Factory > Operations / Evolution, Economics | Prototype |
| 7 | Governance (autonomy by capability and environment, roles, approvals queue). Extensions already existed | Governance, Extensions | Prototype |

Per capability, a real build needs UI, domain model, API, agent tool, persistent state, permissions, events, evidence and tests. The prototype has UI, domain rules, permissions (mock policy service), evidence display and browser tests. It has no API, agent tools, durable state or event bus.

## 5. Alignment with `docs/software-continuity-architecture.md`

| Architecture term | In the prototype |
| --- | --- |
| SoftwareAsset | The passport subject (`customer-api`) |
| ContinuityRecord | Versioned record per revision, with creator and reason |
| Claim (kind, statement, source, status, valid-for, trigger) | The same fields are shown per claim, with seven fact statuses |
| Evidence | Attached to claims, with the creator |
| Cold-start gate | Ten questions answered by rule from claims and documents; gaps reported |

Open decision: whether passport status vocabulary should be added to `spec/` (human approval required).

## 6. Still not built (even as a prototype)

sharing templates across sessions or people (needs a backend), validation against the official ODCS schema (not obtained or checked), real design files (need a design tool connector);  a semantic index; infrastructure-as-code export; real connectors, model calls, persistence, event bus and versioned APIs; secrets and data-protection controls beyond commissioning checks; switching the active factory (the registry lists several, one is operable); Continuous autonomy beyond low-risk development capabilities.

Added in the second pass: knowledge Explorer, Graph (focused, with a list alternative) and Timeline; eight built-in document templates and Markdown export (single and all); Heritage business rules, data lineage and rollback strategy; UX design workspace with accessibility audit; factory registry with the lifecycle vocabulary.

## 7. Real rules versus scripted content

Real (deterministic, tested): requirement traceability and gap rules; estimate arithmetic, calibration and the autonomy cap; delivery plan builder; architecture workflow with segregation of duty; heritage preservation threshold; release prerequisites, ordered environments, explicit production authorisation, canary halt, rollback; operations approval by impact; evolution ranking and Heritage precondition; factory-change versioning, regression block, rollback and stale-commissioning effect; autonomy ceilings; policy checks on every action.

Scripted: all assets, baselines, transcripts, alternatives, telemetry, incident and diagnosis, delivery history, experiment measurements, throughput figures, agent behaviour.

## 8. Verification

Five browser suites run against a production build, outside the repo: earlier workbench journey (44 checks, `?factory=ready`), setup and knowledge journey (28), lifecycle journey (53: estate through economics and governance, including refusals and role changes), earlier eight-area prototype (35), and a suite for the second-pass capabilities (31). Responsive overflow checked on all views at 1300, 820 and 390 px. Not an accessibility audit.

## 9. Caveats

- `?factory=ready` is a preset that skips setup. It is labelled as a preset.
- Default role is Factory owner. Switching role applies that role's default layout and keeps the current view.
- The right-hand context panel still shows work-item context on factory, knowledge and lifecycle views.
- Production approval, operations approval and architecture review need other roles (CTO, enterprise architect), by design.
- Impact on `spec/`: none made. Any real implementation of these records would need human approval to change `spec/`.

## 10. Control plane (added)

`Control plane` is the landing view (`components/wb/view-control.tsx`). Front end only. Every count is computed from session state: gates, verification evidence, run tasks, requirements, ADRs, incidents, findings, release state, knowledge docs and sources, provisioning health. A single "Needs a decision" list gathers approvals, failed checks, reviews, incidents, stale docs, inaccessible sources and uncommissioned state, each opening the view that resolves it. The flow shows the nine lifecycle stages as icon chevrons with two curved feedback arcs (Rework: Verify to Execute; Feedback to Plan: Evolve to Plan). The layout is a main column plus a right column (Live activity, Knowledge and traceability); the context side panel is hidden on this view for width.

Example, not measured: the delivery-history sparklines (the same scripted sample as Economics, labelled). No trend deltas are shown, because there is no previous period. Agent "teams" are the four prototype agents with task counts from the current run, not percentage utilisation. Checked by `/tmp/r14/wb5.js` (17 checks) plus the five earlier suites; no overflow at 1300, 820 or 390 px after the redesign; dark and light themes and the in-flight state (six requirements, activity feed) viewed in screenshots.

## 12. Contracts, ODCS-shaped export and user-defined templates (added)

Understand > Contracts holds three scripted interface contracts (an API, an event stream, a data export from billing-batch). Real rules: breaking-change detection (removed field, type change, required to optional, weakened SLA, removed quality promise); a breaking change needs a major version and keeps the old version supported for a grace period; publishing needs an owner and a different role from the editor (segregation of duty) and the architecture-review permission; a drift check compares observed samples with the promise; an unreadable source (billing-batch before access is granted) is reported as not checked, never clean; an agent-readiness test (owner, support channel, quality promises, SLA, a verified question and answer, a clean recent check). Export is ODCS-shaped YAML: field names follow the Open Data Contract Standard as understood by the author and are **not validated** against the official schema; there is no import. Adopting ODCS in `spec/` needs human approval.

Knowledge > Docs > Manage templates lets a person define a template (name, 1 to 12 unique sections), import one from JSON, export one as JSON, and create documents from it. Real rules: name and section validation, no clash with built-in names, a template used by a document cannot be removed. Templates live in the session only. Checked by `/tmp/r14/wb7.js` (35 checks) and the seven earlier suites.

Note: an earlier extension also contributes an "API contracts" tab. It is a separate scripted extension view, not this feature.

## 13. Export, attachments, ODCS import, template approval, factory switching (added)

- **Export:** Knowledge > Docs exports PDF and DOCX with no new dependency. The PDF is hand-written, text only (Helvetica and Courier, plain layout). The DOCX is hand-written Open XML in a store-only zip with headings, lists and monospace rows for tables. No images, no styling beyond that. Both list attachments by name. Verified by parsing the files (PDF cross-reference offsets, DOCX zip integrity and XML well-formedness). Not opened in Word or a PDF viewer.
- **Attachments and diagrams:** PNG, JPEG, SVG, PDF, text, Markdown, CSV up to 2 MB, five per document, type and extension must agree, only on documents still draft or under review. Diagrams are written as one connection per line and laid out by a real layering rule into an SVG. Session only.
- **ODCS import:** a small YAML subset parser and structural checks (kind, id, name, version, domain, schema, SLA units, quality, team). It is not the official schema. Unsupported fields are listed as warnings. Import never publishes: an existing id updates its draft and shows the breaking-change check; a new id becomes a draft with no observed sample, so its check refuses to claim anything.
- **Template approval:** a new template is a draft. A different role with review permission approves it. Documents cannot be created from a draft template.
- **Factory switching:** each factory keeps its own state (factory, knowledge, work, lifecycle) and is restored on return. Switching is refused for the current factory, a decommissioned one, a pending approval or a run in progress, and needs the factory-switch permission (owner and CTO). A new factory starts empty and runs the same example setup content.
- Checked by `/tmp/r14/wb8.js` (39 checks), `wb7.js` (36) and the earlier suites.
