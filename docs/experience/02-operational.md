# Brief 02: Operational level

**Status:** draft, hypotheses to test. **Owner role:** design lead with the runtime workstream.

## Who

Engineering manager, platform lead, delivery lead, product manager, studio operations lead. They run the week. They own whether orders finish on time and within ceiling, and they set the rules agents work under.

## Promise

Run the week, see what is stuck, and stop the line without hunting for the cause.

## Today

Work sits across GitHub, a tracker, a chat thread and several agent tools. Nobody sees where work is queued. Agent runs overspend quietly. Policies differ per tool. Planning meetings produce decisions that never reach the agents. (Hypotheses from the reviews and the blueprint; confirm.)

## Jobs to be done

1. See where every order is right now and what is blocked.
2. Stop bad work early, before it costs more or ships.
3. Set one policy that applies across every agent.
4. Run planning and review rituals that feed the agents' context.

## Moments that matter

| Moment | Trigger | Designed experience | Surface | Feeling to aim for |
|---|---|---|---|---|
| Start of day | Opens Loom | A "needs a human" queue ranked by risk: stuck, near ceiling, awaiting approval | Control tower | Oriented |
| Something is stuck | A station queue ages | Factory floor shows work in progress against each limit, queue age, and the active loop iteration | Factory floor | Informed |
| Stop the line | A station keeps failing | One action pauses a station or the line with a required reason, then points to the likely cause: a context gap or a harness issue | Factory floor, Order detail | Safe |
| Planning | Weekly planning | A meeting template pulls the open orders and context, proposes decisions, and asks approval before any write-back | Meeting runner | Productive |
| Policy change | New agent or client rule | Edit one harness policy, see which stations and agents it affects before saving | Harness policy view | Certain |

## Never make them learn

Event logs, schema syntax, or how a loop contract is validated. They pick, approve and stop.

## Vocabulary shown

Order, station, work in progress, ceiling, stop, approve. Loop contract and gate names stay in detail panes.

## Success measures (hypotheses)

| Measure | Target | How measured |
|---|---|---|
| Find the order closest to its ceiling and say why | Within 90 seconds | Task 2 in [ux.md](../ux.md) |
| Stop a failing station and name the likely cause | 4 of 5 testers | Task 3 in [ux.md](../ux.md) |
| Meeting write-back: approve exactly the intended changes | 100% of testers, no unapproved write | Task 5 in [ux.md](../ux.md) |
| Time from policy edit to knowing its blast radius | Under 2 minutes | Moderated test |
| Stops that were later judged correct | To be measured | Retrospective sample |

## Customization

**Rings 1 and 2.** Stations and routing from templates, WIP limits, stop-the-line rules, meeting templates and policy packs. A studio mode that shows clients orders while keeping margin private is a configuration, not a fork.

## What this requires of the product

- A runtime that records state; manual ledgers do not give a live floor.
- Station-level cost and yield, for the stop-the-line decision.
- Policy preview: show affected agents before apply.
- Meeting write-back with per-item approval, and transcript adapters for ingestion.

## Risks and open questions

- **Stop-the-line default.** Automatic stop on a breach, or warning only. Automatic is safer and noisier. Test both.
- **Does the Meeting runner ship in the first community release.** Domain-expert onboarding depends on it, and it needs transcript adapters.
- Overnotification. Rank by risk and cap interrupts.
- Agents attesting to themselves in inspection gates erodes trust. Separate who builds from who inspects.

## Test tasks

Tasks 2, 3 and 5 from [ux.md](../ux.md), plus: "Change the policy so no agent can push to main, and tell me which stations it affects."

## Inputs

[Studio review](../reviews/product-studio.md), [SaaS review](../reviews/indie-saas-vendor.md), [synthesis](../reviews/synthesis.md). Simulated.
