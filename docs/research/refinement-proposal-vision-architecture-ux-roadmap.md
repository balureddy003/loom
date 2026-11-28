# Refinement proposal: vision, architecture, design, UX and roadmap

Status: proposal for maintainer review. It edits no existing doc. Each change below names the file it would land in, and anything touching `spec/`, `policy/` or `.github/` needs human approval.

**Protected-path key.** Every change below lands in the file named in its section heading. Unless a row says otherwise it touches none of `spec/`, `policy/` or `.github/`. Rows that do are marked **spec**, **policy** or **github**, and need human approval. This proposal edits none of them.

Updated after reading the Radar Vol 35 PDF in full for the relevant blips: confidence on A3, A3a, A3b, A5, A6, U3 and V2a is now medium.

Inputs: [radar-vol35-enterprise-context-and-harness.md](radar-vol35-enterprise-context-and-harness.md) (insights R-001 to R-012 and the X post addendum), plus the current `vision.md`, `architecture.md`, `ux.md`, `roadmap.md`, `adopt-extend-differentiate.md` and `reviews/synthesis.md`. The research is desk-level and mostly vendor-sourced, so every change is marked by how much evidence backs it.

## The one-paragraph judgment

The research does not overturn Loom's thesis. It sharpens two things. First, the market is converging on the same two layers Loom already has as primitives: a governed **context layer** and a **harness layer**, with the harness now described as a product that needs an owner, a version and an eval set. Second, containment (sandbox, approvals) is mostly solved inside each vendor's own agent, so Loom's harness value is **cross-vendor policy, evaluation and evidence tied to an order**, not another sandbox. The public headline (cost per accepted outcome, reusable templates for makers) stays. The enterprise layers are worth designing into the spec now and building later, and the claim that anyone wants them is untested.

## 1. Vision (`docs/vision.md`)

All V rows land in `docs/vision.md`. None touches `spec/`, `policy/` or `.github/`.

| # | Change | Evidence | Confidence |
|---|---|---|---|
| V1 | Keep the thesis, the five primitives, the public door and the non-goals. | Nothing in the research contradicts them. | n/a |
| V2 | In the primitives section, define Agent Harness as the eight parts (instructions and skills, tools, permissions and sandboxes, context policy, state, orchestration, evaluation, telemetry) and say Loom's role is cross-vendor policy, evaluation and evidence, not containment. | R-001, R-002, R-004 | medium |
| V3 | State the two layers explicitly: "Context layer and harness layer sit between the order and the agent." One sentence plus the diagram from the research doc. | R-006, R-007 | low to medium |
| V4 | Positioning: add two rows. Cross-vendor harness layers (Omnigent, LiteLLM harness support, Tembo) and context-layer vendors (Atlan, Collibra). Do not write them until their docs are read. | R-005, R-006 | low |
| V5 | Problem section, item 3: add that the open gap is ownership, evaluation and evidence of a harness across vendors. Replace "reported" analyst guidance with the Thoughtworks article as a named source. | R-003 | medium |
| V6 | Risks: add "harness layer is crowded" (cross-vendor products exist) and "enterprise context is a different product from Context Packs". Update risk 3 with the analyst reading that hybrids, not pure outcome pricing, are the near-term norm. | R-005, R-006, R-011 | low to medium |
| V7 | Non-goals: add "an enterprise data catalog or lineage product". Context Packs are repo-scale knowledge. Connect to catalogs through an adapter. | R-006 | medium (it is a scoping choice) |
| V2a | Add the Radar's own advice for an enterprise harness: keep it "thin and federated", share assets through open standards, harvest what works. Position Loom as the neutral spec that federates, not a heavy enterprise harness product. Primary-sourced from the Radar PDF. | R-013 | medium |
| V8 | Do **not** adopt "everyone ships code" or the company-as-a-black-box line as a claim. Keep it as a persona hypothesis (maker and domain expert), with the shadow-IT and review-load risks written beside it. The source is one CEO's article about their own company (Coram AI, read in full 2026-11-28) with no outcome data. | X article, radar Caution items | low |
| V9 | Optional: say that an order should trace to its source signal (a customer call, ticket or meeting), so the chain runs signal to order to released package. Fits the Outcome Order and meeting write-back. | X article ("two truths": customer recording and git SHA) | low |

## 2. Architecture and design (`docs/architecture.md`, `spec/`)

"Design" here means the object model and the runtime design. Items marked **spec** need human approval and an RFC.

| # | Change | Why | Evidence | Confidence |
|---|---|---|---|---|
| A1 | **spec** Stamp `harnessVersion` and `contextVersions` on every provenance record and every cost event, so an output can answer "which harness and which context made this". | R-003 and R-009 call for telemetry linked to a harness version. Provenance is already one of Loom's six owned objects. | R-003, R-009 | medium |
| A2 | **spec** HarnessPolicy gains `owner`, `version`, `blastRadius` (what it may touch), `identity` (whose permissions an agent uses), `separationOfDuties` and `modelRouting` (per station, with cost and residency rules). | The three questions in the Thoughtworks article: who owns it, how do you know the last change helped, what may it touch. The simulated reviewers asked for the identity and separation-of-duties parts independently. | R-001, R-003, `reviews/synthesis.md` change 6 | medium |
| A3 | **policy** (and **spec** if a new gate kind needs a schema change) New verification gate kind `harness-regression`: runs a versioned golden set of about 20 to 30 real jobs when a harness policy, Context Pack or loop contract changes, and on a schedule (nightly or alongside CI, as the Radar suggests). Split it: deterministic guardrails get a TDD-style test suite, non-deterministic skills and plugins get evals. Start as a manual gate in `loom-core` (no runtime needed). | Today gates judge an order's output, not the harness. | R-009, R-014 (PDF) | medium |
| A3a | **spec** (and **policy** for gate definitions) Add a review tier to gates and orders (for example `reviewTier: human-only, human-review, auto-merge`), set by zone (path or object type) and optionally by change classification. Loom's CODEOWNERS gates are already zone-based, so this generalises them. | Risk-tiered human oversight is Trial. Equal-depth review produces approval theater. | R-015 (PDF) | medium |
| A3b | Lands in `factories/loom-core/context/` and `CLAUDE.md` (not protected). Context Pack scoring and CLAUDE.md maintenance: reward deletion, flag contradiction and staleness, and prefer converting instructions into deterministic checks. Re-evaluate packs when the model changes. | Instruction bloat is Caution. | R-016 (PDF) | medium |
| A4 | **spec** Loop contract: write-back and any self-modifying step require three preconditions before they can merge: an eval result, a provenance record and a rollback path. Human approval stays. | Self-improvement drift. Loom already lands write-back as a PR. | R-010 | medium |
| A5 | **spec** if the `context.used` event needs an event schema entry; otherwise runtime design only. Context store: load context per station (progressive disclosure), enforce a per-station token budget, and emit a `context.used` event so quality scoring can compare loaded versus used. Profile before adding any compression, since compression can break prompt caching. | Radar Adopt: progressive context disclosure. Assess: context profiling. Caution: instruction bloat, naive compression. | R-018, R-019 (PDF) | medium |
| A6 | **spec** if cost event fields change; otherwise runtime design only. Cost meter: add per-station model routing (switch at natural boundaries such as a new session, a subagent or the plan-to-build handoff) and report cost and latency per harness version, not only per order. Check that a cheaper tier really lowers tokens. | Radar Caution: blanket frontier model usage. | R-020 (PDF), R-003 | medium |
| A7 | **spec** if the capability list is in a schema; otherwise `adapters/`. Adapter capability `context.source` for external knowledge (catalogs, wikis, tickets) with sensitivity labels carried in. No lineage engine of our own. | Keeps Loom out of the data-catalog market (V7) while allowing enterprise sources. | R-006 | low |
| A8 | Open question, no file yet (would touch **spec** and **policy**). Always-on monitor (a station or an event rule) that can trigger stop-the-line on anomalies such as cost spikes or policy denials. Default-deny and stop-the-line already exist. | The X post's "always-on AI monitors". Unverified. | X post | low |
| A9 | Keep: default-deny (ADR-8), files in git, local-first, adapters not agents, JSON Schema. The research supports none of these being reversed. | | | |

Proposed ADRs (numbers to be allocated, since `adopt-extend-differentiate.md` already proposes 11 to 17): harness as a versioned artifact with owner and golden eval set (A1 to A3); self-modification preconditions (A4); context loaded per station with budgets (A5).

## 3. User experience (`docs/ux.md`, `docs/ux-wireframes.html`)

All U rows land in those two files. None touches `spec/`, `policy/` or `.github/`.

| # | Change | Persona | Confidence |
|---|---|---|---|
| U1 | **Harness page** under Factory floor and Station detail: owner, version, last golden-set result, cost and latency trend, blast radius, and the three questions answered in one glance. Reuses the existing Harness policy screen. | Platform lead, security | medium |
| U2 | Context Pack quality view: add "loaded versus used" and a size warning beside the existing size-fit score. | Staff engineer, platform lead | low |
| U3 | Approval screens must show the diff and the evidence, and record whether the approver opened it. Report approval time and change rate on the Control tower. Show each approval's review tier (A3a) so reviewers see why they are being asked, and send only changes a human can genuinely judge. This is a design guard against human-in-the-loop theater. | Assurance, eng manager | medium (Radar PDF supports the tiering) |
| U4 | Review capacity as a visible limit. If more people ship, the review queue is the bottleneck. Show it beside WIP on the Factory floor. | Eng manager | low |
| U5 | Control tower: add one weekly heartbeat card with cycle time from customer signal to accepted outcome, plus first-pass yield and cost per accepted outcome. Definition of cycle time is itself a candidate RFC. | Strategic | low |
| U6 | Lite mode (already proposed): keep three nouns. Do not surface harness or context-layer vocabulary in lite mode. Makers should never see U1. | Maker | high (consistent with existing reviews) |
| U7 | Do **not** add a data-lineage or enterprise-context explorer screen. | | |

Usability testing should cover U1 with real platform leads and U3 with real reviewers before design is locked, per the experience-first rule in `adopt-extend-differentiate.md`.

## 4. Roadmap (`docs/roadmap.md`, `factories/loom-core/orders/`)

R rows land in `docs/roadmap.md` or new order files, except where marked.

| # | Change | Where it fits | Confidence |
|---|---|---|---|
| R1 | Do not reorder phases. Keep economics and gates before the control tower, and keep Loom Start as the product-experience priority. | M3 to M6 | n/a |
| R2 | Add a small **research order**: five or more real interviews with platform and security leads who run two or more agent tools. Questions: do vendor-native admin controls suffice, who owns the harness, what evidence an auditor asked for, and what they would pay for. | Before any enterprise claim and before M10 | n/a |
| R3 | Add a **kill or pivot criterion**: if most interviewees say vendor-native controls suffice and nobody owns a cross-vendor harness, drop cross-vendor harness policy as a headline and keep it as a spec feature. | Risks table | n/a |
| R4 | **spec** Fold A1 and A2 into the existing M1 spec work as RFCs (spec orders, human approval). Do not build them until M5. | M1, M5 | medium |
| R5 | **policy** (`factories/loom-core/policy/gates.yaml`) In `loom-core` now, as manual gates that need no runtime: a golden job set for the factory itself (A3), and a context-score extension for size and staleness (U2). | Phase 1 dogfood | medium |
| R6 | **spec** (possibly) Add the cycle-time definition as a small spec-and-docs order, so the metric exists before the control tower (U5). | M5 | low |
| R6a | **github** (the CI job) Docs hygiene before adding more docs: turn on the `docs-lint` gate in CI (it has no job today) and prune or consolidate generated Markdown. The Radar lists AI-driven documentation sprawl as Caution, and `docs/` already has 18 top-level files. This proposal and the research doc should themselves be consolidated before merge. | Phase 1 | medium |
| R7 | Keep Marketplace and Cloud triggers as they are. Enterprise features stay a non-goal until the maker community works. R2 can change that, and nothing else here does. | M9, M10 | n/a |

Suggested orders, each separate, each within WIP limits. Prices and ceilings are the `operations.yaml` defaults and sizes are estimates. None is started.

| Proposed order | Type (operations.yaml) | Ceiling | Needs human approval |
|---|---|---|---|
| Platform-lead interview plan and synthesis | improve-docs | 1.5 | no |
| Read Radar PDF, Omnigent, LiteLLM and Tembo docs and update the research doc | improve-docs | 1.5 | no |
| RFC: harnessVersion, owner, identity and modelRouting | implement-spec-schema | 5 | yes (`spec/`) |
| Golden job set and `harness-regression` gate for `loom-core` | write-adr plus gate | 2 | yes (`policy/gates.yaml`) |
| Context-score extension (size, staleness, contradiction, deletion credit) | improve-docs | 1.5 | no |
| RFC: review tier on gates and orders (A3a) | implement-spec-schema | 5 | yes (`spec/`) |
| Turn on the `docs-lint` CI job and prune generated docs | improve-docs | 1.5 | yes (`.github/`) |
| Cycle-time metric definition | write-adr | 2 | no |

## What this proposal does not do

- It does not change the public message, pricing or the maker-first sequence.
- It does not claim enterprises want any of this. The evidence is vendor writing, analyst abstracts and snippets. Interviews (R2) are the real test.
- The X article and the Radar PDF are now read, but both are single-source opinion. Thoughtworks' claims (for example the Claude Code prompt reduction) were not checked independently.
- It still does not cover competitors in depth (Omnigent, Tembo, LiteLLM harness support, Atlan, Collibra), and no interviews were run.
- It does not touch `order/ord_000001-examples`. These files should land under their own order, not on that branch.
