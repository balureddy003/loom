---
kind: ContextPack
specVersion: 0.1.0
id: recipes
version: 2.0.0
title: "Recipes"
owner: "@baker"
sources:
  - { type: file, ref: recipes.md, sensitivity: public }
quality: { score: 0.9, evaluatedAt: "2026-11-20T00:00:00Z" }
freshness: { reviewedAt: "2026-11-20T00:00:00Z", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@baker"] }
---
# Recipes
