---
kind: ContextPack
specVersion: 0.1.0
id: decisions-index
version: 0.1.0
title: "Decisions index"
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - docs/rfcs/RFC-6-signed-receipts.md
    - docs/rfcs/RFC-7-context-pack-hygiene.md
sources:
  - { type: file, ref: docs/architecture.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "2026-11-28T00:00:00Z" }   # 0.0 = not yet scored; run /context-score
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 14 }
writeBack: { mode: propose, reviewers: ["@balureddy003"] }
---
# Decisions index

ADRs live in docs/adr/ (create the folder with the first ADR). Add a row per decision.

| Id | Date | Status | Decision | Link |
|---|---|---|---|---|
| D-001 | 2026-11-28 | accepted | Monorepo with spec/, runtime/, adapters/, factories/, site/, docs/ | docs/architecture.md |
| D-002 | 2026-11-28 | accepted | State as plain files under `.loom/` in target repos | docs/architecture.md |
| D-003 | 2026-11-28 | accepted | Claude Code plus GitHub are the first tooling; loom-core runs by convention until runtime exists | factories/loom-core/factory.yaml |
| D-004 | 2026-11-28 | accepted | Five primitives (context, harness, loops, economics, meetings) and one unit of work, the Outcome Order. Replaces an earlier six-primitive wording | docs/company-os.md |
| D-005 | 2026-11-28 | superseded by D-010 | Repo stays private through Phase 0 and goes public only when the public-readiness gate passes | docs/roadmap.md |
| D-006 | 2026-11-28 | accepted | One system, narrow public door: public message is product-work cost evidence and templates; company-OS use is proven internally first and shared as templates later | docs/company-os.md |
| D-007 | 2026-11-28 | accepted | First value journey runs as a thin hosted onboarding app; the workspace and runs live in the user's own GitHub repo; files stay the truth. Pending the feasibility spike | docs/adr/ADR-018-thin-hosted-first-value-slice.md |
| D-008 | 2026-11-28 | accepted | v1 users bring their own Anthropic key, set as a repo secret and encrypted before it reaches Loom; trial credit deferred | docs/prd/PRD-001-first-value-journey.md |
| D-009 | 2026-11-28 | accepted | Loom Start (first value journey) follows the v0.1 alpha (M4), not the rest of M5; it needs M3 cost records, one M4 ceiling halt and a new live meter | docs/roadmap.md |
| D-010 | 2026-11-28 | accepted | Repo is public but unannounced; hardening checklist is urgent; announcement waits for the launch gate. Supersedes D-005 | docs/roadmap.md |
| D-011 | 2026-11-28 | accepted | Pictures are the primary surface and files stay the truth: the interface writes only what schemas can store, shows a file diff first, and keeps CLI parity. An editable canvas as source of truth is rejected. ADR-2 unchanged | docs/adr/ADR-019-pictures-primary-files-truth.md |
| D-012 | 2026-11-29 | accepted | Pre-spend reservations, stop rules and exception cards; RFC-4 approved for implementation, including additive CostEvent fields and reuse of stopped as needs-human | docs/rfcs/RFC-4-pre-spend-budget.md |
| D-013 | 2026-11-30 | proposed — awaiting RFC-5 approval | Deferred approvals use Claude Code native defer; a new Approval object binds one exact tool input with expiry, one-shot use and a different local decider. No code or spec change yet | docs/rfcs/RFC-5-deferred-approvals.md |
| D-014 | 2026-11-30 | accepted | Gate proof lives in runtime-owned fixtures and verifier code; every gate rejects a seeded defect, manual gates are labelled simulated, and gate-owned paths join the protected snapshot. No policy edit | runtime/bin/lib/gate-hardening.mjs |
| D-015 | 2026-11-30 | accepted | The harness eval is a deterministic YAML/NDJSON baseline runner; no LLM judge or promptfoo dependency, and the policy gate stays a proposal until a human approves it | runtime/bin/lib/eval-runner.mjs |
| D-016 | 2026-11-30 | accepted | A signed receipt is an in-toto Statement v1 with a Loom predicate, a DSSE envelope signed by Ed25519, a repo public-key trust file, audit chain-head checkpoints and offline verification; legacy unsigned receipts stay valid. Implemented by ord_000028; the production trust file is an empty scaffold and no production key exists yet. | docs/rfcs/RFC-6-signed-receipts.md |
| D-017 | 2026-11-30 | accepted | Context Packs gain optional reviewBy, expiresAt and provenance, a short ContextIndex, a stale-pack check, a structural contradiction check, a pack diff lint and an advisory line-ablation report; semantic contradiction detection and automatic rewriting stay out. Implemented by ord_000030; context writes are PR-only (ask). | docs/rfcs/RFC-7-context-pack-hygiene.md |

## Quality checklist (manual, used by /context-score)
- [ ] every decision has id, date, status, link
- [ ] superseded decisions point to successors
