# Reconciliation: conflicts and open decisions

Five experts wrote the first drafts in parallel: vision, architecture, UX, roadmap and the `loom-core` factory. This file records where their work disagrees or leaves gaps, what was already fixed, and what needs a human decision. Everything here is a proposal until someone with authority accepts it.

## Fixed during integration

- **Key naming.** The schemas use camelCase. The factory drafts said snake_case and `bill_of_context`. `CLAUDE.md`, the planner agent and the engineering conventions now say camelCase and `billOfContext`.
- **Parsing.** All eight schemas, `.claude/settings.json` and every YAML file under `factories/` and `.github/` parse. The architecture expert reported that the schemas validate under draft 2020-12 and that their examples conform. The integration pass re-checked parsing only, not that example validation.

## Spec gaps found by building the first factory

The schemas forbid extra keys, so these live in sidecar files (`x-` kinds) until an RFC adds them to the spec.

| Gap | Where it lives now | Proposed fix |
|---|---|---|
| Factory lifecycle state and the three commissioning check statuses | `factories/loom-core/operations.yaml` | Add `lifecycle` to FactoryTemplate |
| WIP limits, weekly capacity, stop-the-line rules | `operations.yaml` | Add `capacity` and `economics` blocks |
| Catalog items lack cost ceiling, SLA, warranty, loop, route | `operations.yaml` | Extend catalog item |
| Order `title`, `dependsOn`, `actuals`, and states `draft`, `ready`, `stopped` | `orders/ledger.yaml` | Add fields, or keep a ledger as a separate kind |
| Verification gates | `policy/gates.yaml` | Write the VerificationGate schema (listed as planned) |
| Meeting cadence enum lacks design review and commissioning review | Mapped to `order-review` and `ad-hoc` | Extend the enum |
| Loop success metric text and escalation target | YAML comments | Add fields to LoopContract |
| Per-role permissions and the human-approval list | Subagent tool lists and comments | Extend HarnessPolicy |
| Context Pack quality checklist | In the pack body | Add a field |
| Placeholder currency for budget units | Uses `XXX` | Define a units concept |

## Cross-document inconsistencies to watch

- **Directories.** Architecture adds `.loom/events/` and `.loom/registry/` to the settled list. Vision, UX and roadmap should be read with that in mind.
- **Error codes and exit codes.** UX proposes `LOOM-Exxx` codes and exit codes 0 to 4 as a public contract. Architecture has not agreed to it.
- **Buyers without git.** Architecture notes that non-git buyers cannot place orders before Loom Cloud exists. Vision sells to outcome buyers from day one. Roadmap should schedule an inbox adapter, or the vision should narrow its early claim.
- **Where the Meeting runner ships.** UX asks whether it ships in the first-community release. Roadmap places meetings later. Decide.
- **Milestone order.** Roadmap puts gates and economics before the control tower UI. UX leads with the control tower. Confirm the roadmap order.
- **Length.** Every doc exceeds its length target: vision 2,355 words, architecture 2,865, UX 3,208, roadmap 2,951. Trim after review.
- **Unrendered.** Mermaid diagrams and `ux-wireframes.html` were not rendered or opened in a browser.

## Pressure test by simulated company reviewers

Five simulated reviewers (agency, offshore outsourcer, product studio, regulated house, indie SaaS vendor) gave four verdicts of Watch and one of Pilot. See [reviews/synthesis.md](reviews/synthesis.md). Items that touch the earlier drafts:

- The roadmap should lead with cost evidence and one real template, `web-product-studio`, before the marketplace or Cloud.
- The spec needs a `Client` object and `humanMinutes` in CostEvent, and the event log needs tamper evidence.
- The Cloud boundary in `GOVERNANCE.md` conflicts with two reviewers who need audit export and tenancy in a self-hosted tier.
- The vision headline oversells the supply chain for small firms. Consider leading with cost per accepted outcome.

## Adopt-first review

[adopt-extend-differentiate.md](adopt-extend-differentiate.md) proposes that Loom build only six model objects and adopt proven open source elsewhere. It conflicts with the current drafts in these places:

- Schemas forbid extra fields, which blocks customization. A namespaced `extensions` field is the first RFC.
- The custom JSON-RPC adapter host should become MCP-compatible.
- The custom policy engine and hash-chained log should defer to Cedar or OPA and to in-toto with Sigstore.
- Cost events should export as OpenTelemetry.

## Decisions waiting on a human

1. **Primitive count. Decided 2026-11-28:** five primitives and one unit of work. Outcome Orders stay a core spec object that all five primitives act on, not a sixth primitive.
2. **Name.** Confirm "blackstage" meant Backstage, and whether you own a domain. The schemas use `loom.dev` as a placeholder.
3. **Payments.** Loom records price and acceptance and never holds money. Architecture and UX both assume this.
4. **Contribution terms.** DCO only (drafted) or a CLA, which Cloud relicensing would need.
5. **Governance.** Founder-led now, steering group later, and whether the spec moves to a neutral foundation.
6. **Free-forever list and Cloud pricing.** Seat or usage, and the marketplace revenue share.
7. **Telemetry.** Opt-in or none. Several community and marketplace metrics depend on it.
8. **Repo and org.** Visibility decided 2026-11-28: public but unannounced. Still open: GitHub org, final repo name, and the owner handle for CODEOWNERS.
9. **Community platform.** Discord or Matrix.
10. **Stop-the-line default.** Automatic stop on a yield or ceiling breach, or warning only.
11. **Claude GitHub Action.** May it open PRs or only comment, and API key or OAuth token. Its required permissions were not verified against the official setup guide.
12. **Calibration.** Budget unit, weekly capacity, per-order ceiling and the first-pass yield target are placeholders.
13. **Market figures.** Verify every statistic in the blueprint against its original source before public use. Gartner's factory report was seen only through secondary coverage.
14. **Hypothesis targets.** The 12-month targets in vision and roadmap are placeholders until interviews happen.
15. **Two audiences.** Decided 2026-11-28: one system, narrow public door. See [company-os.md](company-os.md#what-we-say-publicly-and-when).
16. **Delivery surface for the first value journey.** Decided 2026-11-28: a thin hosted onboarding app with runs in the user's GitHub repo. See [ADR-018](adr/ADR-018-thin-hosted-first-value-slice.md). This pulls a thin hosted slice ahead of full Cloud.
17. **Sequence of the first value journey.** Decided 2026-11-28: after the v0.1 alpha (M4), not after M5. See [roadmap.md](roadmap.md) and [PRD-001](prd/PRD-001-first-value-journey.md).
18. **Repo visibility.** Decided 2026-11-28: public but unannounced, replacing the private-through-Phase-0 choice. See [roadmap.md](roadmap.md#public-repo-hardening-and-launch-gate).
