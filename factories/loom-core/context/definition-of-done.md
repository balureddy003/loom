---
kind: ContextPack
specVersion: 0.1.0
id: definition-of-done
version: 0.1.0
title: "Definition of done"
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - factories/loom-core/policy/gates.yaml
sources:
  - { type: file, ref: factories/loom-core/policy/gates.yaml, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@balureddy003"] }
---
# Definition of done

An order is done only when all hold:

1. The order's acceptance test passes, with evidence (command output or file path) in the PR.
2. All gates in policy/gates.yaml marked blocking pass in CI.
3. Spec changes: examples updated, RFC linked, human maintainer approved.
4. Docs updated where behavior or vocabulary changed; glossary and decisions-index updated if a term or decision changed.
5. PR description filled: acceptance test, cost note, provenance (which agent, which context packs, which model).
6. Cost actual is at or under ceiling, or an approved overrun is recorded.
7. No secrets, no unrelated changes, no TODO without an issue.
8. Inspector verdict is accept, written to the PR.

## Quality checklist (manual, used by /context-score)
- [ ] every item is verifiable by the inspector without asking the author
