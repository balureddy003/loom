# Founder guide: how to start Loom

For a co-founder building Loom. It covers the first 14 days, in order, based on what exists and what the readiness panel found.

## Where you are

As of 2026-11-29, Loom has a vision, architecture, draft spec, UX, roadmap, the `loom-core` factory, and a **pre-alpha local runtime** published on npm as [`loom-factory`](https://www.npmjs.com/package/loom-factory) (`0.1.1`; `0.1.2` is a release candidate with the founder-path fixes). The runtime can install a factory, file an order, run it through Claude Code under a checked harness, record estimated cost against a ceiling, show a read-only factory floor, and write an acceptance receipt.

It is not a production runtime. There is one local executor (Claude Code), one template (`manual-lite`), no login or multi-user mode, no hosted service, no browser forms for orders, no container sandbox, and no production signing key (signed receipts are implemented as an optional local feature). The runtime's `act` phase can read, edit and write files but has no shell; the engine runs the test gate itself. The earlier readiness reviews were **Conditional go** for a human-driven local loop: [dogfood](readiness/dogfood.md), [spec and architecture](readiness/spec-architecture.md), [product and experience](readiness/product-experience.md), [security, release and community](readiness/security-release-community.md).

Two limits to keep in mind:

- **The repo is public but unannounced** (decided 2026-11-28). Nothing is promoted until the [launch gate](roadmap.md#public-repo-hardening-and-launch-gate) passes. Keep the [hardening checklist](push-checklist.md) moving.
- **Do not enable the `@claude` workflow yet.** Its guardrails depend on settings that currently weaken them.

## Your three jobs

If there are two of you, split them. If you are alone, do them in this order.

| Job | Owns | First deliverable |
|---|---|---|
| Product and research | Interviews, PRD, positioning, experience briefs | 12 interviews and PRD-001 |
| Spec and engineering | Schemas, RFCs, `loom validate`, runtime slices | RFC-1 and one accepted order |
| Community and operations | Repo hygiene, GitHub Project, governance, public launch | A safe, protected repo |

A second founder also fixes a real gap: with a single code owner, nobody can review your pull requests. Two accounts can review each other.

## Day 1: prove the loop on one real, small outcome

Do not start with a stub. Run the real executor on a tiny outcome with a test that can fail. This is the founder's first dogfood test.

```bash
mkdir loom-first-order && cd loom-first-order
npm init -y
npm pkg set scripts.test="node --test"
cat > hello.test.js <<'EOF'
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

test("hello.html says hello", () => {
  assert.match(readFileSync("hello.html", "utf8"), /hello/i);
});
EOF
npm i loom-factory
npx loom init . --id my-factory
npx loom order new --title "Add a hello page" --outcome "hello.html says hello" --gate "the test finds hello in hello.html" --ceiling 3 --price 5
npx loom state ord_000001 ready
npx loom run ord_000001 --executor claude-code
```

The gate fails at first because there is no `hello.html`; that is expected. The agent plans, writes, and improves until `npm test` passes and the critic accepts. Read the run record, then inspect the work:

```bash
npx loom order show ord_000001
npx loom serve                 # http://127.0.0.1:4173
git status --short             # new files (including hello.html)
git diff                       # edits to files already tracked
npm test                       # the same check Loom ran
```

Accept only after you have read the diff and run the check yourself:

```bash
npx loom state ord_000001 accepted --by "Your Name"
```

The receipt is self-declared, not signed. Before accepting, `npx loom state ord_000001 returned` sends it back for another run. Accepted is final; a changed mind is a new order.

For a free walk-through of the loop, the stub is fine, but use a separate throwaway folder. The stub changes nothing and accepts its order; do not spend it on the order you intend to build for real. The full command sequence is in [quickstart.md](quickstart.md).

## Day 2: use the runtime on Loom itself, narrowly

Now use Loom to build Loom. Pick one small, low-risk order from `factories/loom-core/orders/` and run it with you as the approver, following [CLAUDE.md](../CLAUDE.md). Good first work: a documentation correction, a test, or a small CLI polish. Do not use the runtime to change `spec/`, policy, `.github/`, CODEOWNERS or `.claude/settings.json`; those still need a human-reviewed PR.

Record what it cost, how long it took, and where it hurt in `operations.yaml`. That is the first operational-check evidence, and it is more useful than another demo.

## Days 3 and 4: decide what blocks everything

Write each decision as a short note in the repo, with the date and reason.

1. **Name, domain and trademark.** The schemas use `loom.dev` as a placeholder. Check that you can use the name and own the domain before publishing.
2. **Primitive count.** Decided: five primitives and one unit of work, the Outcome Order.
3. **Contribution terms.** DCO only (drafted) or a CLA. A CLA keeps relicensing options for the paid tier.
4. **One extension convention.** The spec has three competing ones. Pick the namespaced `extensions` field as RFC-1.
5. **Who approves what.** Name the people who can approve spec and policy changes.

## Days 3 to 14: learn from real people

All research so far is simulated. Run 12 interviews over two weeks: 5 solo makers, 4 services-firm leads, 3 skeptics. Ask about their last fixed-bid overrun, what they do when a client asks for an AI discount, how they track AI spend, and what they would need to see before trusting an agent's work. Show only the Lite-mode flow and the cost report. Log each interview using the [research template](templates/research-synthesis.md) and tag findings with IDs.

## Days 5 to 10: write the first PRD and the three RFCs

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

- One real order was accepted with a test that failed before the work and passed after it, and the receipt names the run.
- The repo is pushed, protected and CI is green.
- The agent settings are fixed and `@claude` is still off, or has passed a hostile-input dry run.
- At least 6 real interviews are logged.
- PRD-001 is drafted from real findings, and RFC-1 is open.
- The decisions on days 3 and 4 are written down.

If interviews contradict the Lite-mode flow, change the PRD before building anything.

## What not to do yet

- Do not use the runtime to change the spec, harness policy, or repository controls. Use a human-reviewed PR.
- Do not build the marketplace, Cloud, supplier scorecards or the retire and recycle stage.
- Do not publish "Loom built Loom" cost or yield numbers until real cost events exist.
- Do not lead the public message with the 13-step supply chain. Four of five simulated reviewers called it fluff for small firms. A better first message: "Know what each agent-built result cost, and prove it passed your check."
- Do not treat the simulated reviews or the market figures as evidence.

## Where things are

[README](../README.md) · [quickstart](quickstart.md) · [MVP scope](mvp-v0.1.md) · [vision](vision.md) · [architecture](architecture.md) · [roadmap](roadmap.md) · [backlog](backlog.md) · [experience briefs](experience/README.md) · [onboarding gates](onboarding.md) · [reconciliation and open decisions](reconciliation.md) · [reviews](reviews/synthesis.md)
