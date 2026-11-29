# Founder guide: how to start Loom

For a co-founder building Loom. It covers the first 14 days, in order, based on what exists and what the readiness panel found.

## Where you are

Loom has a vision, architecture, draft spec, UX, roadmap, experience briefs, a first factory (`loom-core`) and a GitHub remote. It has a pre-alpha runtime skeleton and a first PRD, but no production runtime and no real buyer research. The current gaps are documented rather than hidden. All four readiness reviews gave **Conditional go** to start building through `loom-core`, as a human-driven local loop. Reports: [dogfood](readiness/dogfood.md), [spec and architecture](readiness/spec-architecture.md), [product and experience](readiness/product-experience.md), [security, release and community](readiness/security-release-community.md).

Two limits to keep in mind:

- **The repo is public but unannounced** (decided 2026-11-28). Nothing is promoted until the [launch gate](roadmap.md#public-repo-hardening-and-launch-gate) passes. The [hardening checklist](push-checklist.md) is urgent because the repo is already visible.
- **Do not enable the `@claude` workflow yet.** Its guardrails depend on settings that currently weaken them.

## Your three jobs

If there are two of you, split them. If you are alone, do them in this order.

| Job | Owns | First deliverable |
|---|---|---|
| Product and research | Interviews, PRD, positioning, experience briefs | 12 interviews and PRD-001 |
| Spec and engineering | Schemas, RFCs, `loom validate`, first runtime slice | RFC-1 and order 001 |
| Community and operations | Repo hygiene, GitHub Project, governance, public launch | A safe, protected repo |

A second founder also fixes a real gap: with a single code owner, nobody can review your pull requests. Two accounts can review each other.

## Days 1 and 2: make the repo safe and real

You do the steps that need GitHub or your approval. I can do the file edits.

1. Push the repo. The remote has no commits yet, so CI has never run.
   ```bash
   git push -u origin main
   ```
2. Remove `Bash(python3 -c:*)` and `Bash(node -e:*)` from the allow list in `.claude/settings.json`. They let the agent run arbitrary code and sidestep the file-edit denies. The file denies edits to itself, so you make this change by hand.
3. The `.gitignore` is added; check it covers anything else you keep locally.
4. Turn on a ruleset for `main` in GitHub: require a pull request, require the checks `json-schemas` and `factories-yaml`, block force pushes, and include admins.
5. Extend CODEOWNERS to `.claude/`, `CLAUDE.md` and the governance files, and delete its stale first-line comment. The owner handle in the context packs and `operations.yaml` is already set to `@balureddy003`.
6. Set a spend limit on the Anthropic workspace you will use for the action, before any workflow uses its key.
7. Leave the `@claude` workflow disabled. The full hardening list is in the [security review](readiness/security-release-community.md).

## Days 3 and 4: decide what blocks everything

Write each decision as a short note in the repo, with the date and reason.

1. **Name, domain and trademark.** The schemas use `loom.dev` as a placeholder. Check that you can use the name and own the domain before publishing.
2. **Primitive count.** Decided: five primitives and one unit of work, the Outcome Order.
3. **Contribution terms.** DCO only (drafted) or a CLA. A CLA keeps relicensing options for the paid tier.
4. **One extension convention.** The spec has three competing ones. Pick the namespaced `extensions` field as RFC-1.
5. **Who approves what.** Name the people who can approve spec and policy changes.

## Days 3 to 14: learn from real people

All research so far is simulated. Run 12 interviews over two weeks: 5 solo makers, 4 services-firm leads, 3 skeptics. Ask about their last fixed-bid overrun, what they do when a client asks for an AI discount, how they track AI spend, and what they would need to see before trusting an agent's work. Show only the Lite-mode flow and the cost report. Log each interview using the [research template](templates/research-synthesis.md) and tag findings with IDs.

## Days 5 to 10: run order 001 by hand

This is your first dogfood test.

1. Rewrite the order. Its outcome describes schemas and a README that already exist. Scope it to the real remaining work: examples, validation and a changelog.
2. Align the cost ceilings. The order says 10, the catalog 5, and the loop 5.
3. Fix the snake_case field names and the garbled text in the command and agent files. I can do this.
4. Run `/plan-order`, `/run-loop`, `/inspect-order` and `/package-release` in Claude Code, with you as the human approver.
5. Record what it cost, how long it took and where it hurt, in `operations.yaml`. This is the first real operational-check evidence.

## Days 8 to 14: write the first PRD and the three RFCs

After about six interviews, write PRD-001 for the Lite-mode maker flow from the [template](templates/visual-prd.md), opening with a storyboard. The three capabilities the product review recommends building first, in order:

1. Lite-mode order with an acceptance check.
2. Cost per accepted outcome report, including human minutes.
3. Context Pack score with a suggested fix.

The spec review says three RFCs must land before the first runtime slice: **RFC-1** extensions, **RFC-2** event envelope and CostEvent fields, **RFC-3** VerificationGate. Then build slices in this order: `loom validate`, an event log, then cost recording with a ceiling check.

## Your operating rhythm

| When | What |
|---|---|
| Daily | Work one order at a time. Record cost on every pull request |
| Weekly | Planning (the weekly-planning meeting template), cost review, one interview synthesis |
| Every two weeks | Retro, and a gate review of `loom-core` against [the onboarding gates](onboarding.md) |
| Each milestone | A persona-level test, not just merged code |

The GitHub Project for roadmap, features and bugs is designed in [project-management.md](project-management.md), with a setup script that defaults to a dry run. The overall verdict is in the [readiness synthesis](readiness/synthesis.md).

## Day-14 check

You are ready to move on if all of these are true:

- The repo is pushed, protected and CI is green.
- The agent settings are fixed and `@claude` is still off, or has passed a hostile-input dry run.
- Order 001 was accepted through the loop, with cost and experience recorded.
- At least 6 real interviews are logged.
- PRD-001 is drafted from real findings, and RFC-1 is open.
- The decisions on days 3 and 4 are written down.

If interviews contradict the Lite-mode flow, change the PRD before building anything.

## What not to do yet

- Do not build the marketplace, Cloud, supplier scorecards or the retire and recycle stage.
- Do not publish "Loom built Loom" cost or yield numbers until real cost events exist.
- Do not lead the public message with the 13-step supply chain. Four of five simulated reviewers called it fluff for small firms. A better first message: "Know what each agent-built result cost, and prove it passed your check."
- Do not treat the simulated reviews or the market figures as evidence.

## Where things are

[README](../README.md) · [vision](vision.md) · [architecture](architecture.md) · [roadmap](roadmap.md) · [backlog](backlog.md) · [experience briefs](experience/README.md) · [onboarding gates](onboarding.md) · [reconciliation and open decisions](reconciliation.md) · [reviews](reviews/synthesis.md)
