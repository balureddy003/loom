# Brief 03: Maker level

**Status:** draft, hypotheses to test. **Owner role:** design lead with the CLI and runtime workstreams.

## Who

Solo founder, domain expert who is not an engineer, staff engineer, open-source maintainer, small-studio builder. They make things. They are Loom's first community. They will leave in minutes if the first run is confusing.

## Promise

First accepted outcome within 60 minutes of signup, with no new vocabulary.

## Today

They use Claude Code, Cursor or similar and a GitHub repo. Their agent work has no acceptance test, no cost record and no memory of how this team builds. Context lives in chat. Outcomes are hard to price because cost is unknown. Domain experts cannot get software shaped to their workflow without a developer. (Hypotheses; confirm.)

## Jobs to be done

1. Get one useful, tested result from an agent and know what it cost.
2. Teach the agent how I build, once, and have it remember.
3. Reuse a setup instead of starting over on the next product.
4. For a domain expert: describe a workflow and get working software accepted against my own check.

## Moments that matter

| Moment | Trigger | Designed experience | Surface | Feeling to aim for |
|---|---|---|---|---|
| Install | First command | `loom init` in an existing repo, three minutes, no questions beyond the repo | CLI | Easy |
| Teach it | After init | A first Context score with one suggested fix and a diff to approve | CLI, Context Pack view | Smart |
| First order | Wants a result | Pick a catalog item or write one check a stranger could run, then run it | CLI, Order detail | Capable |
| Cost shown | Result arrives | The order shows what it cost against its ceiling before asking to accept | Order detail | Trust |
| Accept | Checks pass | One action accepts and records provenance | Order detail | Done |
| Reuse | Next product | Start from a template with the same setup, instantiated in under an hour | Factory templates | Compounding |
| Domain expert start | Invited by a maker | A meeting from a template, approve two of four proposed changes, see them applied | Meeting runner | Included |

## Never make them learn

Factories, stations, routing, lifecycle states, harness policy language, loop contracts, JSON Schema. These exist but stay hidden in Lite mode.

## Vocabulary shown (Lite mode)

Three nouns: **order**, **context**, **cost**. Verbs: init, score, run, accept. A learn-more link appears only when they open something deeper.

## Success measures (hypotheses)

| Measure | Target | How measured |
|---|---|---|
| Install to `loom init` complete | 3 minutes (P50) | Moderated test |
| First Context score | 5 minutes | Moderated test |
| First order drafted with an acceptance test | 15 minutes | Moderated test |
| First accepted outcome with cost shown | 60 minutes from signup (founder standard; see [PRD-001](../prd/PRD-001-first-value-journey.md)) | Task 1 in [ux.md](../ux.md) |
| Domain expert completes first meeting write-back | 20 minutes from invite | Task 5 in [ux.md](../ux.md) |
| Single Ease Question | 5.5 of 7 or higher | Post-task survey |
| Onboarding completion | To be measured | Opt-in telemetry |

## Customization

**Rings 2 and 3.** Compose templates, context packs and catalog items. Add custom fields under the `extensions` block; the form UI renders them without code. Developers reach ring 4 for a custom gate or adapter.

## What this requires of the product

- A **Lite mode**: a single order with no factory or station setup.
- Real cost capture from Claude Code usage without extra setup.
- A starter factory template that installs in under an hour, such as a web-product template with a deployable skeleton and pre-priced catalog items.
- Context Pack scoring that proposes a fix, not only a number.
- Schema-driven forms so a domain expert never edits YAML.

## Risks and open questions

- When this brief was drafted the runtime did not exist. A pre-alpha local runtime now ships (`loom-factory@0.1.x`), but these first-run promises still need real tests with makers; use paper and clickable prototypes before adding scope.
- Acceptance tests prove behavior, not maintainability of agent-written code. Say so.
- Overlap with Claude Code, Cursor and GitHub. The pitch must be what Loom adds: cost, acceptance and memory.
- Whether a domain expert can write an acceptance check unaided.

## Test tasks

Tasks 1 and 5 from [ux.md](../ux.md), plus: "Start a second product from your first one's setup."

## Inputs

[Studio review](../reviews/product-studio.md), [SaaS review](../reviews/indie-saas-vendor.md), [agency review](../reviews/boutique-agency.md). Simulated.
