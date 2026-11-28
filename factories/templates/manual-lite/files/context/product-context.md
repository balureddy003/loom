---
kind: ContextPack
specVersion: 0.1.0
id: product-context
version: 0.1.0
title: "Product context"
owner: "{{ owner }}"
sources:
  - { type: file, ref: README.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-01-01T00:00:00Z" }
freshness: { reviewedAt: "2026-01-01T00:00:00Z", maxAgeDays: 60 }
writeBack: { mode: propose, reviewers: ["{{ owner }}"] }
---
# Product context for {{ name }}

Replace this text with what an agent must know about your product: who it is for, what is in scope, and what is not.
The quality score is 0.0 because it has not been scored yet.
