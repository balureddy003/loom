# Adopt, extend, differentiate

Loom should be customizable end to end and pleasant to use, without rebuilding anything the open-source world already does well. It should still be unmistakably itself. This note sets the rule for that and applies it layer by layer. Everything here is a proposal, and the choices marked "general knowledge" were not researched in this pass.

## The rule

**Design the experience first, for every level of persona. Then adopt the commodity, extend through standard seams, and own only the model.**

Technology choices follow the designed experience, never the other way round. If a component does not serve a designed moment for a named persona, it does not go in.

Loom builds six things and adopts the rest:

1. The **Outcome Order**: an acceptance-tested, priced, cost-ceilinged unit of sale.
2. The **Bill of Context**: every input to a unit, versioned and scored.
3. The **factory lifecycle**: commissioning checks before a factory takes paid orders.
4. **Cost per accepted outcome**: cost events joined to acceptance results.
5. **AI provenance**: which context, model and agent made a unit. Reviewers of this work found no standard predicate for AI-authored code, so this is open ground (see [TODO Group](https://todogroup.org/blog/2026-07-14-verifiable-provenance-ai-assisted-contributions/)).
6. **Meeting templates with write-back** into context.

The product is the join between these: order, cost, acceptance, provenance and context in one record. No existing tool joins them, so that is where Loom is unique.

**Test for any new feature.** First, which persona's designed moment does it serve? If none, stop. Then: does a proven open-source project already do this? If yes, integrate it. If no, and it is one of the six, build it. If no and it is not one of the six, defer it.

## Experience comes first, at every level

Loom has five levels of persona. Each gets a designed experience before any architecture, schema or component choice is made for them. The personas are the ones in [the blueprint](community-blueprint.html) and [ux.md](ux.md).

| Level | Who | Experience promise | Moments to design | Primary surface | Customizes at ring |
|---|---|---|---|---|---|
| Strategic | CTO, VP Eng, founder as owner, finance | One screen answers whether AI spend is turning into outcomes | Weekly cost review, margin check, pricing decision | Control tower, Economics | 1 |
| Operational | Eng manager, platform lead, delivery lead, product | Run the week, see what is stuck, stop the line without hunting | Planning, stuck-order triage, stop-the-line, handoff | Factory floor, Meeting runner | 1, 2 |
| Maker | Solo founder, staff engineer, domain expert, maintainer | First accepted outcome within hours, with no new vocabulary | First order, first loop, first accepted result | CLI lite mode, Order detail, Context Pack | 2, 3 |
| Buyer | Outcome buyer, client | Know what I get, by when, and what happens if it is wrong | Quote, acceptance, return | Quote and order status | 1 |
| Assurance | Security, compliance, auditor | Evidence arrives without being asked for | Audit request, incident review, release approval | Provenance and evidence views | 3, 4 |

Platform and tooling teams extend at rings 3 to 5. Everyone else should never need to leave rings 1 to 3.

### How the work is ordered

1. **Experience brief per persona level.** One page: the promise, the moments, the success measure (task success rate and time to first value), and what the persona must never have to learn.
2. **Journey and prototype.** Clickable prototypes come before schemas or runtime code. [ux-wireframes.html](ux-wireframes.html) is the starting point.
3. **Usability test with real people** from that level, using the 5-task plan in [ux.md](ux.md).
4. **Then** architecture, schema and component choices, each traced back to the experience requirement it serves.
5. **Experience acceptance** joins the definition of done. A milestone passes only when its persona-level task is completed in a test, not when its code merges. The roadmap's exit criteria should carry this.

In the `loom-core` factory, the Design station comes before Build, and the inspector checks the experience criterion alongside the acceptance test.

## What to adopt, layer by layer

Each choice below serves an experience in the table above. If it does not, remove it.

| Layer | Adopt | Loom adds | Notes |
|---|---|---|---|
| Spec format | JSON Schema 2020-12 (already chosen) | The object model | Keep. Schema-driven forms (for example JSON Forms or react-jsonschema-form, general knowledge) can render UI for any schema, including customer extensions. |
| Agent tool access | [MCP](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation), now under the Linux Foundation's Agentic AI Foundation | Harness policy around tool calls | Adapters should be MCP servers or clients where they can. This replaces the custom JSON-RPC adapter host in the current architecture. |
| Agent-to-agent | [A2A](https://linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year), reported at v1.0 in April 2026 | Order and station context | Adoption figures are the foundation's own. Use it only when agents on different stacks must hand off work. |
| Telemetry and cost | OpenTelemetry GenAI conventions, exported as OTLP | Join to the Outcome Order | The conventions are still in Development status ([review](https://dev.to/azena-ai/opentelemetrys-genai-semantic-conventions-are-not-stable-yet-heres-what-actually-shipped-in-2026-3mke)), so pin a version and isolate it behind an exporter. Keep Loom's own event log as the source of truth. |
| Cost capture | LiteLLM as an optional gateway, Langfuse as an optional observability sink | Cost per accepted outcome | [Langfuse is not a gateway](https://langfuse.com/resources/engineering/llm-gateway). Do not build a gateway or a trace viewer. |
| Policy | A policy engine behind an interface. Cedar is the leading candidate for per-tool-call decisions, used by [Amazon Bedrock AgentCore](https://aws.amazon.com/blogs/security/why-policy-in-amazon-bedrock-agentcore-chose-cedar-for-securing-agentic-workflows/) and the [Strands SDK](https://strandsagents.com/docs/user-guide/concepts/agents/interventions/cedar-authorization/). OPA is the general-purpose alternative ([comparison](https://osohq.com/learn/opa-vs-cedar-vs-zanzibar)). | Station and order context in decisions | Most sources are vendor blogs. Spike both before choosing. |
| Provenance and tamper evidence | in-toto, SLSA and Sigstore | A Loom predicate for AI context | Signed attestations and a transparency log answer the regulated reviewer's request without a custom hash chain. See [Red Hat](https://next.redhat.com/2026/08/07/supply-chain-provenance-for-ai-agent-identity/) on agent provenance. |
| UI extension model | The pattern from Backstage's [frontend system](https://backstage.io/docs/frontend-system/architecture/index): plugins contribute extensions to a tree, and apps override them. Its new system is at [release candidate for 1.0](https://backstage.io/docs/releases/v1.49.0/). | Control tower, factory floor, order views | Copy the pattern. Do not fork Backstage. Shipping Loom as a Backstage plugin set is a distribution option worth testing. |
| UI components | React, Vite, Tailwind, Radix with shadcn/ui, TanStack Table and Query, React Flow for the factory line, Storybook (general knowledge) | The factory-floor and control-tower screens | Build no component library, no chart library, no editor. |
| Theming | Design tokens in the W3C format (general knowledge) | The Loom visual language | Customers theme through tokens, not CSS forks. |
| CLI | A framework with a built-in plugin system, such as oclif (general knowledge) | Command grammar and `--json` contract | Custom commands become plugins. |
| Workflow execution | Run loops on GitHub Actions, Dagger or a durable engine through an adapter | A simple local runner as default | Do not write a workflow engine. |
| Scaffolding | A templating engine such as Copier or Cookiecutter (general knowledge) | Lifecycle and commissioning on top | Instantiating a Factory Template should reuse one. |
| Auth for Cloud | OIDC with an existing provider | Nothing | No custom identity system. |
| Docs site | Docusaurus or Astro Starlight (general knowledge) | Nothing | |

Check each license against Apache-2.0 compatibility before adopting. Several of these are vendor-led projects.

## The customization model: five rings

Each ring is more effort and more power than the one before. Everything lives in files in git, so it can be diffed, reviewed and rolled back.

1. **Configure.** Profiles and values: Lite, Studio, Enterprise. A profile is a bundle of settings, not a fork. Theme tokens live here.
2. **Compose.** Factory templates, context packs, loop contracts, meeting templates, policy packs and catalog items from the marketplace or your own repo.
3. **Extend the schema.** Add your own fields under a namespaced `extensions` block that references your own JSON Schema. The UI renders them automatically. This is the most important missing seam (see below).
4. **Plug in.** Adapters (MCP), custom gates, stations, policy engines, event sinks, CLI commands and UI panels, each against a stable interface with a conformance test.
5. **Replace.** Swap a whole component behind its interface: the runner, the policy engine, the store, the UI shell.

Rules that keep this safe: stable interfaces carry a stability tier (stable, beta, experimental). Extension names are namespaced to avoid collisions. Customizations never edit core files. Every extension point has a conformance test.

### Customizable at every supply-chain stage

| Stage | What you can customize | Mechanism |
|---|---|---|
| Plan | Capacity rules, forecasting source, what is made to stock | Config, plugin |
| Source | Supplier list, scorecard metrics, approved models | Policy pack, extension fields |
| Commission | Check definitions, pilot size, release criteria | Template, custom gate |
| Assemble | Stations, routing, work centers, which agent runs what | Template, adapter |
| Inspect | Acceptance tests, gates, yield targets | Custom gate, plugin |
| Package | Release manifest, docs, licence, provenance fields | Extension fields, plugin |
| Store | Registry backend, shelf-life rules | Replace |
| Distribute | Channels and delivery targets | Adapter |
| Sell | Catalog, pricing model, billing hand-off | Catalog items, adapter |
| Deliver | Install and onboarding steps | Template, adapter |
| Return, Service | Return reasons, warranty terms, SLA clocks | Config, extension fields |
| Retire | Sunset rules, component harvest | Policy pack |
| Control tower | Panels, metrics, per-persona layout | UI plugin, tokens |

## User experience without reinvention

- Use the proven component stack above, so the UI looks and behaves like software people already know.
- Spend design effort only on what is unique: the **control tower**, the **factory floor** (stations, work in progress, stop-the-line), and the **order detail** with cost against ceiling and provenance.
- Render forms from schemas, so a custom field never needs custom UI code.
- Keep the CLI on a plugin-capable framework with a stable `--json` contract.
- Lite mode shows three nouns: order, context and cost. Everything else appears only when asked.

## Where this conflicts with the current drafts

| Current draft | Conflict | Proposed change |
|---|---|---|
| Schemas set `additionalProperties: false` | Customers cannot extend objects. The `loom-core` factory already needed sidecar files for this reason. | Add a namespaced `extensions` field to every schema. Make this the first RFC. |
| Architecture: adapters over a custom JSON-RPC host | Reinvents MCP | Make adapters MCP-compatible and keep JSON-RPC only as a fallback |
| Architecture: own policy engine | Reinvents a mature area | Define a policy-engine interface and evaluate Cedar and OPA |
| Reviewer ask: a custom hash-chained event log | Reinvents signing and transparency logs | Use in-toto, SLSA and Sigstore for tamper evidence |
| Architecture: runtime-owned cost events | Parallel to OpenTelemetry | Export CostEvent as OTLP, and ingest from LiteLLM and Langfuse |
| `docs/ux.md` visual language and screens | May specify custom components | Review it against the component stack and drop any custom primitives |
| Roadmap | No distribution through existing ecosystems | Add a spike: Loom as a Backstage plugin set |
| Roadmap and backlog exit criteria | Written as code milestones | Add a persona-level task and measured result to every milestone |
| `factories/loom-core/` definition of done | Checks the acceptance test only | Add an experience criterion and a Design station before Build |

## Proposed ADRs

| ADR | Decision | Status |
|---|---|---|
| 11 | Adopt-first rule: build only the six model objects | Proposed |
| 12 | Adapters are MCP-compatible | Proposed |
| 13 | Telemetry exports as OpenTelemetry, pinned and isolated | Proposed |
| 14 | Policy engine behind an interface, Cedar or OPA | Proposed, pending spike |
| 15 | Provenance via in-toto and Sigstore, with a Loom AI-context predicate | Proposed |
| 16 | Namespaced `extensions` field on every schema | Proposed |
| 17 | UI stack and plugin pattern from the list above | Proposed, pending spike |

## First steps

Experience work comes before the technical spikes:

1. Write the five experience briefs and test the lite-mode flow and the control tower prototype with real people at the strategic, maker and buyer levels.
2. Then run the technical spikes below, each tied to a brief.

## First spikes (one to two days each)

1. A GitHub adapter as an MCP server, driven from Claude Code.
2. One CostEvent exported as OTLP and viewed in a standard backend.
3. The harness default-deny policy expressed in Cedar, then in OPA, and compared.
4. An order schema rendered as a form with a custom extension field and no UI code.
5. A signed in-toto attestation for a `loom-core` release package.
6. A `loom validate` CLI on a plugin-capable framework with one external plugin.

A spike succeeds if it works with no custom infrastructure and the customization lives in files.

## Limits

This pass searched six topics. Findings on OpenTelemetry, MCP and A2A, Backstage, Cedar and OPA, Langfuse and LiteLLM, and provenance standards come from vendor and community sources, and several are secondary. The UI, CLI, scaffolding and docs choices come from general knowledge and were not checked. Licenses were not verified.
