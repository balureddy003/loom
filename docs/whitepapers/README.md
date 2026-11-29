# Loom papers

Two papers for the same argument, written for two different rooms.

| Paper | For | The question it answers |
|---|---|---|
| [01 · The Order Is the Factory](01-order-is-the-factory.html) | Buyers, operators, engineering leaders | Why is the order — not the prompt, the repository or the pull request — the unit that makes agent work sellable? |
| [02 · Inside the Factory](02-inside-the-factory.html) | Principal engineers, platform architects, operators | What has to be true inside the runtime for an order to produce a receipt someone else can trust? |

Read 01 first for the commercial argument. Read 02 for the control model. They share one thesis: **the order is the contract, the factory is the how, and the receipt is the proof.**

## What is in the papers

- **01 · The Order Is the Factory** — the commodity gap, the difference between a spec, a PR and an order, the nine-stage outcome loop, the receipt anatomy, cost per accepted outcome, the three projections, the open contract, the adoption wedge, and five falsifiable tests.
- **02 · Inside the Factory** — four planes with explicit write boundaries, the order-to-receipt path, pre-flight, bounded generation, the exception loop, test integrity as contract integrity, evidence and provenance, delivery and warranty, the verification budget, the control-room experience, and the build order.

## Figures

The HTML papers are fully self-contained: each embeds its CSS, so it renders offline and prints without a server. [assets/paper.css](assets/paper.css) is the editable source for the shared stylesheet. The diagrams are CSS-only. The source diagrams are also represented in the docs:

- Vision: [the outcome loop](../vision.md#the-outcome-loop) and [one system, two doors](../vision.md#one-system-two-doors).
- Architecture: [the four planes](../architecture.md#11-the-four-planes), [order-to-receipt](../architecture.md#8-one-order-end-to-end) and [the verification trust boundary](../architecture.md#91-the-verification-trust-boundary).
- Design: [the four-zone control room](../design.md#1-the-four-zone-control-room), [three projections](../design.md#2-one-evidence-graph-three-projections), [the exception loop](../design.md#3-the-exception-loop) and [the verification ladder](../design.md#4-test-integrity-is-contract-integrity).
- Roadmap: [the wedge](../roadmap.md#the-wedge) and [horizons](../roadmap.md#horizons).

## Status and honesty

Loom is **pre-alpha**. These papers describe the contract and operating model we are building toward, not shipped capability. Market claims are hypotheses to test with buyers, not established facts. The current runtime has known gaps; these papers describe the target rather than treating it as shipped capability. Do not cite a number from these papers as a benchmark.

The papers deliberately separate three things:

1. **Current reality** — what the runtime and docs can show today.
2. **Target model** — the architecture and experience Loom is building.
3. **Open questions** — what would change our mind, including the tests that would falsify the thesis.

## Review questions

If you are reviewing the papers, the useful critique is not &ldquo;is this a good metaphor?&rdquo; It is:

- Can a buyer accept an outcome from the receipt alone?
- Is the verifier actually outside the agent&rsquo;s write scope?
- Does the order survive a change of agent, model or repository?
- Is the warranty funded, or just promised?
- Does the control room reduce human attention, or merely relocate it?

## Related

- [Vision](../vision.md)
- [Architecture](../architecture.md)
- [Design](../design.md)
- [UX](../ux.md)
- [Roadmap](../roadmap.md)

---

*Draft for review · November 2026 · Loom is built in public; corrections and counterexamples are welcome.*
