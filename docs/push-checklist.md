# Push and hardening checklist

The repo is **public but unannounced** (decided 2026-11-28, D-010). It is already visible, so the hardening steps below are urgent. Steps marked **You** need your GitHub account, your approval, or a file the repo's own settings stop agents from editing.

## Done

| Step | Status |
|---|---|
| First push; CI green on all three jobs (`json-schemas`, `factories-yaml`, `markdown-links`) | Done |
| No secret patterns found in tracked files; no email addresses in tracked files | Done |
| Secret scanning and push protection are enabled (checked through the GitHub API) | Done |
| CODEOWNERS covers `.claude/`, `CLAUDE.md` and the governance files | Done |
| Branch ruleset prepared at `.github/rulesets/main.json`, not applied | Done |
| `SECURITY.md`, `SUPPORT.md` and a Dependabot config for GitHub Actions added | Done, uncommitted |
| `agent-assisted` and `rfc-idea` labels added to `labels.yml` | Done, uncommitted |

## Do now, in this order

| # | Who | Step |
|---|---|---|
| 1 | You | **Fix `.claude/settings.json`.** Remove `Bash(python3 -c:*)` and `Bash(node -e:*)` from `allow`. They let an agent run arbitrary code around the file denies. Add `Bash(git push:*)` and read denies for `~/.ssh`, `~/.aws` and `~/.config/gh` to `deny`. The file denies edits to itself, so make this change by hand, and check the path syntax against the Claude Code settings docs |
| 2 | You | **Apply the ruleset.** Public repos can use rulesets for free |
| 3 | You | **Enable private vulnerability reporting** in Settings, then Code security, so SECURITY.md works as written |
| 4 | You | **Disable the `@claude` workflow** in the Actions tab, and do not add an `ANTHROPIC_API_KEY` secret. Anyone can comment on a public repo, so it should stay off until hardened |
| 5 | You | **Give a conduct contact.** `CODE_OF_CONDUCT.md` still points to your GitHub profile email. Tell me an address or a plan and I will update it |
| 6 | You | **Install a DCO check** (a GitHub App), since contributions are signed off with DCO |
| 7 | You | **Decide the author email.** All commits carry your personal address, and it is public now. Options: accept it, use GitHub's no-reply address from now on, or rewrite history and force push. Rewriting after the repo is public does not remove copies others already hold |
| 8 | You | **Run the trademark and namespace search** for the name Loom, and write down the result |

Apply the ruleset:

```bash
gh api repos/balureddy003/loom/rulesets --method POST --input .github/rulesets/main.json
```

The ruleset requires a pull request, the checks `json-schemas` and `factories-yaml`, linear history, no force pushes and no deletion, with no bypass actors. It requires zero approving reviews, because you cannot approve your own pull requests. Raise that to 1 and turn on code-owner review when a second maintainer joins.

## Before any announcement

These belong to the launch gate in the [roadmap](roadmap.md#public-repo-hardening-and-launch-gate): the hardening list above is complete, the name check is written down, order 001 is accepted through the loop, and the first public message is written. Until then, do not promote the repo.

## After that

Run the GitHub Project setup from [project-management.md](project-management.md), one step at a time. Set a spend limit on the Anthropic workspace before anything uses a key.
