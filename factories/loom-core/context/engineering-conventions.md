---
kind: ContextPack
specVersion: 0.1.0
id: engineering-conventions
version: 0.1.0
title: "Engineering conventions"
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - docs/architecture.md
    - spec/schemas/context-pack.schema.json
sources:
  - { type: file, ref: CLAUDE.md, sensitivity: public }
  - { type: file, ref: factories/loom-core/policy/gates.yaml, sensitivity: public }
  - { type: file, ref: spec/README.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@balureddy003"] }
---
# Engineering conventions

## Repo
Monorepo: spec/, runtime/ (TypeScript), adapters/, factories/, site/, docs/. State for a target repo lives as plain files under `.loom/`.

## Files and formats
- Schemas: JSON Schema draft 2020-12, one file per concept in spec/schemas, named `<concept>.schema.json`, each with `$id`, `title`, `description`, `version`.
- Every schema change ships with valid and invalid examples in spec/examples.
- YAML: 2-space indent, camelCase keys (matching spec/schemas), no tabs, quote strings that look like numbers or booleans.
- Markdown: ATX headings, one H1, relative links, wrap nothing hard.
- Context Packs: frontmatter with owner, version, freshness and quality, plus a Quality checklist section in the body (the schema has no field for it yet).

## TypeScript (when runtime/ exists)
Strict mode, ESM, no default exports, schema-first types generated from spec, tests beside code, Node LTS.

## Git
Branch `order/<order-id>-<slug>`. Conventional commit prefixes (feat, fix, docs, spec, chore). One order per PR. Never commit to main directly. No force push.

## Spec versioning
Pre-1.0: semver minor may break; each break needs an RFC (issue form `rfc.yml`) and a changelog line.

## Cost notes
Every PR carries a cost note: units spent, estimate vs actual, retries.

## Quality checklist (manual, used by /context-score)
- [ ] every rule is checkable or has an example
- [ ] matches CI and gates.yaml
