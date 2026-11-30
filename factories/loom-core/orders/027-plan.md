# Plan for ord_000027: signed receipt RFC (item 10, step 1)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `027-signed-receipt-rfc.yaml`. Catalog item: `write-adr` (doc-only route). Placeholder budget units; nothing is billed.

## Scope decision

Item 10 is explicitly two steps. Step 1 is an RFC and schema draft, then **stop for approval; do not edit `spec/`**. Step 2 (emitting and verifying signed receipts) starts only after that approval.

This order is step 1 only. It does not change `spec/`, does not emit a signed receipt, does not add a key trust file to a live factory and does not add a dependency. Draft files live in `docs/rfcs/` and are not loaded by `spec/validate.mjs`.

The design is additive: today's `factories/<factory>/audit/receipts.ndjson` lines stay valid. The signed layer is a new exported Statement plus DSSE envelope for new receipts; old receipts are labelled unsigned legacy, not broken.

## Status checks

- WIP (operations.yaml): 3 total, plan 2, build 2, inspect 2, package 1. Orders 025 and 026 are accepted; 024 is in inspection awaiting an RFC decision. This RFC is one new in-progress order, within limit.
- Dependencies: item 4 (ord_000020, hash-chained audit log) is accepted. The current acceptance receipt in `runtime/bin/lib/write.mjs` and the audit chain docs are the starting point.
- Ceiling: this RFC order has a 3-unit ceiling for step 1. The item 10 implementation ceiling is 12 units and belongs to the later order.
- Protected paths: no change under `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS or `.claude/settings.json`.

## Why this stops at an RFC

A receipt a third party can verify needs a stable statement shape, a versioned predicate type, an artifact digest procedure and a trust model. `spec/` has no receipt object, and `spec/` changes need human approval. Emitting a signature before the object is approved would freeze field names that are hard to change later and would imply a conformance claim the repo cannot back.

The current receipt is one NDJSON line with order id, title, self-declared signer, cost estimate, ceiling and the latest run's gate statuses. It has no artifact digest, no policy digest, no signature and no checkpoint. The RFC keeps that line and adds a separate signed object; it does not rewrite history.

## Route

| Station | Work centre | What happens |
|---|---|---|
| plan | planner | This file; branch created |
| build | builder | RFC, draft Statement and DSSE schemas, proposed decisions-index row; no code |
| inspect | inspector (read-only) | C1 to C6, verdict, minimal fixes |
| release | maintainer | Approve, revise or reject RFC-6; no implementation yet |

No package station: this is an RFC, not a shipped feature. The PR is a draft design record.

## Files touched

- `docs/rfcs/RFC-6-signed-receipts.md` (new)
- `docs/rfcs/receipt.schema.draft.json` (new, outside spec/)
- `docs/rfcs/receipt-envelope.schema.draft.json` (new, outside spec/)
- `factories/loom-core/orders/027-signed-receipt-rfc.yaml` (new)
- `factories/loom-core/orders/027-plan.md` (new)
- `factories/loom-core/orders/ledger.yaml` (one row)
- `factories/loom-core/context/decisions-index.md` (one **proposed** D-016 row)

Not touched: `spec/`, `factories/loom-core/policy/`, `.github/`, CODEOWNERS, `.claude/settings.json`, runtime code. No dependency is added.

## Design summary (details in the RFC)

- **Statement:** in-toto Statement v1 (`_type: https://in-toto.io/Statement/v1`) with `predicateType: https://loom.dev/attestation/receipt/v1`. The subject is the delivered git artifact; the predicate is Loom-specific.
- **Artifact digest:** for a commit or tree, SHA-256 over RFC 8785 canonical JSON of a sorted `git ls-tree -r` manifest (mode, type, object, path). For a diff, SHA-256 over the exact `git diff --binary --full-index` bytes. The commit hash is named in the subject but is not used as the SHA-256 digest.
- **Predicate:** order id/path/digest; acceptance-test digest; per-gate status and output digest; estimated cost and ceiling; model, tool and harness versions; Cedar policy-set digest; run id and times; accepting human and time; audit head and length.
- **Signature:** DSSE envelope, `payloadType: application/vnd.in-toto+json`, payload = base64url of the JCS statement bytes. Ed25519 via `node:crypto` with no dependency. PAE exactly as DSSE 1.0.2 defines it.
- **Trust:** `factories/<factory>/trust/receipt-keys.yaml` holds public keys only (SPKI DER, base64url), owner, validity and revocation. Private keys live outside the repo in a `0600` file. `keyid` is a hint, never the trust decision.
- **Checkpoints:** receipt predicate carries the audit chain head and length; a separately signed `x-AuditCheckpoint` DSSE file binds the same head, length and log path. This detects tail truncation that the unsigned chain cannot.
- **CLI:** `loom receipt keygen`, `sign`, `list`, `verify`. `verify` takes exported receipt, trust file, artifact and optional audit files; it uses no network. Old unsigned receipts are reported as legacy, not invalid.
- **Canonicalisation:** a small in-repo RFC 8785 JCS serializer restricted to valid I-JSON; reject non-finite numbers, undefined, lone surrogates and invalid Unicode. Test against RFC 8785 vectors. If a full JCS implementation is too large, flag a dependency instead of silently using ad-hoc JSON.

## Acceptance checks (restated)

- [x] C1 RFC has problem, goals, non-goals, options with trade-offs, recommended design, compatibility, threat analysis and approval questions.
- [x] C2 Draft Statement schema has the in-toto fields and the required Loom predicate fields; draft DSSE envelope schema has payloadType, payload and signatures; both are outside `spec/`.
- [x] C3 Every item 10 step 2 acceptance condition maps to a planned test.
- [x] C4 Claims are limited: Statement layer and DSSE shape only, no SLSA level, no Sigstore/keyless, no identity proof.
- [x] C5 Diff is limited to the RFC, schemas, order, plan, ledger and decisions index; protected paths untouched; tests and links pass; `git diff --check` passes.
- [ ] C6 Maintainer approves RFC-6 and the spec change before implementation starts.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.3 | Read current receipt, audit chain and RFC-5 format |
| build RFC + schemas | 1.5 | Design predicate, digest procedures, DSSE details and threat model |
| inspect | 0.3 | C1 to C5 plus schema checks |
| release note | 0.2 | PR body and approval questions |
| Contingency | 0.3 | One clarification pass |
| Total expected | 2.6 | Under the 3 ceiling |

Stop rule: if build plus inspection reaches 2.8, package the RFC as-is and report the gap rather than expand it.

## Risks

- **Field names freeze early.** Prefix the predicate type with `v1`; a later incompatible shape gets `v2`, not a silent rename.
- **Digest procedure ambiguity.** The RFC defines the exact manifest and diff commands; a test will recompute both from a fixture repo.
- **False assurance.** A signature proves possession of a key, not that the human is who the name says. The RFC says so and does not claim SLSA or Sigstore.
- **Trust-file tampering.** A local writer can replace the trust file and forge. The RFC proposes protecting `trust/` from agent writes in step 2; that is a separate policy approval.
- **Canonicalisation bugs.** Use published vectors and reject unsupported JSON values; do not claim general JCS support until tested.

## Inspection record

Date: 2026-11-30. Inspector: self-inspection against the acceptance gates; no separate human inspector for this RFC.

- **C1 pass.** `docs/rfcs/RFC-6-signed-receipts.md` has the problem, what exists/does not, goals and non-goals, five options with trade-offs, recommended design, compatibility, threat table and approval questions.
- **C2 pass.** `receipt.schema.draft.json` is JSON Schema 2020-12 for an in-toto Statement v1 (`_type`, one subject, `predicateType` `https://loom.dev/attestation/receipt/v1`) with the required Loom predicate fields. `receipt-envelope.schema.draft.json` covers the DSSE container. Both are under `docs/rfcs/`, not `spec/`, and are not loaded by `spec/validate.mjs`. A temporary Ajv 2020 check compiled both, accepted a complete sample, and rejected a missing `acceptedBy`, a `diff` artifact without endpoints, and a wrong `predicateType`.
- **C3 pass.** Section 8 maps every item 10 step 2 acceptance condition to a planned test: offline verification, artifact digest, gate result, cost, old receipts, key validity, checkpoint truncation, schema fixtures, canonicalization, no secrets, no network and full checks.
- **C4 pass.** The RFC claims the in-toto Statement layer and the DSSE envelope shape only. It explicitly disclaims SLSA levels, in-toto predicate conformance, Sigstore/keyless, transparency logs and proof of human identity.
- **C5 pass.** Diff is limited to RFC-6, the two draft schemas, order 027, its plan, the ledger and one proposed decisions-index row. `spec/`, `policy/`, `.github/`, CODEOWNERS and `.claude/settings.json` are untouched. Runtime 31 files / 388 tests, root 3/3, schema validation 9 schemas, typecheck, lint, relative links 0 broken and `git diff --check` pass.
- **C6 pass.** The maintainer approved all six decisions on 2026-11-30: the `spec/` Statement and envelope schemas, artifact digests + DSSE/Ed25519/JCS with no dependency, the trust file and protected `trust/` path, checkpoints emitted by default with a warning for one release, legacy receipts + `0600` keys outside the repo, and the scope cut (no Sigstore, transparency log, HSM, threshold signatures or SLSA claim). Step 2 moves to a separate implementation order.

Limits: no signature has been produced; the schemas are drafts and are not authoritative; the trust file is not signed and is a local root; the artifact, gate and cost digests prove what was signed, not that the signer was honest. The RFC does not claim SLSA, Sigstore or verified identity.
