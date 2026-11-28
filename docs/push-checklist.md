# Push checklist

Steps to push the repo for the first time, with the repo private. Steps marked **You** need your GitHub account, your approval, or a file the repo's own settings stop agents from editing. Steps marked **Done** are finished.

Order matters: push first, then apply the branch ruleset. A ruleset that requires pull requests would block the very first push to an empty `main`.

## Before the push

| # | Who | Step | Status |
|---|---|---|---|
| 1 | Done | Repo visibility is private (checked 2026-11-28) | Done |
| 2 | Done | No secret patterns in tracked files (scan for common key and token formats) | Done |
| 3 | Done | CODEOWNERS covers `.claude/`, `CLAUDE.md` and the governance files; stale comment removed | Done |
| 4 | Done | Ruleset prepared at `.github/rulesets/main.json`, not applied | Done |
| 5 | You | Fix `.claude/settings.json` (below) | Open |
| 6 | You | Commit the pending changes, including the two files above | Open |

### Step 5: edit `.claude/settings.json`

The file denies edits to itself, so make this change by hand.

Remove these two lines from `allow`. They let an agent run arbitrary code, which sidesteps the denies on files and commands:

```json
"Bash(python3 -c:*)",
"Bash(node -e:*)",
```

Add these to `deny`:

```json
"Bash(git push:*)",
"Read(~/.ssh/**)",
"Read(~/.aws/**)",
"Read(~/.config/gh/**)"
```

Denying `git push` stops agents from pushing. You push by hand from your own terminal. Check the rule syntax against the Claude Code settings documentation, since I did not verify the exact home-directory path form.

## The push

```bash
git push -u origin main
```

Then confirm CI ran and passed. Two required checks are named `json-schemas` and `factories-yaml`. A third, `markdown-links`, is non-blocking. I could not run CI locally, so the first run is the real test.

```bash
gh run list --limit 3
```

## After the push

| # | Who | Step |
|---|---|---|
| 7 | You | Check that your GitHub plan supports branch rules on private repos. Free personal accounts usually cannot, and the CLI did not report your plan, so look in Settings, then Rules. If it is not supported, either upgrade, or treat `main` as protected by convention until the repo is public |
| 8 | You | Apply the ruleset (if the plan allows): see the command below |
| 9 | You | Keep the `@claude` workflow off: do not add an `ANTHROPIC_API_KEY` secret yet, and optionally disable the workflow in the Actions tab |
| 10 | You | Before ever enabling it, set a spend limit on the Anthropic workspace that issues the key, and finish the workflow hardening in the [security review](readiness/security-release-community.md) |
| 11 | You | Run the GitHub Project setup from [project-management.md](project-management.md), one step at a time |

Apply the ruleset after the first push:

```bash
gh api repos/balureddy003/loom/rulesets --method POST --input .github/rulesets/main.json
```

The ruleset requires a pull request, the two checks, linear history, no force pushes and no deletion, with no bypass actors. It requires zero approving reviews, because you cannot approve your own pull requests. Raise that to 1 and turn on code-owner review when a second maintainer joins.

## Not needed yet

These matter at the [public-readiness gate](roadmap.md#public-readiness-gate), not before a private push: SECURITY.md, the conduct contact, a DCO check, Dependabot, the trademark search, and your author email. Your commits carry a personal address, which is fine while the repo stays private.
