# Loom review: product studio / venture builder

*Simulated review. The persona is a fictional composite of how studios of this type typically operate, not a real person. Market claims are informed opinion unless linked.*

## 1. Who I am and how we make money

I run a 12-person product studio. We build MVPs and first versions for founders in 8 to 12 week engagements. Revenue is mostly fixed-fee or milestone-based project fees. Sometimes we take a small equity slice, or a fee/equity hybrid. Public commentary describes both models, and founders push hard on dilution ([Focused Chaos](https://www.focusedchaos.co/p/good-venture-studio-deal), [Steve Blank](https://steveblank.com/2023/01/17/is-a-venture-studio-right-for-you/)). Margin comes from reusing scaffolding across engagements and from not blowing the fixed fee on rework. We want many more products per year with the same headcount.

## 2. Top 6 pain points, ranked

1. **Scoping and "done" drift.** The founder keeps changing what the MVP is. This hits margin first, then the date, then trust. Weeks 6 to 9 are lost to renegotiation.
2. **Re-bootstrapping every engagement.** Auth, billing, CI, analytics, deploy and design system get rebuilt by whoever is free. This costs 1 to 3 weeks of an 8 to 12 week window.
3. **Quality variance across the team.** Output depends on who was staffed. Rework after founder review eats fixed-fee margin.
4. **Agent spend and speed without control.** We already use Claude Code and Cursor ad hoc. Nobody knows cost per shipped feature, and each dev has their own prompts and rules. We cannot price from it.
5. **Handoff and the tail.** After week 12 the founder has a repo they may not understand, and we get "can you just fix this" requests we did not price. Agent-written code worsens this. Research on vibe-coded and AI-assisted code reports maintainability and technical-debt concerns, though long-term evidence is still thin ([Waseem et al.](https://arxiv.org/abs/2512.11922), [large GitHub study](https://arxiv.org/pdf/2603.28592)).
6. **Knowledge walking out the door.** Decisions live in Slack, calls and heads. A new hire, or us coming back in month 8, starts cold.

## 3. Fit table

| # | Pain | Score | Loom primitive or doc |
|---|---|---|---|
| 1 | Scope and "done" drift | 2 | Outcome Order with acceptance test, cost ceiling and SLA (`vision.md`). The idea is right. The order is a file, but a founder will not edit YAML, and nothing in the docs covers change-request pricing. |
| 2 | Re-bootstrapping | 2 | Factory Template (`factories/`, `factory.yaml`). This is the concept I care most about. The only template today is `loom-core`, which builds Loom. There is no web-product factory. |
| 3 | Quality variance | 2 | Harness policy, gates, first-pass yield (`architecture.md`). Good on paper. The runtime does not exist, so gates are manual. |
| 4 | Agent cost control | 2 | Cost per accepted outcome, ceilings, stop-the-line. Exactly the number I lack, but it is a roadmap item (M5), not a product. |
| 5 | Handoff and tail | 1 | Warranty, Return and Service concepts. They are framed for a maker selling outcomes, not a studio transferring a repo to a founder. |
| 6 | Knowledge loss | 2 | Context Packs with write-back and Meeting Templates. Plausible, and files in git suit us. Quality scoring is unproven. |

**On the factory template.** Yes, I would reuse one across products, if it is a living starter and not a document. For a studio it would need to contain:

- A working app skeleton in 2 or 3 opinionated stacks (auth, payments, email, CI, deploy, observability), runnable on day one.
- Context Packs for design system, conventions and definition of done, plus a per-client pack seeded at intake.
- Pre-priced catalog items such as "auth and onboarding", "billing", "admin panel" and "landing page and analytics", each with acceptance test, typical cost and a duration band.
- Harness policy covering what agents may touch, secrets, and dependency allowlists.
- A handoff station that outputs a founder-ready package: README, runbook, architecture decision records, cost-to-run, and an upgrade path.
- Weekly founder-review meeting templates.

The `loom-core` YAML shows the right shape (work centers, stations, catalog, commissioning). It does not show a template that ships software I can deploy.

## 4. 30-day pilot and adoption bar

**Pilot.** I would pick one 8-week engagement with a friendly founder and one team of 2 or 3 people. I would model the build as 6 to 10 Outcome Orders using the "implement a feature" catalog entry pattern, with agents running through the existing Claude Code setup (`.claude/`, slash commands). Everything stays manual because the runtime is missing. A shadow log of cost per accepted order is kept next to our normal process.

**To adopt studio-wide I need to see:**

- Setup under one day for a new engagement (the vision targets 60 minutes to first accepted order; I want to see that measured).
- First-pass yield and cost per order that let me quote a fixed fee with a margin I trust.
- Scope changes resolved through a new or amended order, not a fight.
- The founder reads the order and the acceptance result without a tutorial.
- Net process overhead under about 10 percent of billable time. I will compare it with our baseline for 2 weeks.

## 5. Objections and deal-breakers

- **Setup vs shipping.** Pre-alpha means I would be building the factory instead of the product. Deal-breaker until a web-product template exists.
- **Process overhead.** Six primitives, 13 supply-chain steps and a control tower. `ux.md` itself concedes nobody should learn six primitives up front. Twelve people will route around it if it costs more than a Notion page.
- **Handoff.** The founder must be able to run the repo with no Loom installed. The docs promise files in git and export rights, which helps, but nothing says what the post-engagement artifact is.
- **Repo ownership.** Whose `.loom/` directory is it, and does cost and provenance data about our margins ship to the client? We need a client-safe export and a private studio layer.
- **Maintainability of agent-written code.** Acceptance tests prove behavior, not readability. I do not see a gate for architecture, dependency hygiene, or "a junior can change this".
- **Stack lock-in.** Adapters to Claude, Codex and others reduce vendor lock-in. Spec and runtime churn at 0.x is its own risk. Apache-2.0 and open files help.

## 6. Fluff, over-engineering and gaps

**Fluff for me:** the marketplace, Loom Cloud, the control tower as a headline, "retire and recycle", and the enterprise personas. Warranty reserves and return orders sound great for a SaaS factory. A studio needs them only as a handoff and support-retainer concept.

**Missing:**

- A post-engagement handoff station and checklist (founder-ready docs, secrets and infra transfer, runbook).
- A service tail: a priced retainer or maintenance order type with a warranty window, so the tail is a product and not a favor.
- Multi-client separation: client-visible views against studio-private margin data.
- Quote-from-history: price a new engagement from past catalog items' observed cost and duration.
- A web-product reference factory, not only `loom-core`.
- Guidance for equity or hybrid deals (what to record about contribution and value delivered). Informed opinion: I would not expect this in v1, but I would notice if it existed.

## 7. Verdict

**Pilot, with a watch on the runtime.** The "order with an acceptance test and cost ceiling" idea directly attacks my scope and margin problems. Today it is a design, not a tool.

**Single most important change:** ship a real **web-product Factory Template** (opinionated stack, deployable skeleton, catalog items with acceptance tests and cost bands, and a handoff station) that I can instantiate in under an hour. Without it Loom is philosophy to me.

**Two more:**

1. Add a **client handoff and service-tail package**: a handoff station, a founder-readable export with no Loom dependency, and a priced maintenance order type.
2. Add a **studio mode**: a client-facing order view, studio-private margin and cost data, and a quote builder from observed cost per catalog item.
