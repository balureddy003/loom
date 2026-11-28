# Research synthesis: enterprise context and harness layers (Thoughtworks Radar Vol 35 and market scan)

**Date:** 2026-11-28 **Persona level:** strategic and operational (platform lead, CTO, security), with maker as the entry point **Method and sample:** desk research, secondary sources only, no interviews (n=0) **Real or simulated:** neither. This is a source review, not user research. Every insight below is a hypothesis to test with real people.

Status: draft. Proposes nothing in `spec/`, `policy/` or `.github/`. Anything that would change those needs human approval.

## How far this research went

| Source | Read how | Reliability |
|---|---|---|
| [Thoughtworks Technology Radar landing page](https://www.thoughtworks.com/radar) | Blip names, rings and theme summaries | Primary for ring placement |
| [Thoughtworks, "The harness is a product"](https://www.thoughtworks.com/insights/blog/generative-ai/harness-is-a-product) (C. Geraldo, 2026-11-04) | Read in full | Primary, one vendor's view |
| Radar Vol 35 PDF (56 pages, supplied locally by the maintainer) | Text extracted and the themes plus 17 relevant blip write-ups read in full (pp. 8-9 and the technique blips) | Primary source for what Thoughtworks says. Still one vendor's opinion. |
| Web search on the enterprise context layer | Search snippets only | Mostly vendor marketing (Atlan, Collibra, Infosys) and analyst abstracts (Gartner, behind paywall) |
| Web search on vendor-neutral harnesses | Search snippets only | Vendor blogs and community posts |
| Web search on outcome pricing | Search snippets only | Analyst firms (AlixPartners, Futurum, Bain, BCG), figures quoted from snippets, not checked against the reports |

Ring placements are now confirmed against the PDF: Adopt (Agent sandboxing, Progressive context disclosure), Trial (Risk-tiered human oversight, Self-improving harness, Stateful guardrails, Feedback flywheel, Agent-maintained knowledge bases, Unattended overnight agentic builds), Assess (Agent pipeline responsibility, Agent suggestion box, Context profiling, Enterprise harness, Harness quality evaluation), Caution (Agent instruction bloat, Agent skill cognitive surrender, AI-accelerated shadow IT, AI-driven documentation sprawl, Blanket frontier model usage, Coding throughput as a measure of productivity, Human-in-the-loop theater, Meat proxy, Naive context compression).

No competitor was studied in depth: pages for five products were read in part (matrix in [vision-visual-first.html](../vision-visual-first.html)), with no hands-on use. No customer or share data was gathered, and pricing only where a page showed it. The market section is a landscape sketch, not a market study.

## The picture (first screen)

The two layers sit between the model and the work. Radar and vendors both say that is where enterprise value and failure now sit.

```mermaid
flowchart TB
  order[Outcome Order: outcome, acceptance test, cost ceiling]
  subgraph ctx[Enterprise context layer]
    c1[Business vocabulary, ownership, lineage]
    c2[Policy on what an agent may see]
    c3[Freshness, scoring, write-back]
  end
  subgraph har[Harness layer]
    h1[Instructions and skills]
    h2[Tools, permissions, sandbox]
    h3[Orchestration, state]
    h4[Evaluation, telemetry, cost]
  end
  agents[Claude Code, Codex, Cursor, others]
  order --> ctx --> har --> agents
  agents -->|evidence, cost, provenance| order
```

## Insights

| ID | Insight | Evidence | Confidence | Source type |
|---|---|---|---|---|
| R-001 | The harness is becoming a product that needs an owner, versions, quality gates and a roadmap, not an implementation detail. | Radar Vol 35 names harness engineering a theme. The Thoughtworks article says most organisations have a model strategy but no harness strategy. | medium | vendor (Thoughtworks), secondary on the radar entry |
| R-002 | A harness has eight parts: instructions and skills, tools, permissions and sandboxes, context policy, state, orchestration, evaluation, telemetry. | Same article. | medium | vendor |
| R-003 | Enterprise harness pain is ownership, stale evals, cost and latency, self-improvement drift, shadow IT, and unclear agent identity and permissions. | Same article. | medium | vendor |
| R-004 | Sandboxing and approvals are largely solved inside each major vendor's own agent. The open enterprise gap is governance across vendors, plus context. | Vendor docs summarised in search results say Claude Code and Codex ship OS-level sandboxes and admin-managed policy. Atlan argues the gap has moved to context. | low to medium | vendor, with a conflict of interest (Atlan sells a context layer) |
| R-005 | Cross-vendor harness layers already exist or are announced (Omnigent, LiteLLM harness support, Tembo). The space is not empty. | Search results, not inspected. | low | vendor and community |
| R-006 | "Context layer" is used for governed business knowledge (vocabulary, lineage, ownership, policy) that agents read at runtime. Analysts claim agent projects fail without it. | Gartner abstract (July 2026), Atlan, Infosys, Collibra. No independent benchmark found. | low | analyst abstract and vendor |
| R-007 | A control plane (guardrails, RBAC, audit) and a context layer (definitions, lineage) are distinct. | Atlan's framing. | low | vendor |
| R-008 | Radar warns against agent instruction bloat, naive context compression and human-in-the-loop theater (Caution ring). It recommends progressive context disclosure (Adopt) and context profiling (Assess). | Superseded: first read from blip names and rings only. The PDF was later read and confirms this; see "What the PDF adds". | medium | vendor, primary PDF (Radar Vol 35) |
| R-009 | Evaluation should be a versioned golden set (about 20 to 30 real jobs) run on every meaningful harness change, with cost and latency as first-class metrics. | Thoughtworks article. | medium | vendor |
| R-010 | Self-improving harnesses need three preconditions: an evaluation harness, provenance for each self-authored change, and rollback. Humans approve merges. | Same article. | medium | vendor |
| R-011 | Pure outcome-based pricing is a minority. Hybrids that layer meters on seats are the near-term norm. Measurability of success is the gate. | AlixPartners (4 of 65 firms fully outcome-priced), Futurum (27% of buyers prefer outcome-based, 43% consumption), Bain, BCG. Snippet figures. | medium for direction, low for numbers | analyst |
| R-012 | The harness is described as a lock-in layer. A vendor-neutral spec has a positioning argument. | A community post ("the agent harness is the new lock-in layer"). Not examined. | low | community |

## What the PDF adds (primary source, replaces the names-only reading of R-008)

Paraphrased from the Radar text. Page numbers are in the PDF's own footer.

| ID | What Thoughtworks says | Relevance to Loom |
|---|---|---|
| R-013 | **Enterprise harness (Assess):** the organisation-wide layer agents consume: skills, tools, connectors to internal context, approved technologies, ADRs, path-to-production guidance, hooks and security policies. "Like a developer experience platform, but for agent experience." There is no consensus on how to build it. Advice: share assets through open standards, distribute through an agent plugin marketplace, and **keep it thin and federated**. | Directly relevant. It argues against building a heavy enterprise harness. A neutral file-based spec that federates fits this advice better than a monolith. It also describes organisations building a custom agent on OpenCode, which Loom's "never build an agent" rule avoids. |
| R-014 | **Harness quality evaluation (Assess):** guardrails and harnesses help only if they work. Use plugin or skill evals for the non-deterministic parts and a TDD-style test suite for deterministic guardrails, run nightly or alongside CI. | Supports the `harness-regression` gate idea (A3). Adds a split: deterministic guardrails get tests, non-deterministic parts get evals. |
| R-015 | **Risk-tiered human oversight (Trial) and Human-in-the-loop theater (Caution):** review depth should match what a change could break. Riskiest or least reversible changes go to humans, intermediate ones to human review, low-risk ones auto-merge via CI. Zones in the codebase and LLM-based change classification can set the tier. Reviewing everything equally produces an empty approval step and "an accountability sink". | Loom's `human-review-spec` and `human-review-policy` gates are already zone-based (CODEOWNERS on `spec/`, `policy/`, `.github/`). The research suggests adding an explicit review tier to gates and orders. |
| R-016 | **Agent instruction bloat (Caution):** instructions grow long, contradictory and stale. Convert what you can into deterministic hooks or checks, re-evaluate instructions against each new model and delete what is no longer needed. The Radar reports Anthropic removed over 80% of Claude Code's system prompt for its latest models with no measurable loss (a claim by Thoughtworks, not checked here). | Context Packs and CLAUDE.md can bloat. The scoring rubric should reward deletion. |
| R-017 | **AI-driven documentation sprawl (Caution):** agents and spec tools generate large volumes of unmaintained, contradictory Markdown that wastes agent context. Treat Markdown as a first-class artifact and prune. | A direct risk to Loom's own `docs/`, which already holds 18 top-level files plus subfolders, and to the two research files added in this pass. See the self-check below. |
| R-018 | **Progressive context disclosure (Adopt):** give the model essential context and load more on demand. Keep AGENTS.md lean with links, defer MCP tool and skill costs until used. | Supports loading context per station (A5). Now an Adopt, not a guess. |
| R-019 | **Context profiling (Assess):** measure where tokens go before optimising. Mature tooling does not exist yet. **Naive context compression (Caution):** can break prompt caching and lose information, so profile net cost and accuracy first. | Supports a `context.used` event and cost reporting per context source (A5, A6). |
| R-020 | **Blanket frontier model usage (Caution):** deliberate model choice per task, switching at natural boundaries (new session, subagent, planning-to-implementation handoff). More capable models sometimes use fewer tokens, so profile. | Supports per-station model routing (A6). |
| R-021 | **Coding throughput as a measure of productivity (Caution):** activity metrics such as the share of AI-written code or tokens consumed are poor proxies. Use established frameworks such as DORA metrics and tie improvement to business outcomes. | Supports cost per accepted outcome over activity metrics. The "DORA metrics" pointer is a candidate cross-check for the cycle-time metric. |
| R-022 | **Self-improving harness (Trial) and Feedback flywheel (Trial):** agents analyse traces and propose harness edits. Recommended: bounded experiments with regression tests, humans set objectives and modification boundaries. The flywheel must remove as well as add. | Supports A4. The "remove as well as add" point is new. |
| R-023 | **AI-accelerated shadow IT (Caution):** non-coders building with coding agents produce software without tests, pipelines or observability. Advice: give colleagues environments and enterprise harnesses for safe experimentation, be firm on security, and give useful tools a clear path to support. | Both a risk and an opportunity for the "everyone ships code" persona. The advice is close to Loom's thesis (safe environment plus gates). |
| R-024 | **Unattended overnight agentic builds (Trial):** feature-sized agent work reviewed the next morning. Entry requirements: sandboxed execution, work specified up front, feedback sensors, and a tested harness to validate changes instead of line-by-line review. **Agent pipeline responsibility (Assess):** put build status in the agent's context and enforce rules with pre-push and server-side gates. | Describes the prerequisites Loom's orders (acceptance test, gates, cost ceiling) are meant to supply. Useful for the "Plan" capacity idea: review capacity as a limit. |
| R-025 | **Agent sandboxing (Adopt):** a sensible default for all agents, with a risk-based approach informed by threat modelling. **Stateful guardrails (Trial):** check whole conversations, not single messages, as a runtime gate. | Confirms default-deny sandboxing as a baseline. Stateful guardrails are a candidate gate kind, not yet designed. |

Where this changes earlier insights: R-008 (instruction bloat, compression, theater, progressive disclosure, profiling) moves from names-only to primary-sourced. R-004 (sandboxing is mostly solved) is consistent with the Radar placing sandboxing in Adopt. R-001 and R-003 are confirmed by the theme text ("the harness is a living asset that requires ongoing ownership and maintenance").

Self-check against R-017: this research pass added two long Markdown files to `docs/research/`. Under the Radar's own warning they should be pruned or consolidated before merging, and the `docs-lint` gate has no CI job yet.

## Opportunity map

| Opportunity | Who has the need | Evidence | Frequency |
|---|---|---|---|
| One harness policy applied across several agent tools | Platform lead, security | R-004, R-005 | Unknown |
| A named owner, version and changelog for the harness, with a golden eval set | Platform lead, CTO | R-001, R-003, R-009 | Unknown |
| Telemetry that links each output to a harness version and context version | Assurance, finance | R-003, R-009 | Unknown |
| Governed, scored, fresh context with a write-back path | Staff engineer, platform lead | R-006, R-008 | Unknown |
| Cost per accepted outcome, not tokens or acceptances | CTO, finance | R-003, R-009, R-011 | Unknown |

"Frequency" is unknown because no interviews were run.

## How Loom maps to each layer

Facts below come from `docs/architecture.md`, `docs/vision.md` and `docs/adopt-extend-differentiate.md`. The runtime does not exist yet, so the "Loom has" column describes the design, not shipped behaviour.

### Enterprise context layer

| Need from research | Loom design today | Gap |
|---|---|---|
| Versioned, owned, scored knowledge | Context Pack with owner, quality score, freshness, write-back mode | Scoring is manual (`/context-score`). No size or bloat check (R-008). |
| Only load what the task needs | Bill of Context lists pack versions per order | Not framed as progressive disclosure. No profiling of what was actually used (R-008). |
| Sensitivity and who may see what | Packs carry sensitivity labels. Write-back cannot raise sensitivity. | No enterprise-scale source connectors. Business vocabulary and lineage are out of scope today. |
| Control plane versus context | Harness policy and Context Pack are separate objects | The distinction is not documented as such (R-007). |
| Governed freshness and write-back | Write-back lands as a reviewable PR | Untested at scale. |

Loom's context layer is repo-scale knowledge (conventions, decisions, how to build here). The vendor "context layer" pitch is enterprise data knowledge (schemas, lineage, definitions). These overlap but are not the same product. This is an open question (see below), not a settled positioning.

### Harness layer

| Thoughtworks harness part | Loom design today | Gap |
|---|---|---|
| Instructions and skills | Context Packs, `.claude/` agents and skills | No plugin versioning or compatibility policy |
| Tools | Adapters (MCP proposed in the adopt-extend note) | Not built |
| Permissions and sandboxes | Harness policy, default-deny (ADR-8), sandbox `process`, `container` or `vm` | Not built. Identity and separation-of-duties rules are not in the policy schema. |
| Policy on what context is seen | Bill of Context plus sensitivity labels | No per-agent context policy beyond labels |
| State and orchestration | Station runner, loop contracts | Not built |
| Evaluation | Verification gates, acceptance test per order | Gates evaluate an order's output, not the harness. No golden set and no regression run on harness change (R-009). |
| Telemetry | Event log, cost events | No link from an output to a harness version (R-003, R-009). |
| Ownership | `owner` on packs, CODEOWNERS on policy | No named owner for the harness as a whole. |
| Self-improvement | Loop contract improve step, write-back as PR | The three preconditions (eval, provenance, rollback) are not explicit (R-010). |

## What we do not know

| Question | What would answer it |
|---|---|
| Do real platform leads want a vendor-neutral harness policy layer, or do vendor-native admin controls suffice? | 5 or more interviews with platform and security leads at firms running two or more agent tools |
| Is Loom's context layer a repo-scale Context Pack product, or does it need enterprise data context to be taken seriously? | The same interviews, plus a look at what Atlan, Collibra and similar products actually ship |
| What do Omnigent, Tembo and LiteLLM harness support actually cover, and how do they price? | Partly read at page level (see the matrix in the vision page). Enterprise and per-harness pages, hands-on use and Omnigent hosting pricing are not done. |
| What do the Radar write-ups for the blips not read say? | Done for the 17 relevant blips (see "What the PDF adds"). The other blips in the 56 pages were not read. |
| Which Gartner and AlixPartners claims hold up against the original reports? | Read the originals. Both are paywalled or unread. |
| Is the "thin and federated" enterprise harness advice (R-013) compatible with a Loom that also has a policy engine and gates? | Design review against `architecture.md` section 6. |
| Does outcome pricing apply to enterprise buyers of a harness layer, or only to makers and services firms? | Interviews. The simulated reviews in `docs/reviews/` favoured cost evidence over outcome pricing. |

## Implications

None of these is a requirement yet. Each would need a PRD ID and, where it touches `spec/`, human approval.

1. **Candidate requirement: harness as a versioned product.** A `HarnessPolicy` version stamped on every output's provenance, so an order can answer "which harness made this". Touches `spec/`. Fits the provenance object already in the six owned things.
2. **Candidate requirement: golden eval set for the harness.** A gate that runs a small set of real jobs on any change to harness policy or packs. Fits the existing gate model. Could start as a manual gate with no spec change.
3. **Candidate requirement: context bloat and usage check.** Extend `/context-score` with pack size, staleness and contradiction checks, and later with measured usage. No spec change needed to start.
4. **Candidate requirement: identity, separation of duties and model-routing rules in the harness policy schema.** Already proposed by the simulated reviewers (`docs/reviews/synthesis.md`, change 6). R-003 and R-004 support it. Touches `spec/`.
5. **Candidate requirement: self-improvement preconditions.** Make eval, provenance and rollback explicit conditions for loop write-back. Touches loop contracts.
6. **Positioning question, not a requirement.** The sources suggest sandboxing is not where the gap is (R-004). Loom's harness pitch should lean on cross-vendor policy, evaluation and evidence, not on containment. Test this with interviews before changing the vision.
7. **Do not change the public headline** on this evidence. Per `docs/vision.md` the public door is cost evidence and templates for makers. This research is about the enterprise layers and is not yet validated.

## Addendum: "What Happens When Everyone in Your Company Can Ship Code?"

Source: an 8-minute X article by Ashesh Jain, CEO of Coram AI, posted 2026-11-28, read in full in the browser pane. It describes one company's own practice. It gives no defect, security-incident or throughput data, and the author sells a product, so treat it as one practitioner's account. Confidence: low. (An earlier version of this addendum rested on a pasted summary. This version is from the article itself.)

What the article says:
- **Black box:** a company has one input (what customers say, kept as call recordings) and one output (the product, kept as git SHAs). Everything between is "someone's interpretation", so the job is to shorten the path.
- **Everyone ships:** at Coram designers, PMs and marketing ship to production, and finance built its own app. Managers keep their hands on the keyboard. Engineers build the agents, safeguards and tests that let others ship.
- **Security:** zero trust. Access is minimal, almost nobody can reach customer data, and open-source security models run on infrastructure and endpoints around the clock.
- **Company knowledge:** a go-to-market bot indexes everything known about every customer and deal and answers in Slack. AI scores every sales call against the customer's pain, budget cycle and timeline. Marketing agents watch for signals and personalise each email.
- **Speed:** measure in days and hours, and keep asking why a task can't take less.
- **Weekly heartbeat:** 7 or 8 numbers (meaningful meetings, pipeline by source, stage movement, revenue, hiring, collections, burn). Targets come from a model of the business, built over 6 to 7 months of measurement. A miss is a "code red". The author says a Q1 hiring goal was missed by 80% because there was no weekly signal.
- **Pull goals forward:** go-to-market staff are paid on this month's goal but pushed to hit the goal for one or two months out.

| Claim | Loom today | Reading |
|---|---|---|
| Non-engineers ship code | Maker and domain-expert personas, lite mode (proposed) | Matches the maker promise. Raises review load, which the radar flags (Caution: human-in-the-loop theater, AI-accelerated shadow IT). |
| Signals in, product out | Outcome Order intake, supply chain model | Matches the order as the unit of work. |
| Engineers own agents, tests, safeguards | Harness policy, gates, Context Packs | Same split as the Thoughtworks harness-owner argument (R-001). |
| Zero-trust plus always-on monitors | Default-deny policy (ADR-8), stop-the-line | Default-deny is designed. An always-on monitoring station is not specified. |
| GTM bot, call scoring | Function factories in `docs/company-os.md`, proved on ourselves first | Outside the public door today. Do not claim it. |
| Weekly heartbeat metrics | Weekly Plan, control tower | Designed, not built. |
| Feedback to shipped code fast | Return orders, write-back, loop contracts | Designed, not built. No cycle-time metric defined. |

Additional points from the full article:
- **Two truths:** "git SHA plus customer recording" is close to Loom's provenance (what built this) plus the Bill of Context (what the customer said). It supports tying every order to a source signal, which `Outcome Order` does not require today. Candidate field: a link from an order to its originating customer signal.
- **Company-wide knowledge index:** the GTM bot is an enterprise context layer in practice (R-006). It is built in-house. This is the strongest hint in the research that enterprise context is a real need, and also that some firms build it themselves rather than buy it. One data point.
- **The heartbeat needs a model of the business** to say what "good" looks like. Loom's Plan and cost ceilings are per order. There is no company-level target model to compare a weekly number against.
- **Pay tied to early delivery** is an incentive design outside Loom's scope. Not a requirement.
- **Risks the article does not discuss:** review load, quality of non-engineer changes, and how errors are caught. Radar Caution items (human-in-the-loop theater, AI-accelerated shadow IT) apply.

Implications (hypotheses): a candidate cycle-time metric from customer signal to accepted outcome, reported weekly; an optional `source` link from an order to its customer signal. Neither is a requirement yet.

## Method notes

- Searches were run on 2026-11-28 with a general web search tool. The market claims rest on result snippets and the vendor pages named above. The Thoughtworks article, the Radar PDF (relevant blips) and the Coram article were read in full. No claim was verified against a second independent source.
- Bias risks: Thoughtworks sells services around harness engineering. Atlan, Collibra and Infosys sell context products. Omnigent, Tembo and LiteLLM are products in the space. Analyst figures were read through search snippets.
- The simulated reviewers in `docs/reviews/` were not real either. The two together are not validation.

## Suggested next steps (for a human to decide)

1. Done: the Radar PDF is read (see "What the PDF adds").
2. Finish reading the docs of Omnigent, LiteLLM harness support and Tembo (enterprise, security and per-harness pages) to see how much of the harness layer they already cover.
3. Run 5 or more real interviews with platform leads, using the questions above.
4. Open one order per accepted candidate requirement. Do not fold them into order 001.
