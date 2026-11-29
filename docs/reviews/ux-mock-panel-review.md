# Simulated expert panel: review of the mock screens and the platform wireframe

**Status:** draft record. **Date:** 2026-11-29. **Reviewed:** [PRD-001-mock-screens.html](../prd/PRD-001-mock-screens.html) and [ux-platform-wireframe.html](../ux-platform-wireframe.html). **Decision applied:** the first customer is the solo maker (decided by the maintainer, 2026-11-29).

## What this is, and is not

Six reviewers were role-played by Claude subagents. They are personas, not real people, and no one has tested these pages with real users. This is the same class of input as [synthesis.md](synthesis.md): useful for finding gaps, not evidence of what users do. Each reviewer read the HTML, CSS and JavaScript only. None ran a screen reader.

## The panel

| Persona | Focus |
|---|---|
| Enterprise UX designer | Navigation, hierarchy, empty states, own principles |
| Manufacturing and digital-twin specialist | Metaphor, vocabulary, simulation, overclaims |
| Security and AI governance architect | Trust claims, secrets, separation of duties, audit |
| Developer platform and API lead | API accuracy against the code, MCP, webhooks, templates |
| Accessibility specialist | Keyboard, screen reader, contrast, motion, charts |
| Skeptical product strategist | First value in 60 minutes, what to cut, what to test |

## Where the panel agreed

1. Honest status labels (built, ordered, designed, idea, example) and the diff-first rule are the strongest features.
2. Two claims overreached: "live mirror" for the twin (replay is stored snapshots, and what-if needs the event log), and "Loom never holds your key" (Loom's code does the encrypting in the browser).
3. There is more product drawn than a pre-alpha with no runtime can justify. The strategist said to cut journeys B and C and the platform wireframe from near-term work.

## Fixed in the pages (verified in a browser, over localhost)

| Finding | Source | Fix |
|---|---|---|
| The inspector was rewritten every 100 ms, wiping open diffs and keyboard focus | Accessibility | Update text in place and rebuild only on change. An open diff now survives 1.5 s of ticks |
| Stop the line froze the clock | Manufacturing | Clock keeps running, stopped hours are counted |
| "First-pass yield" was a per-attempt pass rate; "cycle time" was lead time | Manufacturing | Relabelled |
| Amber meant "full" | Manufacturing | Amber means full with a queue building |
| Skip tour jumped past creating a Context Pack, against PRD P-006 | UX | Skip now goes to the pack step |
| Key and GitHub trust claims overreached | Security | Reworded, marked unverified until spike ord_000005 |
| ord_000008 called "planned" while its order is a draft; write routes pointed at the wrong order | Developer platform | "Ordered, not built"; routes point at 007a and 014 |
| Contrast failures, no skip link, no pause control, graph unreadable by screen reader | Accessibility | Darker tokens, skip link, global pause, text list for the context graph, chart text alternatives |
| Leader view had no "needs me" widget; context and harness actions skipped the diff | UX | Added; diff first on both |

## Not fixed (needs a decision or a build)

- A navigable organisation, workspace and project hierarchy, and a day-one mode that hides factory views.
- An audit-trail screen and a real separation-of-duties flow.
- Webhook envelope, versioning and idempotency rules, MCP write-approval flow, SDK and sandbox story.
- Invalid-key, failed-setup, expired-link and install-denied states.
- A screen-reader run, and a test with real people.
- The solo-maker scope is a design decision for these mocks, not a market finding; the broader positioning work still needs to reconcile it before it becomes a pitch.

## Test plan the strategist proposed (not run)

Five users, three solo makers and two small-firm owners, on a clickable prototype. Tasks: restate the product after 10 seconds; sign up and connect; write an outcome and acceptance test without a template and then with one; watch a run and say what it has cost at three random moments; recover from a failed check. Measures: 4 of 5 restate the product; 4 of 5 write a test that can fail; first accepted outcome under 60 minutes with off-site steps timed separately; 4 of 5 explain the cost. Five users give usability signals, not a conversion estimate.

## Limits

Personas follow the prompt they were given. Findings about the code were checked by reading it, not by running it. Contrast ratios were computed from the CSS tokens by one reviewer. Nothing here is a measurement of Loom with users.
