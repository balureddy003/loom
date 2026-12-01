---
kind: ContextPack
specVersion: 0.1.0
id: product-context
version: 0.1.0
title: "Product context: Loom"
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - docs/vision.md
    - docs/architecture.md
sources:
  - { type: file, ref: docs/vision.md, sensitivity: public }
  - { type: file, ref: docs/architecture.md, sensitivity: public }
  - { type: file, ref: docs/ux.md, sensitivity: public }
  - { type: file, ref: docs/roadmap.md, sensitivity: public }
  - { type: file, ref: docs/community-blueprint.html, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@balureddy003"] }
---
# Product context: Loom

Loom is an open spec and local-first runtime for running the whole product supply chain like a manufacturer: orders in, stations, inspection, shipping, service. It sells outcomes (an Outcome Order with acceptance test, price, cost ceiling, SLA, warranty) rather than seats.

Five primitives: Context Engineering, Agent Harness, Loop Engineering, Tokens and Economics, Meeting Templates. One unit of work, the Outcome Order, which all five act on.

Supply chain: Plan, Source, Commission, Assemble, Inspect, Package, Store, Distribute, Sell, Deliver, Return, Service, Retire.

## Users
Solo founders to enterprises making any product, starting with software teams using Claude Code and GitHub.

## Scope for v0.x
In: spec (JSON Schemas), `loom validate`, local control tower prototype, loom-core factory, adapters for Claude Code and GitHub.
Out: hosted tier, marketplace, billing.

## Canonical documents
- Vision: docs/vision.md
- Architecture: docs/architecture.md
- UX: docs/ux.md
- Roadmap: docs/roadmap.md, backlog: docs/backlog.md
- Early framing: docs/community-blueprint.html (draft; some figures are secondary-sourced, verify before quoting)

If a doc listed here does not exist yet, say so rather than inventing its content.

## Quality checklist (manual, used by /context-score)
- [ ] states what the product is in two sentences
- [ ] names users and the problem
- [ ] lists scope in and out for v0.x
- [ ] points at canonical docs instead of copying
