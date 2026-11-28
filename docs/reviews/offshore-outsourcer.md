# Review: delivery head, large offshore/nearshore outsourcer

*Simulated composite persona, not a real person. Opinions are informed opinion unless a link is given.*

## 1. Who I am and how we make money

I run delivery for a roughly 800-engineer firm with teams in India and Eastern Europe. Clients are enterprise and mid-market. Revenue is mostly time-and-materials and dedicated teams: billable heads times a rate card, minus bench, minus attrition. Margin comes from the rate-to-cost spread and from utilization. Pyramid leverage (cheap juniors under a few seniors) is the real engine.

AI attacks that engine. Analysts say AI is eroding the headcount-and-billable-hours model and that clients expect efficiency gains to flow into price ([Forrester](https://www.forrester.com/blogs/for-service-providers-ai-giveth-and-ai-taketh-away/), [Morgan Lewis](https://www.morganlewis.com/blogs/sourcingatmorganlewis/2026/06/ai-and-outsourcing-series-the-new-outsourcing-equation)). The same sources note the gain split is contested and that outcome models need hard metrics. I cannot quantify how common outcome deals are, and neither can those sources.

## 2. Top 6 pain points, ranked

1. **Clients demanding AI productivity discounts while we cannot prove the gain.** It shows up as rate-card cuts and renewal haircuts. We have no evidence of what AI saved on a specific piece of work.
2. **No safe way to price outcomes.** Fixed-price deals are one bad estimate away from a margin hit. We lack cost-per-deliverable data, so we price outcome deals defensively or not at all.
3. **Uncontrolled AI use on client code.** Engineers use whatever tools they have. Client security teams ask what ran where and who approved it. Delivery risk, and a sales blocker.
4. **Quality variance across 800 people.** Rework, escaped defects and client escalations hit margin. Tribal knowledge lives in people who then attrit (a persistent annual headache for us).
5. **Onboarding and context loss.** New joiners and rotated teams take weeks to ramp, which kills utilization and irritates clients paying for the ramp.
6. **Reporting overhead.** Weekly status, SLA packs and invoicing evidence consume senior delivery time that is not billable.

## 3. Fit table

| # | Pain point | Score | Loom primitive or doc |
|---|---|---|---|
| 1 | AI discount pressure, no proof | 2 | Cost per accepted outcome and the cost meter (vision.md, architecture.md). Gives the numbers but needs a human-baseline comparison it does not define. |
| 2 | Outcome pricing without risk | 2 | Outcome Orders with acceptance test, cost ceiling, SLA, warranty; stop-the-line. Right shape, but unproven and only dogfooded on docs/spec work (`factories/loom-core/factory.yaml` catalog). |
| 3 | Uncontrolled AI use | 2 | Agent Harness: policies, permissions, sandboxes, event log. Strong on paper; the runtime does not exist (README: pre-alpha). |
| 4 | Quality variance | 2 | Verification gates, first-pass yield, Loop contracts. Useful concept; yield is measured on Loom's own orders only. |
| 5 | Onboarding and context loss | 2 | Context Packs with quality scores and write-back. Good, but it is a doc-hygiene discipline more than a ramp-up tool. |
| 6 | Reporting overhead | 1 | Control tower and provenance records. Nothing maps to client-facing SLA or invoice packs, and it is not multi-account. |

## 4. 30-day pilot (one account, one team)

Pick one mid-market T&M account with a 6 to 8 person team and a client who is already asking for an AI discount and is friendly. Run only maintenance and small-feature work, which has objective acceptance tests. Only the harness, order and cost primitives; ignore the rest.

Because the runtime is pre-alpha, honestly this is a **paper pilot**: orders as files, manual gates, hand-collected costs. That is fine for learning, not for scaling.

Evidence I need to scale:
- 20+ orders with a human-effort baseline for the same work type, giving a defensible hours-saved figure the client will accept.
- First-pass yield and escaped-defect rate no worse than the team's baseline.
- Cost per accepted outcome that leaves margin at a price at least 10 to 15 percent under current T&M (my target; hypothesis, not data).
- Client security sign-off on the harness policy and audit log.
- Engineers (not management) saying it does not slow them down.

## 5. Objections and deal-breakers

- **Data residency and compliance.** Files-in-git is a good start (code stays in the client's repo). But agent calls go to model vendors; I need per-client region routing and a documented list of subprocessors. Not addressed.
- **Scale and multi-tenancy.** 800 engineers across dozens of client accounts need strict tenant isolation, per-client policy inheritance and per-client cost rollups. Loom's model is one maker, one repo. Multi-tenant is deferred to Loom Cloud, and the vision lists enterprise-first features as a non-goal. That is a direct conflict with me.
- **SSO and audit.** SSO and audit retention sit in the paid, hosted tier, which means client data governance now depends on a young vendor. Vendor risk is high: pre-alpha, small governance base.
- **Accountability and liability.** The vision says Loom does not guarantee quality; "the maker owns the warranty". For me that means I carry the contractual liability when an agent breaks something. I need the audit trail to show who approved what, and I need my insurer and my MSA language to cover agent-originated defects. Loom cannot solve this, but it should not pretend the warranty field does.
- **Client-mandated tooling.** Many clients prescribe Copilot, their own Jira, their own VDI. Loom's "orchestrate, replace nothing" stance helps, but adapters must work inside client-owned environments with no outbound access.

## 6. Fluff, over-engineered, and missing

**Fluff for me:** the factory and supply-chain metaphor (13 stages), Marketplace, meeting templates as a headline primitive, and the visual language. My delivery managers will not adopt manufacturing vocabulary. Six primitives is too many nouns to sell to a client CISO.

**Over-engineered:** a full commissioning lifecycle (Designed to Decommissioned) for a team that just wants a gated pull request.

**Missing:**
- Human-vs-agent baseline and effort attribution, the exact thing clients ask for.
- Multi-client tenancy, rate cards and margin view by account.
- Export to client reporting, SLA and invoice evidence (Jira, ServiceNow).
- Model-vendor and region controls per client, data-classification rules.
- Role model matching a pyramid: who may approve what, junior vs senior.
- A real runtime. Nothing here can be installed today.

## 7. Verdict: **Watch, with a paper pilot if cheap**

Not adopt, not yet a real pilot: there is no runtime, and my deal-breakers (tenancy, residency, SSO) are explicitly deferred.

**Most important change:** build a "Productivity Evidence" output, per order and per account: agent cost and effort versus a recorded human baseline, with provenance, exportable as a client-ready report. That turns Loom from a factory metaphor into the answer to my number one problem, defending price and margin under AI discount pressure.

**Two more:**
1. Make a single-repo, enterprise-safe harness profile first (self-hosted, no phone-home, per-client model and region allow-lists, signed audit log), shipped free and open, before any Loom Cloud work.
2. Add a services-firm template: multi-account tenancy, role-based approvals, and outcome pricing with a gain-share option (price floor plus share of savings), so outcome deals become a configuration rather than a custom contract.
