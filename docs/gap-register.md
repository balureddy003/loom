# Gap register and draft orders

Status: proposal for maintainer review. As of `main` at `4e6a670` (2026-12-01). It edits no existing file. Nothing here is built by this document.

How it was made. A 19-gap list written before orders 17 to 27 merged (two sections: "understanding survives the creator", and analyst-identified gaps) was re-checked against `main`: the order ledger (`factories/loom-core/orders/ledger.yaml`), the merged PRs, `docs/rfcs/`, `docs/software-continuity-architecture.md` and `factories/loom-core/policy/gates.yaml`. Six gaps from an architecture review of the runtime were added. "Accepted" below means the ledger says so; I have not re-run the tests or read the shipped code. Ledger actuals are all marked estimates.

## 1. Roadmap items: where they stand on `main`

| Item | What | Order | Ledger state |
|---|---|---|---|
| 0 | Verify open questions | ord_000016 | accepted (PR #39) |
| 1 | Fail-closed Cedar hook | ord_000017 | accepted (PR #40) |
| 2 | Path and protected-file layer | ord_000018 | accepted (PR #41) |
| 3 | Sandbox profiles | ord_000019 | accepted (PR #42) |
| 4 | Hash-chained audit log with redaction | ord_000020 | accepted (PR #43) |
| 5 | Pre-spend budget | ord_000021 (RFC-4), ord_000022 | both accepted; ord_000022 merged in PR #47 |
| 6 | Journaled steps and resume | ord_000023 | accepted (PR #49) |
| 7 | Deferred approvals | ord_000024 (RFC-5) | in-inspection; RFC-5 and the draft approval schema await maintainer approval |
| 8 | Gate hardening | ord_000025 | accepted (PR #52) |
| 9 | Golden-set eval runner | ord_000026 | accepted (PR #54) |
| 10 | Signed receipt | ord_000027 (RFC-6), ord_000028 | both accepted; ord_000028 (DSSE, Ed25519 trust, checkpoints, offline verification) merged in PR #59 |
| 11 | Pack hygiene | ord_000029 (RFC-7), ord_000030 | both accepted; implementation merged in PR #62 |
| 12 to 15 | Plugin contract, Loom MCP server, OTel exporter, catalog and templates | none | not filed |

Consequence: any note saying items 5, 6, 9, 10 or 11 are blocked or unbuilt is out of date. Items 12 and 14 have no remaining dependency on unbuilt work.

## 2. Gap register (25 gaps)

Statuses: **Addressed** (a ledger-accepted order covers it), **RFC awaiting approval**, **Proposed** (architecture or design text only), **Planned** (on the roadmap, no order yet), **Partly addressed**, **Open** (needs a decision or approval), **Not on roadmap**.

### A. Thesis gaps: "understanding survives the creator"

| # | Gap | Status | Evidence and next step |
|---|---|---|---|
| 1 | Decision Record for produced software | Proposed | Covered in `docs/software-continuity-architecture.md` (a proposed architecture with a SoftwareAsset and ContinuityRecord, not implemented). No order or schema. Next: the first continuity slice (draft order B). |
| 2 | Packs are checked for existence but never injected | Partly addressed | ord_000030 (pack hygiene) added an index and checks. I did not verify whether pack bodies are now loaded into runs. |
| 3 | Pack hygiene (owner, reviewBy, expiry, provenance) | Addressed | ord_000029 (RFC-7) and ord_000030 accepted; fields, index, stale check, diff lint and ablation per the ledger. I did not read the shipped code. |
| 4 | Conversation capture (meeting write-back wired into the loop) | Not on roadmap | The continuity doc may cover part of it; I did not read it in full. |
| 5 | Upgradeable template instances | Planned | Item 15 step 2, which needs item 12 (not filed). |
| 6 | Gate commands and CI wiring | Open | `gates.yaml` on `main` has no `command:` fields (checked). Changing it needs approval for `policy/`, and a CI job needs approval for `.github/`. Draft order A. |
| 7 | Handover artifact | Proposed | Continuity doc section 6, "Handover as a test, not a document". No order. |

### B. Analyst-identified gaps: "world-class"

| # | Gap | Status | Evidence and next step |
|---|---|---|---|
| 8 | Security verification gate on produced code | Not on roadmap | Highest value for the credibility of "accepted". Draft order A. |
| 9 | Compliance evidence export | Not on roadmap | Receipts are now signed (gap 10), so this is unblocked. Keep it an evidence export, not a compliance claim; mapping to any framework or law needs counsel. Draft order D. |
| 10 | Signed receipts and checkpoints | Addressed | ord_000027 (RFC-6) and ord_000028 accepted; DSSE, Ed25519 trust, checkpoints and offline verification per the ledger. I did not read the shipped code or check key distribution. |
| 11 | Human-AI boundary records | RFC awaiting approval | RFC-5 (ord_000024, in-inspection). |
| 12 | Provenance in release packages | Planned | Item 10 is accepted, so this is unblocked. |
| 13 | Published proof metrics | Not on roadmap | A publishing task, not a build. Draft order C produces the data. |
| 14 | Calibrated cost units | Not on roadmap | Every ledger actual is marked `estimated: true`. One calibration run against provider usage would calibrate them. Draft order C. |
| 15 | True-cost view (rework, warranty exposure) | Not on roadmap | Small UI addition. |
| 16 | Adapter neutrality made explicit | Planned | Item 12a (RFC). Buildable now. |
| 17 | A real warranty event | Open | Business decision, gated on leaving Commissioning. |
| 18 | 60-second try experience | Open | `ord_000005` (hosted slice feasibility) is `ready` but marked blocked on the founder guide. |
| 19 | One concrete handover case study | Not on roadmap | Needs a real order run long enough. Draft order C. |

### C. Added from the runtime architecture review

| # | Gap | Status | Evidence and next step |
|---|---|---|---|
| 20 | Policy enforcement for non-Claude agents | Partly addressed | Hook fail-closed (017), path guard (018) and sandbox profiles (019) are accepted. Other agents still run through the command executor with no policy; needs the adapter contract (item 12). |
| 21 | Crash safety and an answer channel for "ask" | Partly addressed | Journaled resume (023) accepted. The channel for answering deferred approvals waits on RFC-5 approval. |
| 22 | One shared `ledger.yaml` | Open | Not addressed. Consistent with, but not proof of, contention: the history has separate "accept ord_..." chore PRs (#48, #50, #53, #55, #58). A data-layout decision, possibly touching the spec. |
| 23 | The runtime trusts agent-written files | Addressed | ord_000018 accepted. I did not verify whether agent-written YAML is schema-checked before use. |
| 24 | Gate quality (seeded defects, protected verifiers) | Addressed, with a caveat | ord_000025 accepted, but with no gate commands configured (gap 6) its effect on real gates is unclear. |
| 25 | Observability (traces, logs) | Planned | Item 14. Low priority. |

Counts: Addressed 4 (3, 10, 23, 24), Partly addressed 3 (2, 20, 21), RFC awaiting approval 1 (11), Proposed 2 (1, 7), Planned 4 (5, 12, 16, 25), Open 4 (6, 17, 18, 22), Not on roadmap 7 (4, 8, 9, 13, 14, 15, 19). Total 25. None of the rows marked Planned has an order yet. "Addressed" means a ledger-accepted order covers it, not that I verified the code.

## 3. Draft orders (to file with `/plan-order`; not filed here)

I did not create order files, to avoid clashing with ids or the ledger and the WIP limit. Ceilings are my estimates in the factory's budget units.

**A. Gate commands for produced code, including a security gate** (gaps 6, 8, 24)
- Outcome: the gates in `policy/gates.yaml` have real `command:` entries, and a security gate runs existing scanners as gate commands: secrets (for example gitleaks), dependency audit (OSV-Scanner), static analysis (Semgrep), SBOM (Syft). Loom writes no scanner code; it records results in the run record.
- Acceptance test: each scanner has a seeded-defect fixture it must reject and a clean fixture it must pass; results appear in the audit run record; each scanner's licence and version is recorded in the PR (I have not checked these today); a gate with no command still reports "manual", never "pass".
- Approvals: the `policy/gates.yaml` change (human), a CI job if added (human, `.github/`), and any new tool as a flagged dependency.
- Suggested ceiling 10. Risk: medium (scanner noise, install weight).

**B. First continuity slice** (gaps 1, 7, and maybe 4)
- Outcome: the first slice named in `docs/software-continuity-architecture.md` section 10, drafted as an RFC and example objects (SoftwareAsset, ContinuityRecord) for approval.
- Acceptance test: take it from section 11 of that doc, which I did not read in full; at minimum, schemas parse and have at least two valid and two invalid examples each.
- Approvals: any change under `spec/` is human-approved. Suggested ceiling 6. Risk: medium.

**C. One real order, end to end, with a published receipt** (gaps 13, 14, 19)
- Outcome: a non-trivial order on a real repository, run with real Claude Code, accepted by a human, with receipt, audit files, cost estimate against actual provider usage, and every failure kept, plus a short honest write-up.
- Acceptance test: the receipt and audit files are exported and verifiable with the current tools; estimate versus actual usage is recorded; the write-up lists what failed.
- Needs: a spend limit on the account and your choice of target. Suggested ceiling set by you (real money). Risk: low to build, high to learn from.

**D. Compliance evidence export** (gap 9); receipts are now signed (ord_000028)
- Outcome: an export of receipts, audit and policy as plain files a reviewer can read, with no compliance claim.
- Acceptance test: an exported bundle verifies offline; no statement of compliance with any framework.
- Suggested ceiling 5. Risk: low.

## 4. What I did not verify

I did not read the shipped code for orders 17 to 27, run the tests, or read the continuity doc beyond its outline and opening. I did not check the licences or current versions of the scanner tools named in draft order A. The state in section 1 is from the ledger and PR titles and can be wrong if the ledger is.
