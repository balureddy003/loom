# Readiness synthesis: can Loom start shipping Loom?

Five reviewers assessed the repo. Four wrote readiness reports and one designed the GitHub Project system. All findings are from reading files and light checks. Nothing was run in CI, and the remote has no commits yet.

| Report | Verdict | Lowest scores (of 5) |
|---|---|---|
| [Dogfood](dogfood.md) | Conditional go | Runnable end to end 2, cost and WIP tracking 2, automation 2, inspector independence 2 |
| [Spec and architecture](spec-architecture.md) | Conditional go | Traceability 1, completeness 2, stability 2 |
| [Product and experience](product-experience.md) | Conditional go | PRD readiness 1, research grounding 1.5, positioning 2, roadmap alignment 2 |
| [Security, release, community](security-release-community.md) | Conditional go to ship, **No-go to go public** | Release 1, CI 2, agent permissions 2, workflow injection 2, community files 2 |
| [Project design](../project-management.md) | Design delivered, not applied | Not scored |

## Verdict

**Conditional go.** Start building capabilities through `loom-core`, as a human-driven local loop with Claude Code. Do not go public. Do not enable the `@claude` workflow. Do not promise anything beyond milestone M3 as a product commitment until PRD-001 exists and real interviews are done.

## Why it is only conditional

1. **Order 001 cannot run as written.** It describes schemas and a README that already exist, and its cost ceilings disagree (10, 5 and 5). There is no `spec/examples/`, no changelog, and the validator never checks invalid examples.
2. **Agent guardrails are weaker than they look.** `.claude/settings.json` allows `python3 -c` and `node -e`, which can write the files its denies protect. Bare `Edit` and `Write` sit in `ask`, which may disable the narrower allow rules. CI reads settings from the pull request head, so a PR can weaken its own guardrails.
3. **The spec has three competing extension conventions** and every schema forbids extra fields. Gates in orders are free text with no VerificationGate schema. There is no event envelope, and CostEvent lacks `humanMinutes`, `model` and `provider`.
4. **No real research and no PRD.** All evidence is simulated. Experience briefs exist, but no milestone carries a persona-level experience criterion.
5. **Nothing is pushed.** CI has never run, there is no branch protection, and a single code owner means no one can review the owner's pull requests.

## Done during this session

`.gitignore` added. Snake_case field names, a garbled sentence and an invalid `planned` status fixed in the command and agent files. Owner handles set to `@balureddy003` in the context packs and `operations.yaml`.

## Ordered path

**A. Human steps** (need GitHub, tokens or approval)
1. Push `main` and confirm CI.
2. Fix `.claude/settings.json`: remove `python3 -c` and `node -e`, deny `git push`, add credential-path read denies.
3. Create a GitHub ruleset for `main`: pull request, required checks `json-schemas` and `factories-yaml`, no force push, admins included.
4. Set a spend limit on the Anthropic workspace before any key is used.
5. Extend CODEOWNERS to `.claude/`, `CLAUDE.md` and governance files and remove its stale comment.
6. Run `gh auth refresh -s project`, then the project setup script step by step. Details in [project-management.md](../project-management.md).
7. Copy the staged workflow into `.github/workflows/`. The agent was denied permission to write there.

**B. Work Claude can do next**
1. Rescope order 001 to the real remaining work and align its ceilings.
2. Create `spec/examples/` with valid and invalid cases, extend `validate.py` and add a CI job.
3. Add a changelog and the missing community files (SECURITY.md, SUPPORT, dependabot, DCO check).
4. Draft RFC-1 extensions, RFC-2 event envelope and cost fields, RFC-3 VerificationGate.
5. Draft PRD-001 for the Lite-mode maker flow, after about six real interviews.

**C. Before the first runtime slice**
RFC-1 to RFC-3 accepted. Then build `loom validate`, the event log, and cost recording with a ceiling check, in that order.

**D. Before going public**
Hardening list in the [security report](security-release-community.md) section 5B, a conduct contact, the name and domain check, and a trademark check.

## Where the reviewers agree

All four reports give the same first move: a human-run loop on a narrow order, recording real cost and experience. The product and security reports both say to lead the first public message with cost per accepted outcome, not the 13-step supply chain.

## What is good

Per the reports: the files are consistent with each other, every referenced path resolves, all schemas validate and the factory files conform to them. Several reviewers also called out the default-deny posture and the traceable chain from research to order as the right shape.

## Decisions waiting on you

See [../reconciliation.md](../reconciliation.md), the project owner decisions in [project-management.md](../project-management.md), and the day 3 and 4 list in the [founder guide](../founder-guide.md).
