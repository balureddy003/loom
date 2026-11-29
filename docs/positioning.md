# Positioning v2: the order contract for agent work

Status: proposal, draft v0.1, 2026-11-28. This file changes no schema, policy or CI. It proposes replacing the public pitch in [vision.md](vision.md); that edit needs the maintainer. The market claims here are desk research with the limits stated in section 2, not a market study.

## 1. Why a new version

The v0.1 pitch is "the open factory OS that lets anyone make a product with AI agents, run the whole supply chain from order to warranty, and sell the outcome instead of the seat". It was accurate in 2025. In the last ninety days three of its four nouns became someone else's product:

- **Software factory** became a category name, not a differentiator. Factory sells the word and the loop; Devin, Copilot, Codex, Cursor and Claude Code own execution.
- **Harness** became a standard-shaped layer: Thoughtworks calls the harness a product, OpenAI publishes harness engineering, and there are now a Unified Harness Protocol, a `.harness⟧ config standard and a harness directory.
- **Evidence and receipts** became an open-format race: OrgX's Agent Work Receipt v0.1, the IETF AER-1 draft, in-toto/SLSA attestations and AIBOM work.
- **Outcome governance** became a paper standard too: OSR with five specifications, and VBP-AI, an open procurement framework with outcome-linked monetisation tiers.

The v0.1 document says "Nobody offers that as an open standard". For the receipt half that sentence is now false, and for the harness half it is false. It is still true for exactly one thing, and that thing is small, concrete and already in `spec/⟧: **the priced order and its warranty**.

## 1a. The bet, in one paragraph

**Own the contract; rent the rest.** The receipt layer, the harness layer and the outcome-governance layer are being standardised by others and are cheap to consume; the priced, warranted order is not. So Loom should stop competing on how work is produced, import receipts instead of defining them, and make the order the object a fixed-price firm can hand a buyer. Three moves follow, in this order: (1) change the pitch and test it with eight conversations before writing code; (2) close the measurement gap so the contract carries a real number; (3) build the smallest settlement slice on one real order, then ten.

**Move 1, no code (one week).** Patch the pitch in [vision.md](vision.md) to the order contract; run five interviews with fixed-price services firms and three with buyers or legal; take the schema to the VBP-AI and OSR authors, who have policy frameworks and no per-order artefact, and to OrgX, whose receipt Loom would import. Cost: about 2 units, no runtime change. Stop if fewer than two of five firms would sign a warranty.

**Move 2, small spec changes (one week).** Decide the unit (budget units versus USD versus tokens) in one ADR, and add the event envelope that `ord_000007` needs before it can write a cost event. Without these the contract has no number in it and the warranty has no price. This is the same gap the measurement question found: ten shipped orders, zero cost records.

**Move 3, build (after moves 1 and 2).** `ord_000006` first (it is unblocked and gives orders a creation path), then `ord_000014`: quote, receipt import, settle, return, on one real order from one firm. Ten orders with real receipts and one settled warranty claim is the proof; anything larger is a platform bet that the research does not support.
## 2. Method and limits

Desk research on 2026-11-28: eleven web searches, then six pages read in full or in part (sources in section 10); the repository's own [vision](vision.md), [radar](research/radar-vol35-enterprise-context-and-harness.md) and [competitor matrix](vision-visual-first.html) were treated as prior work, not as facts. No interviews (n=0), no hands-on use of any competitor, no pricing beyond public pages. Every claim in section 3 is a snapshot of what a page said, not a measurement of a market. The repository's own matrix already says its Loom row is "design intent only"; that has not changed.

## 3. Who owns which layer

| Layer | Who is there (found, not exhaustive) | What they sell | What they leave open |
|---|---|---|---|
| Execution | Factory, Devin, Cursor, Copilot, Codex, Claude Code | agents that do the work | none of them carries a portable contract with a price and a remedy |
| Intent | GitHub Spec Kit, Tessl, Kiro | spec-first development | a spec is not a contract: no ceiling, no warranty, no settlement |
| Harness | Thoughtworks, OpenAI, Unified Harness Protocol, `.harness⟧ config, Omnigent, Tembo, LiteLLM | policy, routing, sandbox, evals | they govern execution; none owns what is owed to a buyer |
| Evidence and receipts | OrgX Agent Work Receipt v0.1, IETF AER-1, in-toto/SLSA, AIBOM, the assurance-plane paper | what ran, with what evidence, accepted by whom | receipts prove behaviour; they deliberately stop before price, ceiling and warranty |
| Outcome governance | OSR (five specs), VBP-AI (procurement framework) | doctrine and tiers for outcome contracts | paper frameworks, no per-order artefact, no runtime, no return path |
| Measurement | Mayden's Accepted Outcome Account, Manelink, Proforma, FinOps | cost per accepted outcome as analysis and advice | a metric without an object to compute it from |
| Context | Atlan, Collibra | enterprise data meaning and policy | not a bill of materials for one order |

The pattern: **every layer is being standardised except the one where money changes hands.**

## 4. The gap, stated so it can be falsified

No standard, product or paper found defines **one unit of work as a priced contract**: acceptance test, price, cost ceiling, SLA, warranty and return path, portable across vendors, with evidence imported rather than defined.

Evidence for each boundary:

- **OrgX Agent Work Receipt v0.1** (about 61,000 characters of text, read 2026-11-28): nineteen occurrences of "accept" or "acceptance", zero of price, ceiling or warranty. It records the claim and the ruling, not what is owed.
- **IETF AER-1, draft 26** (about 33,000 characters of text): a portable execution receipt for tool calls, with provenance classes; no warranty, no ceiling.
- **VBP-AI**: outcome-linked tiers and penalties for algorithmic errors. It is a procurement policy; it has no per-order artefact and does not define acceptance.
- **OSR**: governance of outcomes that compound over time. Not commerce per unit.
- **"Who Verifies the Builder?"** (arXiv, 2026-10-16): proposes a Verification Contract for what must be demonstrated before release, and an assurance plane independent of the build plane. It does not say what the work costs or what happens after acceptance.
- **Mayden, Manelink, Proforma, FinOps**: "cost per accepted outcome" is already a named metric, sold as analysis. Nobody ships the object that metric is computed from.

So the split is: receipts prove, frameworks govern, consultants measure, and **nobody prices the unit and warrants it.**

## 5. The redefinition

**Headline.** Loom: the open order contract for agent work.

**One sentence.** Loom makes agent work buyable: every order carries its acceptance test, price, cost ceiling, SLA, warranty and bill of context in one open file; a receipt from any harness plugs in as evidence; a failure becomes a return that improves the factory.

**Thirty seconds.** A buyer gets a price and a remedy instead of an hourly bill. A maker gets paid for accepted outcomes instead of activity. The evidence comes from whatever tool did the work, so nobody has to trust the maker or adopt a new agent. The factory — stations, loops, gates, context packs — is how the maker produces that evidence; it is the reference implementation, not the product.

**Three artefacts, two of which already exist in `spec/⟧:**

1. **The order is the contract** — `price⟧, `costCeiling⟧, `sla⟧, `warranty⟧, `acceptanceTest⟧, `billOfContext⟧. Already in [outcome-order.schema.json](../spec/schemas/outcome-order.schema.json).
2. **The receipt is evidence, imported** — an OrgX receipt, an AER-1 record, an in-toto attestation or a CI artefact. Loom does not define another receipt format; a competing format would be the wrong bet in 2026.
3. **The return is the remedy** — a warranty claim with root cause that feeds back into the context pack. Already sketched in [return-order.schema.json](../spec/schemas/return-order.schema.json), and the part no competitor found has.

**What we are not.** Not a coding agent. Not a harness. Not a receipt format. Not a dashboard. Not a marketplace. Not a cloud.

**Why now.** BCG (2026-10-28) reports that the top two reasons SaaS firms do not move to outcome pricing are that outcomes are not measured and not attributed. Bain (2026-08-10) draws the line at who carries quality risk: under an output model the vendor is paid regardless, under an outcome model payment depends on the result. Receipts are becoming a commodity (OrgX, AER-1), which makes the evidence side cheap to consume; legal accountability for agent-built code is now discussed in public (Stanford CodeX, 2026-02-08; Talk Think Do, 2026-11-10). The missing piece is the object the buyer and the maker sign.

**Who pays.** First: small services firms doing fixed-price work. They already sell outcomes, already eat overruns, and a ceiling plus a warranty is their language, not a developer tool. Second: enterprise procurement and legal, who need an artefact to attach to a contract. Not solo makers first; they buy tools, not contracts.

## 6. The uniqueness test

The only defensible claim is this row, not the whole vision. A buyer asks five questions:

| Question | Loom | Factory, Devin, Copilot | Spec Kit, Tessl, Kiro | OrgX, AER-1 | OSR, VBP-AI | Mayden, FinOps |
|---|---|---|---|---|---|---|
| What exactly am I buying? | a priced order with an acceptance test | a seat or a task | a spec | a receipt | a governance policy | a report |
| What if it fails later? | warranty and a return order | nothing | nothing | a rejection ruling | a penalty tier | nothing |
| Can I verify without trusting the maker? | import any receipt | vendor dashboard | no | yes | no | no |
| Can I compare suppliers on one contract? | yes, same file | no | no | no | partly | no |
| Can I audit it a year later? | event log and pack versions | vendor logs | spec history | receipt ledger | no | no |

No found competitor answers all five. That is the definition of unique we should defend, and it is narrow enough to be checked.

## 6a. Naming: what "order" means, and why it is not a feature

An **order** is the unit of exchange, not a capability. Capabilities are what Loom can do (validate a file, instantiate a template, show the floor, import a receipt); the order is the object those capabilities act on and the thing a buyer pays for. Calling it a feature would lose the only property that matters: it is countable, priceable and warrantable.

The word is chosen for the buyer, not the developer. In procurement, a purchase order states what is bought, at what price, by when, with what remedy — exactly the six fields in the schema. The cost is that developers hear "ticket" or "task", and e-commerce hears "shopping order". That is acceptable if every public first use carries the gloss.

| Word | Buyer understands | Developer understands | What it loses |
|---|---|---|---|
| **Order** (current) | yes, as in purchase order | partly, as a task | needs one gloss |
| Ticket, issue, task | no, sounds like support | yes | no price, no warranty, no buyer |
| Job, run | no | yes | transient; you do not warrant a job |
| Engagement, SOW | yes, consulting | partly | document-shaped, not per-unit |
| Contract | yes | yes | collides with the Verification Contract; use as a description |
| Deliverable | yes | partly | an output, not the priced and warranted unit |

Decision: keep **Outcome Order** as the spec noun (it is in the schema, 13 order files, the ledger, the CLI and the floor UI; renaming is a spec change with no upside), and fix the explanation instead. Every public first use gets the same gloss:

> An order is one outcome, priced and warranted: what will be accepted, what it costs, what the ceiling is, when it is due, what happens if it fails, and which context the work may use. A purchase order for software work.

And the capability is named separately, so the two never blur: **quote, settle and warrant an order.**
## 7. The wedge: quote, receipt, settlement, return

One real order from one fixed-price firm:

1. **Quote** — price, ceiling, SLA, warranty, acceptance test, bill of context. One file, `loom validate⟧ clean.
2. **Receipt** — import the receipt the agent or CI already produces; attach cost events; no new format.
3. **Settlement** — accepted: payable. Returned: the warranty clause decides who pays for rework.
4. **Return** — root cause, then a context-pack write-back so the next order does not repeat it.

The screen that shows this is the order card: acceptance result, cost against ceiling, receipt link, warranty clock, return status. No competitor screenshot looks like that, because no competitor carries the warranty.

Proposed order, not created here: **ord_000014, "order contract and settlement: quote, receipt import, return claim"**, depending on `ord_000006⟧ (order files) and `ord_000002⟧ (validation), with `ord_000007⟧'s "record cost" clause becoming receipt import. Cut from the pitch, keep in the roadmap: factory OS, supply chain, digital twin, meeting templates, marketplace, cloud.

## 8. What changes in vision.md

- **Pitch:** "Loom is the open factory OS that lets anyone make a product with AI agents, run the whole supply chain from order to warranty, and sell the outcome instead of the seat." → **"Loom is the open order contract for agent work: a price, a ceiling, an acceptance test and a warranty in one file, with a receipt from whatever agent did the work and a return path when it fails."**
- **Vision:** keep "run it on Loom means what ship it in a container means", but say what is containerised: the order and its evidence, not the agent.
- **Problem, item 1:** keep it, then add the sentence the research now supports: the receipt layer is being standardised separately; the contract layer is not.
- **Thesis:** demote the factory metaphor from headline to implementation model ("how a maker produces the evidence").
- **New line:** "Loom does not define a receipt format. It imports receipts."

## 9. Proof plan and kill criteria

Before more runtime work:

- **Five interviews**, thirty minutes, with owners of fixed-price services firms. Ask: do you sell fixed price today, who eats the overrun, would you sign a per-order warranty, what artefact do you hand the buyer, would you accept a receipt you did not produce?
- **Ten orders** on `loom-core⟧ with a real receipt and a settled cost, replacing today's ten estimates. **One warranty claim** handled end to end.
- **Publish the metric definitions** — cost per accepted outcome, first-pass yield, warranty rate — computed by the open tooling, not by a consultant.

Kill the thesis if: fewer than two of five firms would sign a warranty; buyers will not accept an imported receipt as evidence; OrgX, AER-1 or VBP-AI add price, ceiling and warranty; or GitHub ships an order object with a ceiling.

## 10. Risks

- **Warranty liability.** Model vendors provide outputs "as is"; a warranty is a contractual overlay the maker must back, possibly insured. Legal review before selling one.
- **Two-sided adoption.** Needs a maker willing to warrant and a buyer willing to hold a file. The wedge must be useful to the maker alone first.
- **Standards absorption.** Receipts move fast; import them, never compete.
- **Scope.** This is a pitch change and one small order, not a settlement platform. If it grows into billing, it becomes a different company.
- **The founder gate.** `ord_000005⟧ still blocks the hosted path; this positioning does not need hosting, which is a feature.

## 11. Sources

| Source | Date | Read | Reliability |
|---|---|---|---|
| [Factory vs Devin](https://factory.com/articles/droid-vs-devin-enterprise-workflows) | 2026-10-01 | excerpts | vendor |
| [Factory pricing](https://factory.com/pricing), [Devin pricing](https://devin.ai/pricing) | 2026 | excerpts | vendor pages |
| [BCG, SaaS pricing for agentic AI](https://www.bcg.com/publications/2026/saas-pricing-must-change-agentic-ai) | 2026-10-28 | excerpts | analyst, survey cited |
| [Bain, AI pricing reality check](https://www.bain.com/insights/ai-pricing-a-reality-check-on-effort-usage-and-outcomes/) | 2026-08-10 | excerpts | analyst |
| [Martin Fowler, SDD and three tools](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html) | 2025-10-15 | excerpts | practitioner |
| [GitHub Spec Kit](https://github.github.com/spec-kit/) | 2026 | excerpts | vendor |
| [Thoughtworks, the harness is a product](https://www.thoughtworks.com/en-us/insights/blog/generative-ai/harness-is-a-product) | 2026-11-04 | excerpts | vendor |
| [OpenAI, harness engineering](https://openai.com/index/harness-engineering/) | 2026-02-11 | excerpts | vendor |
| [Unified Harness Protocol](https://unifiedharnessprotocol.org/spec/2026-10-04) | 2026-10-04 | excerpts | open spec |
| [OrgX Agent Work Receipt](https://useorgx.com/agent-work-receipts) | 2026 | full page, keyword count | vendor + open schema |
| [IETF AER-1 draft](https://datatracker.ietf.org/doc/html/draft-zambo-aer1-26) | 2026-10-22 | full page | individual draft |
| [OSR standard](https://www.outcomesystemresult.com/standard) | 2026 | full page | open spec, CC-BY |
| [VBP-AI framework](https://github.com/ProtumAI/vbp-ai-framework) | 2026 | README | open framework |
| ["Who Verifies the Builder?"](https://arxiv.org/abs/2610.28667) | 2026-10-16 | abstract and excerpts | preprint |
| [Stanford CodeX, built by agents](https://law.stanford.edu/2026/02/08/built-by-agents-tested-by-agents-trusted-by-whom/) | 2026-02-08 | excerpts | commentary |
| [Talk Think Do, who is accountable](https://talkthinkdo.com/guides/legal-and-contracts/who-is-accountable-when-ai-writes-the-code/) | 2026-11-10 | excerpts | practitioner, legal |
| [Mayden, price the accepted outcome](https://www.mayden.ai/research/perspectives/2026-10/the-economics-of-ai-work.pdf) | 2026-10 | excerpts | consultancy |
| [Proforma, cost per accepted outcome](https://proformalabs.ai/blog/ai-evaluation-cost-per-accepted-outcome) | 2026-10-07 | excerpts | vendor |
| [Harness Hub](https://www.harness-hub.org/) | 2026 | landing | directory |