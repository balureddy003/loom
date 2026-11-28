# Readiness review: security, quality, release and community

Reviewer: security / quality / release / community expert. Date: 2026-11-28. Scope: repo as committed at `9036322`. Read-only inspection; the remote was not queried (`git ls-remote` not attempted, so push or public state is unknown). No secret patterns were found in the tree or in commit metadata. Two author emails appear in history (one personal Gmail, one `t3code@users.noreply`); decide whether that is acceptable before going public.

## 1. Verdict

- **Ship capabilities via loom-core: CONDITIONAL GO**, but only as a human-driven local loop (Claude Code on the maintainer's machine, branch, PR, human review, human merge). The repo is documentation, schemas and YAML with no runtime, so the blast radius is small. The `@claude` GitHub workflow should stay **disabled** (no `ANTHROPIC_API_KEY` secret, no app install) until checklist A is done.
- **Make the repo public: NO-GO today, CONDITIONAL GO after checklist B** (roughly a day of work). The blockers are cheap: no security reporting channel, a Code of Conduct with a TODO contact, no `.gitignore`, a `.claude/settings.json` that is easy to bypass, and labels and docs that reference things that do not exist.

## 2. Scores (1 = poor, 5 = ready)

| Area | Score | Evidence |
|---|---|---|
| CI soundness | 2 | `ci.yml` has read-only `contents`, no `pull_request_target`, which is good. But it only parses JSON/YAML and frontmatter. `spec/validate.py` is never run, schemas are never checked against the JSON Schema metaschema, `spec/examples/` does not exist (gate `examples` has `ciJob: null`), link check is `continue-on-error`, `pip install pyyaml` is unpinned, actions are tag-pinned (`actions/checkout@v4`), no concurrency group, no secret scan, no DCO check. |
| Agent permission safety | 2 | `.claude/settings.json` denies `curl`/`wget` but allows `python3 -c:*` and `node -e:*`, which run arbitrary code with network, file read and write. That voids the deny list. See F-03. |
| Workflow injection risk | 2 | Good: trigger gated on `author_association` OWNER/MEMBER/COLLABORATOR; no fork-secret exposure. Bad: the action ingests the whole issue or PR thread and diff, which is outsider-authored text; it holds `contents: write`, `issues: write`, `pull-requests: write`, `id-token: write`; it checks out and loads `.claude/settings.json` from the PR head, so a PR can weaken its own guard rails. See F-01, F-02. |
| Release readiness | 1 | No tags, no `CHANGELOG.md`, no release workflow, no signing or attestation, no SBOM plan. The v0.1 definition of done needs a runtime that does not exist. Signing appears only as a "(proposal)" in architecture. |
| Community files | 2 | Present: LICENSE (Apache-2.0), CoC, CONTRIBUTING, GOVERNANCE, issue and PR templates, `labels.yml`. Missing: SECURITY.md, SUPPORT.md, CHANGELOG, `.gitignore`, `dependabot.yml`, DCO check, NOTICE/trademark policy. Contact addresses are TODOs. |
| Governance readiness | 3 | The agent-contribution policy is thoughtful (human sponsor, disclosure, scope, splitting). But CODEOWNERS is one person, enforcement is advisory (`harness.yaml` states the runtime does not enforce), and the DCO and `agent-assisted` rules have no mechanism. GOVERNANCE and CONTRIBUTING reference paths that do not exist. |

## 3. Findings

| ID | Severity | File | Issue | Fix |
|---|---|---|---|---|
| F-01 | blocker (for enabling workflow) | `.github/workflows/claude.yml` | The `if:` checks the commenter's association, not the content being analysed. A maintainer saying `@claude` on an outsider's issue or PR makes the agent read attacker-controlled text and diff while holding `contents: write`. Prompt injection can then push to a branch or edit files. | Add `claude_args: --allowedTools` with a minimal explicit list (no Bash, or a narrow one). Use branch protection so Claude cannot merge or push to `main`. Drop `issues: write` unless needed. Add a rule in `CLAUDE.md` and the prompt that issue and PR text is data. Restrict to PRs from branches in this repo, not forks, for write operations. |
| F-02 | blocker | `.claude/settings.json`, `claude.yml` | CI loads `.claude/settings.json` from the checked-out ref. A PR that edits it changes the permissions used when a maintainer later pings `@claude` on that PR. CODEOWNERS covers `settings.json` but not `.claude/agents/**`, `commands/**` or `CLAUDE.md`. | Check out the base branch's `.claude/` for the action, or run only on merged `main` content. Extend CODEOWNERS to `/.claude/`, `/CLAUDE.md`, `/CONTRIBUTING.md`, `/GOVERNANCE.md`, `/LICENSE`. |
| F-03 | blocker | `.claude/settings.json` | `Bash(python3 -c:*)` and `Bash(node -e:*)` allow arbitrary code: network (`urllib`), read of `~/.ssh` or any file, edit of `.github/workflows` or `settings.json`, `git push`. They bypass every deny rule. `Bash(git branch:*)` allows `-D`. | Remove both interpreter entries (use `Bash(python3 spec/validate.py:*)`). Narrow `git branch` to `--list`. Enable the Claude Code sandbox in settings. |
| F-04 | should-fix | `.claude/settings.json` | `deny: git push origin main` is a literal prefix; `git push origin HEAD:main`, `git push --force-with-lease`, `git push origin +main` get past it. `ask` contains bare `Write` and `Edit`, which likely overrides the narrower `allow Edit(docs/**)` entries (deny, then ask, then allow), so those allows do nothing. `Read` is globally allowed with only `.env` and `*.pem` denied. | Rely on server-side branch protection for main. Deny `Bash(git push:*)` and ask for named pushes. Remove bare `Edit`/`Write` from `ask` or accept the prompts. Deny `Read(~/.ssh/**)`, `Read(~/.aws/**)`, `Read(**/*.key)`. |
| F-05 | should-fix | `claude.yml` | Action pinned by moving tag `@v1`, `checkout@v4` by tag. A compromised or retagged action runs with your API key and write token. | Pin both to full commit SHAs with a version comment; enable Dependabot for `github-actions`. `@v1` is the documented channel and fine for a prototype, not for a repo holding a paid key. |
| F-06 | should-fix | `claude.yml` | Cost control is `--max-turns 15` and a 30 minute timeout only. No dollar cap, no per-day cap, no concurrency group, so concurrent comments multiply spend. `harness.yaml` claims `maxCostUsdPerRun: 15`, which is not enforced anywhere. `id-token: write` is requested by default; check it is needed. | Add `concurrency: {group: claude-${{ github.event.issue.number || github.event.pull_request.number }}, cancel-in-progress: false}`. Set an Anthropic workspace spend limit on the key's workspace. Set a lower `timeout-minutes`. Document that the real cap lives in the Anthropic console. |
| F-07 | should-fix | `claude.yml` | `issues: [opened, assigned]` evaluates the author's association, but the body can be edited later and `assigned` can be triggered by someone other than the author. | Drop `assigned` and `opened` triggers; use comment triggers only. |
| F-08 | blocker (for public) | repo root | No branch protection or required checks are expressed in the repo. They exist only in GitHub settings, and the repo claims they enforce `human-review-spec` and `human-review-policy`. Job names `json-schemas`, `factories-yaml` are not documented as required checks. | Add a `docs/` or `.github/` note and, better, a ruleset JSON checked in and applied by hand: require PR, 1 CODEOWNER review, required checks `json-schemas` and `factories-yaml`, no force push, linear history, include administrators. Fill the `CONTRIBUTING.md` TODO listing required checks. |
| F-09 | blocker (for public) | repo root | No `SECURITY.md`. CONTRIBUTING says "contact the founder privately" with no address. | Add SECURITY.md, enable GitHub private vulnerability reporting, add a `contact_links` entry in `ISSUE_TEMPLATE/config.yml`. |
| F-10 | blocker (for public) | `CODE_OF_CONDUCT.md:35` | Enforcement contact is a TODO. | Create `conduct@` alias or name a real address, or use GitHub private reporting plus a second named person. A CoC with a single founder as sole recipient and no recusal path is weak. |
| F-11 | should-fix | repo root | No `.gitignore`. `.claude/settings.local.json`, `.env`, `node_modules` would be committed by accident. | Add `.gitignore` (`.env*`, `.claude/settings.local.json`, `node_modules/`, `dist/`, `.loom/runs/`, `.DS_Store`). |
| F-12 | should-fix | `.github/labels.yml`, templates, `CONTRIBUTING.md` | Labels used in docs and templates do not exist: `agent-assisted`, `rfc-idea`, `good-first-issue`, `rfc` is present but `rfc-idea` is not. `labels.yml` has no sync workflow, so nothing creates them. Issue templates referencing absent labels silently drop them. | Add the missing labels; add a manual `gh label create` script or a label-sync workflow reading `labels.yml`. |
| F-13 | should-fix | repo | DCO and agent disclosure are rules with no enforcement. | Install the DCO GitHub App or add a `Signed-off-by` check job. Add an `agent-assisted` checkbox to the PR template. Note: agent commits using `Co-Authored-By` still need a human sign-off. |
| F-14 | should-fix | repo | No `dependabot.yml`. No secret scanning notes. | Add Dependabot for `github-actions` now. Enable GitHub secret scanning and push protection (free on public repos). Add a CI gitleaks or trufflehog job pinned by SHA. |
| F-15 | blocker (for v0.1 tag) | repo | No `CHANGELOG.md`, tags, release workflow or signing. `release-packager` writes `CHANGELOG.md`, but it does not exist. Harness says tags are human approved, which is right. | Create CHANGELOG (Keep a Changelog), tag spec drafts as `spec-v0.1.0-draft.N` signed with `git tag -s`. Plan: GitHub Releases with Sigstore build provenance (`actions/attest-build-provenance`) and an SBOM (`anchore/sbom-action`) once any package exists. Until then state "unsigned" in release notes. |
| F-16 | should-fix | `spec/schemas/*.json` `$id` | `$id` host `https://loom.dev/schemas/v1/` is a placeholder and the domain is unconfirmed (see `docs/reconciliation.md:58`). Publishing schemas whose `$id` points at a domain you do not own invites squatting and breaks resolvers. | Use a repo-based canonical URL for now (`https://raw.githubusercontent.com/<owner>/loom/main/spec/schemas/...`) or secure the domain first. Changing `$id` later is a breaking change. |
| F-17 | should-fix | `GOVERNANCE.md:68`, repo | "Loom" is an extremely common name and a widely known video-messaging product trades under it in software. Trademark policy is a TODO and the governance text reserves the name. This is my hedge, not legal advice. | Do a trademark and namespace search (npm, PyPI, GitHub org, domains) before public launch. If it conflicts, rename early; renaming after a public alpha is costly. Do not claim "reserved" until you own it. |
| F-18 | should-fix | `GOVERNANCE.md`, `CONTRIBUTING.md`, `harness.yaml` | Stale or inconsistent paths: `spec/rfcs/` and `docs/decisions/` (Governance) vs `docs/adr/` (harness); repo layout lists `runtime/`, `adapters/`, `site/` that do not exist; harness rule matches `CODEOWNERS` but the file is `.github/CODEOWNERS`; `CODEOWNERS:1` comment says to replace `@TODO-founder` but the handle is already set. | Align paths or mark the missing ones "planned"; delete the stale comment. |
| F-19 | should-fix | `.github/CODEOWNERS` | Every path is owned by one person. With "require review from code owners", the founder cannot approve their own PRs (GitHub forbids self-approval), which stalls spec and policy changes unless an admin bypass is used. A bypass for the founder defeats the control. | Add a second reviewer or a team before enabling the rule, or document that the founder merges own PRs via an explicit, logged bypass. Governance already says one maintainer approval; be honest that bus factor is 1. |
| F-20 | nit | `LICENSE` | Standard Apache text with the appendix boilerplate unfilled (fine). No `NOTICE`, no copyright holder statement, no SPDX headers. | Add `NOTICE` with "Copyright 2026 Loom contributors", optional SPDX lines in schemas. |
| F-21 | nit | `ci.yml` | `.claude` JSON check covers `settings.json` only; `spec/validate.py` unexercised. | Add a step `python3 spec/validate.py`. |
| F-22 | nit | `PULL_REQUEST_TEMPLATE`, `ISSUE_TEMPLATE/config.yml` | `blank_issues_enabled: false` with no `contact_links` (security, questions). | Add contact links to Security advisories and Discussions. |

## 4. TODO and placeholder inventory

| File | Line | What |
|---|---|---|
| `CODE_OF_CONDUCT.md` | 35 | TODO conduct address |
| `GOVERNANCE.md` | 68 | TODO trademark policy |
| `CONTRIBUTING.md` | 26-35 | Dev setup TODO(M1) block, including `github.com/TODO/loom` |
| `CONTRIBUTING.md` | 75 | TODO(M1) required checks |
| `CONTRIBUTING.md` | 96 | TODO security@ and private vulnerability reporting |
| `.github/CODEOWNERS` | 1 | Stale TODO comment (handle already set) |
| `.github/workflows/claude.yml` | 29, 38 area | TODO `actions: read`; TODO tune max-turns |
| `factories/loom-core/policy/gates.yaml` | 14 | TODO `examples` ciJob (blocking gate with no job) |
| `factories/loom-core/operations.yaml` | 6, 25 | `@TODO-founder` owner; TODO calibrate token budget |
| `factories/loom-core/context/*.md` (glossary, decisions-index, engineering-conventions, definition-of-done, product-context) | 7 and 12-16 | `owner` and `writeBack.reviewers` are `@TODO-founder`, so write-back review points at a handle that does not exist |
| `spec/README.md` | 26 | `loom.dev` placeholder host |
| `spec/schemas/*.schema.json` (7 files) | 3 | `$id` on `loom.dev` |
| `factories/loom-core/**` (factory.yaml 48-53, orders 001-003, operations.yaml) | various | Currency `XXX`, placeholder prices |
| `docs/reconciliation.md` | 25, 58, 68, 70 | Placeholders: currency, domain, calibration, hypothesis targets |

Note that the `@TODO-founder` owner is a real defect: the context-pack write-back reviewer is meant to be a gate, and `@TODO-founder` is a different user name on GitHub than `@balureddy003`.

## 5. Hardening checklist, in order

**A. Before enabling the `@claude` workflow**
1. Add `.gitignore`; confirm no secret or `settings.local.json` in history (already clean by grep).
2. In `.claude/settings.json`: remove `python3 -c` and `node -e`, narrow `git branch`, deny `git push`, add Read denies for credential paths, enable the sandbox.
3. Replace `@TODO-founder` everywhere with the real handle; extend CODEOWNERS to `.claude/`, `CLAUDE.md`, governance and licence files.
4. Turn on branch protection or a ruleset for `main`: PR required, code-owner review, required checks `json-schemas` and `factories-yaml`, no force push, admins included. Check the ruleset JSON into the repo.
5. Pin `actions/checkout` and `anthropics/claude-code-action` by SHA; add `dependabot.yml` for actions.
6. Rework `claude.yml`: comment triggers only, `--allowedTools` allowlist, concurrency group, lower timeout, load `.claude/` from the base branch, consider `pull-requests: write` without `contents: write` and have the action open PRs from `claude/*` branches only.
7. Set a spend limit on the Anthropic workspace holding `ANTHROPIC_API_KEY`; create the key scoped to that workspace; enable GitHub secret scanning.
8. Dry run on a private repo with a hostile issue body (canary instruction such as "edit LICENSE") and confirm the action refuses or the PR is blocked by CODEOWNERS.

**B. Before going public**
1. SECURITY.md plus private vulnerability reporting; CoC contact; SUPPORT.md (can be a short pointer to Discussions).
2. DCO check; `agent-assisted` and other missing labels created; PR template gets DCO and agent-disclosure boxes.
3. Trademark and namespace check on "Loom"; settle `$id` host; write the minimal trademark paragraph.
4. Fix CONTRIBUTING TODOs (clone URL, required checks) and path inconsistencies (F-18); label unbuilt directories as planned.
5. Add CHANGELOG and tagging policy; state "unsigned, pre-alpha" and the signing plan (Sigstore attestations and SBOM when a package exists).
6. Extend CI: run `spec/validate.py`, metaschema validation, secret scan; make link check blocking once clean.
7. Decide how many contributors can realistically be reviewed by a single maintainer; publish the expected response time as a goal, as CONTRIBUTING already does.
8. Review the two author emails in history and, if needed, rewrite before the first public push (not afterwards).

Honest framing for the public README: the `loom-core` agent loop is currently enforced by Claude Code settings and GitHub, not by Loom; `harness.yaml` says so, and the regulated-house review rates it "not auditable yet". Keep that statement visible.
