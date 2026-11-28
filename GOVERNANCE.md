# Governance

Loom is an open project. This document says who decides what, how that changes as the project grows, and how the neutral spec stays neutral. It is deliberately light today and will be revised at the triggers listed below.

## Principles

1. **The spec is neutral.** The Loom spec (`spec/`) is Apache-2.0 and must be implementable by anyone, including competitors of any hosted Loom service.
2. **Decisions are written down.** Anything that changes the spec, governance, or licensing goes through a public RFC.
3. **Open core stays honest.** The local runtime and CLI are never crippled to sell the hosted tier. Loom Cloud sells shared state (SSO, audit, cost rollups, hosted runners), not basic function.
4. **Commercial interest is disclosed.** Anyone with a commercial stake in a proposal says so in the RFC.

## Roles

| Role | Who | Can do |
|---|---|---|
| Contributor | Anyone | File issues, send PRs, comment on RFCs |
| Reviewer | Contributor with 5+ merged PRs in an area, nominated by a maintainer | Approve PRs in that area (listed in CODEOWNERS) |
| Maintainer | Sustained contributor, nominated and approved by lazy consensus of maintainers | Merge PRs, cut releases, triage |
| Spec editor | Maintainer who also owns spec quality | Shepherd RFCs, merge accepted RFCs, tag spec versions |
| Founder / BDFL | Balu Reddy (initial) | Final call when maintainers cannot reach consensus, until the steering group exists |

AI agents (Claude Code, Codex, Devin and similar) are contributors, never maintainers or reviewers of record. See CONTRIBUTING.md.

## Phase 1: benevolent founder (now until the steering trigger)

- The founder has final say, but is expected to use it rarely and to explain it in writing when used.
- Day-to-day changes need one maintainer approval. Spec changes need an accepted RFC.
- The founder publishes a short monthly "state of Loom" note: what shipped, what was decided, what is hard.
- Each decision of consequence is recorded as a short ADR in `docs/decisions/`.

## Phase 2: steering group

**Trigger (any one):** 10 or more active maintainers or reviewers, OR 3 or more organizations shipping production use who ask for a say, OR the first paid Loom Cloud customer. Hypothesis: this arrives between month 9 and month 15.

- Steering group of 5 seats: 2 founder or company-appointed, 3 elected by maintainers from the community. No single employer holds more than 2 seats.
- Decisions by consensus, falling back to a simple majority. The founder keeps a limited veto only on trademark and license matters, and gives it up when the foundation transition happens.
- Meetings are public, with notes published within 7 days. Loom's own Meeting Templates are used for this (dogfooding).

## Phase 3: foundation question

Open question, not a commitment. Revisit when the steering group exists AND at least one of: a second commercial vendor ships a conformant implementation, an enterprise customer asks for vendor-neutral stewardship of the spec, or a trademark dispute appears.

Options to evaluate then:

- Stay independent with a fiscal host (lowest overhead, keeps speed).
- Donate the spec (not the Cloud product) to a neutral foundation such as the Linux Foundation or CNCF family. Backstage went this route and is the closest precedent.
- Create a standalone spec foundation.

Whatever is chosen, the spec, the trademark "Loom" for the spec, and the conformance suite move to neutral ownership. The hosted Cloud product and its brand remain commercial.

## Spec change process

1. Open an issue labelled `rfc-idea` for discussion.
2. Write an RFC in `spec/rfcs/NNNN-title.md` using the template in CONTRIBUTING.md.
3. A spec editor assigns a shepherd. Minimum comment period: 7 days for additive changes, 14 days for breaking changes.
4. Acceptance requires approval from the shepherd and one more maintainer, with no unresolved blocking objection. Breaking changes require approval from two maintainers who do not work for the same organization when that is possible.
5. Accepted RFCs must name a conformance test before they are marked implemented.

Spec versioning follows semantic versioning with a stability label per object (`experimental`, `beta`, `stable`). Only `stable` objects carry compatibility guarantees.

## Conflict resolution

Disagreements go: discussion in the thread, then a maintainer call, then the founder (Phase 1) or steering group (Phase 2). Conduct matters go through CODE_OF_CONDUCT.md and are never decided by the person involved.

## Trademark and licensing

- Code and spec: Apache-2.0.
- The Loom name and logo: reserved, with a permissive use policy for community projects ("works with Loom", "Loom-compatible" for passing conformance). TODO: write the policy before the marketplace opens.
- Contributions use the Developer Certificate of Origin (DCO sign-off). No CLA, to keep the barrier low. Revisit only if a foundation requires one.

## Amending this document

Changes to GOVERNANCE.md need an RFC and approval from the founder (Phase 1) or a steering group majority (Phase 2).
