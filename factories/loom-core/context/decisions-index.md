---
kind: ContextPack
specVersion: 0.1.0
id: decisions-index
version: 0.1.0
title: "Decisions index"
owner: "@TODO-founder"
sources:
  - { type: file, ref: docs/architecture.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 14 }
writeBack: { mode: propose, reviewers: ["@TODO-founder"] }
---
# Decisions index

ADRs live in docs/adr/ (create the folder with the first ADR). Add a row per decision.

| Id | Date | Status | Decision | Link |
|---|---|---|---|---|
| D-001 | 2026-11-28 | accepted | Monorepo with spec/, runtime/, adapters/, factories/, site/, docs/ | docs/architecture.md |
| D-002 | 2026-11-28 | accepted | State as plain files under `.loom/` in target repos | docs/architecture.md |
| D-003 | 2026-11-28 | accepted | Claude Code plus GitHub are the first tooling; loom-core runs by convention until runtime exists | factories/loom-core/factory.yaml |
| D-004 | 2026-11-28 | accepted | Six primitives: context, harness, loops, economics, meetings, outcome orders | docs/vision.md |

## Quality checklist (manual, used by /context-score)
- [ ] every decision has id, date, status, link
- [ ] superseded decisions point to successors
