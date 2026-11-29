---
kind: ContextPack
specVersion: 0.1.0
id: {{ id }}
version: 0.1.0
title: "{{ title }}"
owner: "{{ owner }}"
sources:
  - { type: {{ sourceType }}, ref: "{{ sourceRef }}", sensitivity: {{ sensitivity }} }
quality: { score: 0.0, evaluatedAt: "{{ createdAt }}" }
freshness: { reviewedAt: "{{ createdAt }}", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["{{ owner }}"] }
---
# {{ title }}

Replace this text with what an agent must know. The quality score is 0.0 because the pack has not been scored yet.

## Quality checklist (manual, used by /context-score)
- [ ] every rule is checkable or has an example
- [ ] sources are listed and still exist
