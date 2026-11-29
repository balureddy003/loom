# Loom: Vision and Strategy

Status: draft v0.1. Market claims are marked "reported" where they come from vendor reports or secondary coverage and have not been checked against the original source.

## Mission and vision

**Pitch:** Loom is the open factory OS that lets anyone make a product with AI agents, run the whole supply chain from order to warranty, and sell the outcome instead of the seat.

**Mission.** Make it possible for any person or organization to build, ship, sell and service a product with a predictable cost and a verifiable result, using the tools they already have, without being locked to one vendor.

**Vision.** In five years, "run it on Loom" means what "ship it in a container" means today: a neutral, portable way to describe how something gets made, checked and delivered. A solo founder, a ten-person services firm and a large enterprise use the same open spec. Each one sees one live view of orders, work in progress, cost, quality, returns and warranty. Software becomes something you order by the result and shaped to one buyer, and the factory behind it is one you can inspect.

## The problem

Agents can already write code. What is missing is everything around the writing.

1. **Outcome pricing is arriving without the machinery to support it.** Buyers increasingly want to pay for results. Analysts report that outcome-based deals are still a minority and that defining and measuring the outcome is the hard part. Early adopters of per-resolution pricing have reported bills their customers could not predict. A priced outcome needs an acceptance test, a cost ceiling and a warranty as one object. Nobody offers that as an open standard.
2. **Software is becoming personalized and disposable.** Cheaper building shifts the hard problem from "can we build it" to "which things should exist, for whom, and when do we retire them." That is a supply chain problem, forward and reverse, not a build problem.
3. **Teams need a control plane over agents, not another agent.** Analyst guidance (reported) tells engineering leaders to build the context, controls and verification that coding agents need, inside a harness the organization owns. Teams run several agents from several vendors. Policy, permissions and verification are rebuilt per tool.
4. **Cost has no owner.** Token spend is reported as a top concern for engineering leaders, and some firms reportedly run with no caps. Usage dashboards show spend. Few tools connect spend to an accepted result, which is the only number a maker or a CFO can act on.

The pattern is the same in each case: execution is crowded, and the layer that ties context, rituals, loops, cost and proof to an order is open.

## Thesis, primitives and supply chain

**Thesis.** Making a product with agents should be run like a factory: orders come in, a bill of materials is fixed, stations do routed work, inspection gates what ships, and returns feed back into the process. Manufacturing already solved how to make variable work repeatable and priceable. Loom brings those mechanisms to digital products first, then to any product.

**Five primitives and one unit of work.** The five primitives describe how work is done. The Outcome Order is the unit of work they all act on, and what a customer buys.

- **Context Engineering.** Versioned Context Packs hold the standard way to build here. They carry quality scores and get written back to after every defect.
- **Agent Harness.** Policies, permissions, sandboxes and verification applied the same way across Claude, Codex, Devin, Cursor and whatever comes next.
- **Loop Engineering.** Plan, act, critique, improve, with explicit contracts and metrics, so a loop knows when to stop and when to escalate.
- **Tokens and Economics.** Cost per accepted outcome, by stage, agent and order, against a ceiling set up front.
- **Meeting Templates.** Structured rituals between humans and agents, such as intake, review and retrospective, with the same standing as Factory Templates.
- **The unit of work: Outcome Order.** Outcome, acceptance test, price, cost ceiling, SLA, warranty and bill of context in one file. Every factory moves work as orders. It is a core object of the spec, not a sixth primitive.

Factory Templates sit above the primitives and package a complete working setup, such as a SaaS squad or a clinic-intake product line.

**Supply chain.** Loom models the chain in plain steps: Plan (weekly production plan, with token and review budget as capacity), Source (approve and score models, tools, data, templates), Commission (prove a factory with installation, operational and performance checks before it takes paid orders), Assemble, Inspect (acceptance tests, first-pass yield), Package (release package with manifest and provenance), Store (build and component registry), Distribute, Sell (Outcome Catalog, billing on accepted outcomes), Deliver and install, Return (return orders with cause codes), Service (warranty and SLA), Retire and recycle (harvest reusable components). A control tower shows all of it at once. Work is make-to-order when personalized and make-to-stock when common. Loom builds Loom as the factory `loom-core`.

### The outcome loop

Loom's unit is not a prompt or a pull request. It is an order that moves through nine stages, and each stage has to survive the next one.

```mermaid
flowchart TB
  subgraph Market["1 · Market"]
    direction TB
    Q["Qualify"] --> P["Quote"] --> F["Fund"]
  end
  subgraph Line["2 · Factory"]
    direction TB
    C["Context"] --> B["Build"] --> V["Verify"] --> S["Signoff"]
  end
  subgraph Trust["3 · Trust and economics"]
    direction TB
    E["Settle"] --> W["Warrant"]
  end
  F --> C
  S --> E
  W -.->|"change, renew or retire"| Q
  V -.->|"fail: rework within the ceiling"| B
  classDef market fill:#e8efff,stroke:#3b5bdb,color:#101a3a;
  classDef factory fill:#e9f8ef,stroke:#2f9e44,color:#0b2e17;
  classDef trust fill:#fff4e6,stroke:#e8590c,color:#3a1c00;
  class Q,P,F market;
  class C,B,V,S factory;
  class E,W trust;
  style Market fill:#f7f9ff,stroke:#c5d2f2,color:#101a3a
  style Line fill:#f2fbf5,stroke:#bfe3ca,color:#0b2e17
  style Trust fill:#fff8ef,stroke:#f1d0b5,color:#3a1c00
```

The loop makes the economic question explicit at every handoff: who is the buyer, what does acceptance mean, what is the ceiling, and what happens after delivery. A stage that cannot answer those questions is not a factory stage; it is a demo.

## Where this goes

Loom has two audiences and one system. Decided 2026-11-28: **one system, narrow public door.**

- **Today, the public message** covers product work only: know what each agent-built result cost, and prove it passed your check, using reusable factory templates for small makers and services firms.
- **Next, the same model for every function.** Marketing, sales, customer success, reliability and operations run as factories on the same primitives and the same unit of work. We prove each one on ourselves first. See [company-os.md](company-os.md).
- **How outsiders get there.** A function factory becomes a public template only after it has run on our own company and met the evidence bar in [company-os.md](company-os.md#what-we-say-publicly-and-when).
- **Why.** The simulated reviewers wanted cost evidence and reusable templates, not a company operating system. A broader public claim would also outrun what we can show.

### One system, two doors

The public door is narrow: a maker or buyer starts with one order. The internal door is broad: every company function runs on the same order and evidence model.

```mermaid
flowchart TB
  B["Buyer<br/>outcome, price, acceptance"] --> O["Outcome Order<br/>contract and bill of context"]
  M["Maker<br/>factory template and line"] --> O
  I["Internal factory<br/>marketing, support, reliability"] --> O
  O --> E["Evidence graph<br/>cost, gates, provenance"]
  E --> R["Receipt<br/>proof to buyer, learning to maker"]
```

The narrow door keeps the public promise honest: one order, one receipt, one place to see cost and proof. The broad door is why the same model can later run every function without inventing a second system. The full argument is in [The Order Is the Factory](whitepapers/01-order-is-the-factory.html).

## Who it is for

The first community is solo makers and small services firms. They feel the pain of unpredictable cost and unproven quality most directly, they can adopt without procurement, and they will share templates. Enterprises follow through platform and finance personas once the spec has proven itself in small teams.

What each gets in 30 days (all hypotheses to validate through interviews):

| Persona | First win within 30 days |
|---|---|
| Founder or solo maker | One Context Pack and one Outcome Order shipped end to end, with cost per outcome visible. |
| Domain expert | A repeatable service (for example a weekly report) defined as an order with an acceptance test, running without writing code by hand. |
| Services firm | A client engagement run as a factory template, with margin per order and a warranty reserve. |
| Outcome buyer | A readable order, a pass/fail acceptance result, and a bill only for accepted work. |
| CTO or VP Eng | One cross-vendor view of agent spend against accepted work. |
| Platform lead | A shared harness policy applied across two agent tools. |
| Eng manager | Cost and first-pass yield per team, plus a stop-the-line rule. |
| Staff engineer | A Context Pack for their area with a quality score that improves from review feedback. |
| Product and design | A meeting template that turns a decision into an order. |
| Security and compliance | A policy pack and an audit trail tied to each order's provenance. |
| Finance or FinOps | Cost per accepted outcome and a budget ceiling that stops runaway spend. |
| Maintainer | A conformance suite and clear contribution path for the spec and adapters. |

## Positioning

- **Execution agents** (Claude Code, Codex, Devin, Cursor) compete on doing the work. Loom does not. It runs them as suppliers under policy and scores them on yield, latency and cost.
- **Agent hubs from platform vendors** (GitHub Agent HQ style) are moving toward multi-vendor orchestration inside one platform. Loom differs by being vendor-neutral, file-based and economic: it spans platforms and ties work to an order and a price.
- **Developer portals** (Backstage, Port, Cortex) catalog services and standardize engineering. Loom borrows the open-core and plugin playbook, and the catalog idea, but its object is the order and the production line, not the service inventory.
- **Measurement vendors** (Jellyfish, DX and similar) report on adoption and spend. Loom produces the same data as a by-product of running work, and attaches it to acceptance, which is what they cannot see from outside.

**Where Loom does not compete.** It is not a coding agent, an IDE, a model provider, a code host, an issue tracker, a CI system, a meeting recorder, a billing processor or a general project manager. It integrates with these and replaces none. If an existing tool does a job well, Loom adapts to it.

## Principles

1. **Open spec, owned by no one.** The community owns the schemas. Tension: commercial sustainability against neutrality. Resolved by keeping the spec and conformance tests permanently neutral and monetizing only hosting and services.
2. **Files in git first.** State is plain files under `.loom/`. Tension: shared state versus portability. Resolved by making the hosted tier a convenience over the same files, never a required store.
3. **Orchestrate, never replace.** Tension: a complete product versus fitting into existing stacks. Resolved by adapters for every external tool and no feature that forces a swap.
4. **Outcomes over activity.** Tension: measuring what is easy versus what matters. Resolved by billing and reporting on accepted outcomes, with activity metrics as diagnostics only.
5. **Nothing ships without passing its test.** Tension: speed versus trust. Resolved by acceptance tests and verification gates that run automatically, with human review reserved for what tests cannot judge.
6. **Cost is a first-class constraint.** Tension: autonomy versus budget. Resolved by cost ceilings per order and a stop-the-line rule any station can invoke.
7. **Useful alone, stronger together.** Tension: broad ambition versus first-day value. Resolved by progressive adoption: one Context Pack is a complete first step.
8. **Dogfood in public.** Tension: marketing versus honesty. Resolved by building Loom as `loom-core` with its real yield, cost and defects visible.

## Open core and business model

Layers: open spec (Apache-2.0, neutral), local-first runtime and CLI (TypeScript), adapters and plugins, a marketplace, and hosted Loom Cloud only for what a repo cannot do (SSO, audit retention, org-wide cost rollups, hosted runners, team dashboards).

**Free forever:** the spec and conformance tests; the local runtime and CLI, including cost tracking, harness policy and acceptance testing; all first-party adapters; the file formats and the right to export everything; the single-maker experience with no usage limits.

**Paid:** Loom Cloud seats or usage for shared state and compliance features, hosted runners, support and SLAs for enterprises, and a marketplace revenue share on commercial templates, policy packs and catalog items. Free community listings stay free.

The model follows the Backstage pattern of open core plus plugins plus a managed offering. Details of how Spotify and others monetize it come from the cited secondary sources and should be confirmed before use in outside materials.

## Success metrics

All targets below are hypotheses, to be revised after the first interview round.

**Community**
- 12 months: 1,000 active runtimes (opt-in telemetry), 50 external contributors, 30 community-authored templates or adapters. (Hypothesis)
- 5 maintainers from at least 3 organizations. (Hypothesis)

**Product**
- Time from `loom init` to first accepted Outcome Order under 60 minutes for a new user. (Hypothesis)
- 60 percent of active makers have a Context Pack with a quality score after 30 days. (Hypothesis)
- Conformance suite covering all five primitives and the Outcome Order with at least two independent implementations of one adapter. (Hypothesis)

**Outcome**
- First-pass yield on `loom-core` orders above 70 percent within two quarters, rising over time. (Hypothesis)
- Cost per accepted outcome falls at least 20 percent over a factory's first 90 days in production. (Hypothesis)
- 20 makers or firms billing real customers on accepted outcomes within 12 months. (Hypothesis)

## Top risks

1. **Model sprawl.** Too many nouns scare new users. Mitigation: keep the primitive list closed at five, with new ideas becoming objects; progressive adoption, one primitive per first win, and cutting any concept that no early user touches.
2. **Platform vendors absorb the control plane.** Agent hubs add policy and cost views. Mitigation: stay neutral and file-based, lead on orders and economics, and make migration in and out easy.
3. **Outcome pricing stays niche.** Reported adoption is still low. Mitigation: ship value without billing first (cost per accepted outcome, acceptance tests), so the pricing layer is optional.
4. **Acceptance tests are hard to write.** If users cannot define "done," orders fail. Mitigation: ship test patterns in templates, and start with outcomes that are objectively checkable.
5. **Cold-start community.** Templates and adapters need contributors before they exist. Mitigation: dogfood `loom-core`, seed first-party templates, and recruit from services firms who benefit directly.
6. **Governance and trust.** Open-core projects lose trust when features migrate to paid. Mitigation: publish the free-forever list, put the spec under neutral governance, and require a public process to move anything between tiers.
7. **Market claims are shaky.** Several figures here come from vendor surveys and secondary coverage. Mitigation: verify against original sources before publishing and avoid building the plan on any single statistic.

## Non-goals

- Building our own coding agent, model or IDE.
- Replacing GitHub, Linear, Jira, CI, Notion or any meeting tool.
- Being a general project management or ERP system.
- Processing payments. Loom records billable accepted outcomes and hands off to existing billing.
- Requiring a hosted account for any core function.
- Guaranteeing outcome quality on behalf of makers. Loom provides the gates, the maker owns the warranty.
- Enterprise-first features before the maker community works.

## Glossary

- **Factory:** a configured production setup for one product line, with stations, policies and templates.
- **Factory Template:** a reusable package that instantiates a factory.
- **Context Pack:** versioned, scored knowledge and standard work that agents and people build from.
- **Agent Harness:** the policies, permissions, sandboxes and verification wrapped around agents.
- **Loop:** a plan, act, critique, improve cycle with a contract and metrics.
- **Meeting Template:** a structured human and agent ritual with defined inputs and outputs.
- **Outcome Order:** the unit of sale, with acceptance test, price, cost ceiling, SLA and warranty.
- **Outcome Catalog:** priced, repeatable outcomes a maker offers.
- **Bill of Context:** the full list of inputs (data, components, models, tools, templates) behind an order.
- **Acceptance test:** the automated check that decides whether an outcome is billable.
- **First-pass yield:** share of orders that pass inspection without rework.
- **Stop-the-line:** a rule that lets any station halt an order when cost or quality breaks its limit.
- **Commissioning:** proving a factory with installation, operational and performance checks before paid orders.
- **Provenance record:** the traceable history of inputs and checks behind a released package.
- **Return order:** a tracked refund, replacement or rework after a rejected outcome.
- **Control tower:** the single live view across orders, stock, spend, returns and warranty.
- **Make-to-order / make-to-stock:** built on request for one buyer, versus built ahead as a reusable part.
- **Loom Cloud:** the hosted tier for shared state, SSO, audit retention and cost rollups.
