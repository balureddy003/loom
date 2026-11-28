# Review: CTO of a regulated-domain software house

## 1. Who I am

*Simulated composite persona, not a real person.* CTO of a ~90-person house building software for banks, insurers and healthcare providers; ISO 27001 and SOC 2 certified. We sell fixed-scope projects and long-running managed change retainers. Margin depends on delivering fast without failing a client audit. A single major finding can freeze a retainer. Clients increasingly ask in due-diligence questionnaires what AI touches their code (regulatory context, informed opinion and not verified by me for this review: [EU AI Act](https://eur-lex.europa.eu/eli/reg/2024/1689/oj), [DORA](https://eur-lex.europa.eu/eli/reg/2022/2554/oj) third-party and ICT change expectations).

## 2. Top 6 pain points (ranked)

1. **Evidence of human review on every change.** Auditors sample PRs and ask who approved, with what authority. Shows up as SOC 2 change-management findings. Agent PRs are rubber-stamped and the sample fails.
2. **Separation of duties and agent identity.** Who or what authored a change, and could the same actor approve it? Agents committing under a developer's token is a finding today.
3. **Data leaving the perimeter.** Client code, schemas and test data sent to model providers breach data-residency and DPA clauses. Shows up as client trust loss and contract disputes.
4. **Change control and release delay.** Every release needs a traceable ticket, test evidence and a rollback plan. Assembling this by hand costs days per release.
5. **Retention and tamper-proof records.** Clients require logs for years and legal hold. We pay for this in storage and in audit scramble.
6. **Cost and supplier risk of AI tooling.** Unmetered usage, unvetted plugins and adapters, and no per-client attribution for billing.

## 3. Fit table

| # | Pain point | Score | Evidence in Loom |
|---|---|---|---|
| 1 | Human review evidence | 2 | `human-review-spec/policy` gates rely on GitHub CODEOWNERS plus branch protection (`gates.yaml`); `writeback.approved` and `action.asked` events and `loom order evidence` (`ux.md` F, `architecture.md` s5). Reuses controls auditors already know, but approval is not a first-class, signed record. |
| 2 | Separation of duties, agent identity | 1 | Event envelope has `actor {kind, id}` (`architecture.md` s5), but local identity is "Git identity" (s11); SSO/SCIM only in Cloud. No rule that the author cannot approve. |
| 3 | Data egress | 1 | `net.request` deny by default, `sandbox.network: none` (`harness.yaml`). But the model call itself is the egress and the schema has no model/provider or region allowlist and no data classification on prompts. |
| 4 | Change control, release delay | 2 | Outcome Order with acceptance test, provenance on `artifact.produced`, release package with provenance (`architecture.md` s5, s9). Good shape for change records; most gates are `ciJob: null`, manual. |
| 5 | Retention, tamper evidence | 1 | Append-only NDJSON in git; `sig?` is optional and unspecified; retention, export and legal hold are "Cloud, paid, M10" (s11, roadmap). |
| 6 | Cost and supplier risk | 2 | `cost.recorded`, `budgets`, `spend` rule, signed pinned adapters (s9); signing is marked "(proposal)". |

**Would an auditor accept it as evidence?** Provenance: partly. It names agent, version, policy and pack digests, which is more than most tools give me, but nothing is signed or anchored today. Verification gates: yes for the CI-backed ones (they are ordinary CI results); no for the "performed by inspector" gates, which are an agent attesting to itself. Default-deny policy: acceptable as a design control, but `harness.yaml` states "the runtime does not enforce yet"; enforcement today is Claude Code settings and GitHub. I audit operating effectiveness, not intent. Event log: not as written. A text file in a repo that anyone with write access can edit or rewrite is not tamper-evident.

## 4. 30-day pilot and what an auditor must see

Pilot on one internal, non-client repo, then one low-risk client module with written consent. Use GitHub enforcement (not the unbuilt runtime), a dedicated bot identity per agent role, and a named human approver distinct from the requester. Self-hosted or contractually zero-retention model endpoint in our region.

An auditor must be able to pull, for a sample of N changes: the order and acceptance test; the agent identity, model and version; the policy version in force at the time; the list of allowed/denied/asked actions; the named human approver, timestamp and the diff they approved; gate results linked to CI runs; and proof the record was not altered afterwards (hash chain or external anchor). If `loom order evidence` produces that bundle reproducibly, I will count the pilot as a success.

## 5. Objections and deal-breakers

- **Tamper evidence (deal-breaker).** No hash chaining, no signing requirement, no external anchor. "If the files disagree with the log, the log wins" assumes the log is trustworthy. Open question 1 on merge strategy suggests even shard integrity is undecided.
- **Separation of duties.** Nothing prevents the agent's requester from approving its output. I need an enforced rule, not convention.
- **Agent identity.** `actor.id` is free-form. I need per-agent credentials that map to a named, revocable identity, ideally workload identity, not shared API keys (`secrets: [ANTHROPIC_API_KEY]` is one shared secret).
- **Data to model providers.** Loom is vendor-neutral and sits above Claude, Codex, Devin and Cursor, so it can route client code to any of them. I need a per-factory provider and region allowlist, plus a rule that prompts carrying classified context are blocked, not logged after the fact. Trace level `tool-calls` or `full` also stores prompts and outputs locally; that is itself client data needing retention rules.
- **Retention.** Daily files in git conflict with erasure duties (GDPR-style) because history is immutable. Need a documented approach: crypto-shredding or pointers to external payloads.
- **Approvals as evidence.** GitHub approvals can be dismissed, branches force-pushed by admins, and CODEOWNERS is currently modified and unreviewed in this working tree. Approvals need to be events with identity and diff digest.
- **Local-first vs hosted.** The pitch says audit is "Git history + event log" locally, but the real audit features (retention, export, legal hold, SSO) are paid Cloud, M10, and Cloud sends data off-box. That is an uncomfortable bait-and-switch for a regulated buyer. Be honest that the free tier is not audit-grade.

## 6. Fluff or over-engineered, and what is missing

**Over-engineered for me:** the manufacturing metaphor (Sell, Distribute, Retire and recycle), the marketplace, make-to-stock catalog, price and warranty on orders, and meeting templates. I do not sell Loom outputs as catalog items; I sell compliant delivery.

**Missing:** a risk or classification field on orders (client, data class, criticality) driving which gates apply; model and provider inventory with approval status; a mapping of controls to SOC 2 / ISO 27001 Annex A so my auditor can reuse it; incident and kill-switch records (the "stop-the-line" idea is good, make it auditable); evidence retention and export without Cloud; independent verification, so an agent never attests its own work; and a dry-run mode showing what policy would have blocked.

## 7. Verdict: **Watch** (pilot only the harness and evidence ideas, not the platform)

Loom is pre-alpha, and its default-deny and event-sourced provenance are the right shape. It is not auditable yet.

**Single most important change:** make the event log tamper-evident and approvals first-class. Require each event to carry a hash of its predecessor and a signature from a per-actor key; sign human approvals over the diff digest; publish the head hash externally (signed git tag or transparency log). Make `sig` mandatory, not optional.

**Two more:**
1. Add `identity` and `separationOfDuties` to the harness-policy schema (approver must differ from requester and from the agent's sponsor; per-agent credentials) and add model-provider, region and data-class allowlists so egress to model providers is a policy decision.
2. Ship the evidence bundle (`loom order evidence`) and a retention and legal-hold design in the free tier, with a SOC 2 / ISO 27001 control mapping, before any Cloud work.
