# Design: the exception-driven factory

Status: draft v0.1. This is the experience and control design for an AI-native factory. It describes the **target**; a **Today** note after a section says what the runtime does now (runtime as of PR #20; Loom is pre-alpha, and a mechanism with no Today note is not built). It complements [ux.md](ux.md) (surface inventory), [architecture.md](architecture.md) (system boundaries), and the whitepapers in [whitepapers/](whitepapers/README.md).

## Design thesis

The scarce resource is not generated code. It is **human attention**.

An exception-driven factory spends attention on three things: a pre-flight decision, a blocked run, and an acceptance decision. Everything else should be evidence, not conversation. The console is not a chat window with a pipeline behind it; it is an order control room.

## 1. The four-zone control room

The console has four zones, and every zone is a projection of the order and the append-only run events. The console never owns state.

```mermaid
flowchart TB
  A["A · Pre-flight<br/>contract, slice, risk, budget"] --> B["B · Stations<br/>generate, gate, verify, policy"]
  B -->|"all gates pass"| E["Evidence + receipt"]
  B -->|"gate fails"| C["C · Exception<br/>failure, attempt, budget, stop"]
  C -->|"retry"| B
  C -->|"stop"| D["D · Intervention<br/>tighten, expand, take over, amend"]
  D -->|"new attempt"| B
  E -->|"buyer accepts"| F["Settled"]
  E -->|"return"| D
  classDef zone fill:#f8f9fb,stroke:#adb5bd,color:#1b1f24;
  classDef gate fill:#e9f8ef,stroke:#2f9e44,color:#0b2e17;
  classDef exception fill:#fff4e6,stroke:#e8590c,color:#3a1c00;
  class A,B,D zone;
  class C exception;
```

**Zone A is an order pre-flight, not a prompt form.** It shows the buyer, the acceptance test, the price and ceiling, the SLA and warranty, the bill of context, and the risk class before a token is spent. A missing invariant is a blocking clarification, not a generation problem.

**Zone B is a station line, not a log.** The stages are generation, deterministic checks, adversarial verification, and policy/security. Each stage surfaces pass/fail evidence and cost, not raw token streams.

**Zone C is an exception card, not a stack trace.** It carries the failing assertion, the agent's hypothesis, the lines changed in the retry, the attempt count, the remaining budget, and the stop condition. If the same failure repeats, the run stops; it does not spend the retry budget on a loop that is not learning.

**Zone D is a decision surface, not a chat box.** Tighten the constraint, expand the slice with an audited approval, take over the exact branch state, or return/amend the order. Every override records who, why, and when it expires.

## 2. One evidence graph, three projections

The same order and evidence should produce three different views. A single dashboard for all three becomes noise.

```mermaid
flowchart TD
  O["Order + append-only events"] --> E["Evidence graph<br/>gates · cost · provenance · approvals"]
  E --> M["Maker view<br/>stations, retries, budget, asks"]
  E --> B["Buyer view<br/>outcome, price, acceptance, ETA"]
  E --> X["Enterprise view<br/>risk, PO, audit, chargeback"]
  M --> R["Receipt<br/>one verifiable artifact"]
  B --> R
  X --> R
```

- **Maker:** the four-zone control room.
- **Buyer:** what was ordered, what it costs, whether it passed the acceptance test, when it arrives, and what recourse exists. No station internals.
- **Enterprise:** vendor risk, purchase order, tenant isolation, audit export, chargeback and settlement.

The receipt is the bridge. It is the only artifact all three views need to agree on.

## 3. The exception loop

Self-healing is bounded and risk-aware. It is not an infinite retry loop, and it is not allowed in high-risk zones.

```mermaid
flowchart TB
  P["Pre-flight"] --> R["Running"]
  R --> G{"Gates pass?"}
  G -->|"yes"| E["Evidence + receipt"]
  G -->|"no"| F["Exception card"]
  F --> Q{"Retry allowed?<br/>budget, progress, risk"}
  Q -->|"yes"| R
  Q -->|"no"| H["Human intervention"]
  H -->|"decision"| R
  E --> A["Buyer accepts"]
  E -->|"returns"| H
  A --> W["Warranty"]
  W -->|"rework or change"| P
```

Rules:

1. **Budget is reserved before the run.** A display that shows spend after the fact is not a budget.
2. **High-risk failures escalate immediately.** Auth, tenant isolation, billing, destructive migrations and security policy do not self-heal.
3. **No progress means stop.** Same failure twice, or no change in the failing assertion, ends the retry loop.
4. **The failure packet is carried into the next prompt.** A logged critique that is not in the next attempt is not a feedback loop.
5. **Every retry is an event.** Attempt, cost, hypothesis, changed files and stop reason are recorded.

**Today:** rule 1 is built for the runtime loop: before each agent phase it reserves a per-phase estimate as a `reserved` CostEvent, refuses the call when the hold would exceed the ceiling, and writes a `settled` CostEvent plus one ledger actual after the call. The Claude Code adapter also caps each phase to what is left, so a single response can still overshoot its estimate; the settlement records that and stops `over-ceiling`, it does not hide it. Rule 3 is built for the loop: the second identical failing assertion stops the run, as do the iteration limit and `budget.maxWallMinutes`. Rule 4 is built in part: a failing gate's output and the last critique are handed to the next improve or act phase. Rule 5 is partial: each phase and each cost hold/settlement is recorded, and a designed stop writes a redacted exception card next to the order, but there are no per-retry hypotheses, changed-file lists or risk classes. Rule 2 is not built.

## 4. Test integrity is contract integrity

The verifier must be outside the agent's write boundary. The acceptance test is part of the order; changing it is an order amendment, not a CI exception.

```mermaid
flowchart TB
  P["1 · Permissions<br/>read-only tests, CI, verifier"] --> Q["2 · Policy<br/>deny or ask before high-risk"]
  Q --> D["3 · Diff and AST<br/>immutable tests, skips, snapshots, mocks"]
  D --> M["4 · Mutation and coverage<br/>changed lines only"]
  M --> H["5 · Human review<br/>risk and residual evidence"]
  H --> R["6 · Signed receipt<br/>order version, hashes, signer"]
```

What the agent may write: implementation files inside the approved slice.

What the agent may not write: acceptance tests, test fixtures, test-runner config, CI workflows, the verifier, policy files, lockfiles, coverage thresholds, or the evidence log.

If the agent can edit any of those, the gate is advisory. CI is the backstop, not the boundary.

**Today:** only rungs 1 and 2 exist, and only in part. The Claude Code adapter denies agent writes to the factory's `policy/`, `orders/` and `audit/` folders and to `.git`, makes the plan and critique phases read-only, and asks a human before writes to `.github/`, `.claude/` and lockfiles. Acceptance tests, fixtures and test-runner config are **not** protected, so a gate that runs them is still advisory against an agent that can edit them. There is no diff or AST check, no mutation testing, and no immutable test hashes (rungs 3 and 4). Human review is a manual `loom state <id> accepted` (rung 5).

## 5. Receipt anatomy

| Field | Why it exists |
|---|---|
| Order ID and version | Ties the outcome to the agreement |
| Acceptance-test hash | Proves what "done" meant |
| Artifact digest | Proves what shipped |
| Gate results and verifier version | Proves how it was checked |
| Model, prompt and tool versions | Proves how it was made |
| Cost actuals and human minutes | Proves the economics |
| Signer and timestamp | Proves who accepted it |
| SLA and warranty terms | Proves the recourse |

A green PR is not a receipt. A receipt is independently verifiable, exportable, and survives the repository.

**Today:** the receipt (`audit/receipts.ndjson`) records the order id and title, the outcome and acceptance checks, who accepted it and when, cost units and whether they are an estimate, the ceiling, and the latest run (outcome, gates, file). Receipts are hash-chained and run snapshots are self-hashed (see [audit-records.md](audit-records.md)), but the signer is **self-declared** and nothing is signed. There is no acceptance-test hash, artifact digest, verifier version, model version or SLA and warranty terms in it. It is an audit line in a file you control, not an independently verifiable artifact.

## 6. Interaction rules

- **Order state is the only truth.** The console, PR header and receipt are projections.
- **Show evidence before asking for trust.** A status without a link to the gate output is decoration.
- **Collapse noise by default.** Logs, traces and token breakdowns expand on demand.
- **Make uncertainty visible.** Show what was not tested, which mutations survived, and which assumptions remain.
- **No silent overrides.** Expanding the slice, changing the test, or raising the ceiling is an audited decision.
- **No auto-merge in the first version.** A human accepts; the receipt records it.
- **Keep the PR optional.** GitHub is an adapter. Local-first factories need the same gates and receipt without a PR.

## 7. Build order

1. Order pre-flight with risk class and budget reservation.
2. Exception card with a structured failure packet and no-progress stop.
3. Verification ladder with a trusted verifier and signed evidence.
4. Receipt with acceptance and cost.
5. Station telemetry and intervention controls.
6. PR adapter and enterprise projections.

The console is not the first product. The order and the receipt are. The console is how a maker operates them.

## 8. Open questions

- Which risk classes can ever self-heal, and which must always ask?
- Does the buyer see live station progress, or only milestones and the receipt?
- How much of the receipt should be public by default?
- What is the minimum evidence a solo maker will actually produce?
- When does an internal factory need chargeback rather than showback?
