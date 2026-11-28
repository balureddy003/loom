# Brief 05: Assurance level

**Status:** draft, hypotheses to test. **Owner role:** design lead with the harness and provenance workstreams.

## Who

Security lead, compliance officer, internal or external auditor, a client's vendor-risk reviewer, and the platform lead who answers them. They are skeptical by role. They need evidence they can check, not a dashboard that says all is well.

## Promise

Evidence arrives without being asked for.

## Today

Audit asks arrive late and are answered by hand from pull requests, chat logs and screenshots. Agent actions leave little trail. Nobody can say which model or context produced a change, who approved it, or whether the person who built it also approved it. (Hypotheses; the regulated-house reviewer raised these.)

## Jobs to be done

1. Show who or what made a change, with what context, and who approved it.
2. Show that policy was enforced, not only written down.
3. Answer a client's security questionnaire without a scramble.
4. Investigate an incident: what did this agent touch?

## Moments that matter

| Moment | Trigger | Designed experience | Surface | Feeling to aim for |
|---|---|---|---|---|
| Audit request | "Show change control for Q3" | Choose a scope and period, get an evidence bundle: orders, approvals, gate results, provenance, policy in force, all signed | Evidence export | Ready |
| Release approval | Order reaches Inspecting | An approver, who is not the builder, sees the diff, test result, cost and provenance and signs | Order detail | Accountable |
| Policy check | New agent or tool | See what it may do under the default-deny policy, and every denied or asked action so far | Harness view | Assured |
| Incident | Something went wrong | Trace from an order to every agent action and tool call, in order | Provenance view | Informed |
| Questionnaire | Client asks about data handling | Answers draw from the policy in force: model providers, regions, data classes, retention | Policy view | Efficient |

## Never make them learn

How the event log is stored, schema syntax, or runtime internals. They read evidence and verify signatures.

## Vocabulary shown

Evidence, approval, approver, policy, denied, provenance, retention. Station and loop terms stay out of the way.

## Success measures (hypotheses)

| Measure | Target | How measured |
|---|---|---|
| Produce an evidence bundle for one quarter | Under 10 minutes | Moderated test with a mock audit |
| Separation of duties: builder cannot approve their own change | 100% enforced | Automated test |
| Auditor accepts the bundle as sufficient for a mapped control | At least one of SOC 2 or ISO 27001 control families | Review with a real assessor |
| Incident trace from order to agent actions | Under 5 minutes | Moderated test |

## Customization

**Rings 3 and 4.** Policy packs per client or regulation, custom gates, evidence mappings and retention rules, and extension fields for audit data. This is the one level where deep customization is the main use.

## What this requires of the product

- A tamper-evident record. Proposal: signed attestations using in-toto and Sigstore instead of a custom chain; see [adopt-extend-differentiate.md](../adopt-extend-differentiate.md).
- Agent identity and separation-of-duties rules in the harness policy schema.
- Model-provider, region and data-class rules, because data leaving the perimeter is the first question asked.
- An evidence bundle and a control mapping in the free tier, not only in paid Cloud.
- Approvals recorded as evidence tied to the diff digest.

## Risks and open questions

- The current log is plain files in git, which the author of a change could rewrite. Tamper evidence must come first.
- Retention, export and legal hold are planned as paid Cloud features, which a regulated team may reject. Revisit the free versus paid boundary.
- An inspector agent attesting to its own work does not count as independent review.
- Legal and regulatory interpretation needs a qualified person; this brief does not provide it.

## Test tasks

"A client asks for proof that no AI-generated change shipped without human approval last quarter. Produce it." Then: "Show me everything agent X did on order Y."

## Inputs

[Regulated-house review](../reviews/regulated-software-house.md), [outsourcer review](../reviews/offshore-outsourcer.md), [synthesis](../reviews/synthesis.md). Simulated; verify with a real assessor.
