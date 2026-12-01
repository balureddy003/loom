---
kind: ContextPack
specVersion: 0.1.0
id: glossary
version: 0.1.0
title: "Glossary"
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - docs/architecture.md
sources:
  - { type: file, ref: spec/README.md, sensitivity: public }
  - { type: file, ref: docs/vision.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 60 }
writeBack: { mode: propose, reviewers: ["@balureddy003"] }
---
# Glossary

- **Factory Template**: folder of files defining a production line (factories/README.md).
- **Template**: a validated, versioned, parameterized and composable definition that is instantiated into a working part of a factory. Factory, catalog, context pack, loop, meeting, policy, view and surface templates all follow the same rules (docs/templates-framework.md).
- **Station**: a step in the line, for example Inspect.
- **Work center**: the agent or human role that staffs a station.
- **Outcome Order**: request for a result with outcome, acceptance test, price, cost ceiling, SLA, warranty, bill of context. The unit of work every factory moves; a core spec object, not a primitive.
- **Primitive**: one of five capabilities that act on orders: Context Engineering, Agent Harness, Loop Engineering, Tokens and Economics, Meeting Templates.
- **Bill of context**: the Context Packs an order may read.
- **Context Pack**: curated, versioned context with an owner, freshness and a quality score.
- **Harness policy**: permissions, forbidden actions, sandboxes, approvals.
- **Verification gate**: automated or human check that must pass to move on.
- **Loop contract**: plan, act, critique, improve with a metric, exit and escalation.
- **Meeting template**: context rules, allowed agents, required outputs, write-back targets.
- **Cost event**: record of tokens or money spent against an order.
- **Stop the line**: halt work when a cost or quality trigger fires.
- **WIP limit**: maximum concurrent items at a station or factory.
- **First-pass yield**: share of orders accepted at first inspection.
- **Return order**: a rejected outcome reopened for rework or refund.
- **Commissioning**: proving a factory with installation, operational and performance checks, then a pilot batch.
- **Warranty**: period in which defects in an accepted outcome are fixed at no charge.

## Quality checklist (manual, used by /context-score)
- [ ] each term has one definition
- [ ] terms match spec schema names
