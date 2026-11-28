# Contributing to Loom

Thanks for helping. Loom is built in the open and builds itself: the `loom-core` factory (in `factories/loom-core/`) is the way Loom is developed, so contributing also means helping dogfood it. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) and [GOVERNANCE.md](GOVERNANCE.md) first.

## Ways to contribute

- **Try it and tell us what broke.** Early feedback is the most valuable thing right now.
- **Good first issues.** Filter by `good-first-issue`. Each one names the files, the expected change, and how to verify it.
- **Docs and examples.** Factory Templates, Context Pack examples, Meeting Templates.
- **Adapters.** Connectors to GitHub, Linear, Jira, Claude, Codex, Devin, Cursor, Fireflies, Otter, Notion, CI/CD.
- **Spec.** Through the RFC process below.

## Repository layout

```
spec/              open spec (JSON Schema, prose, conformance tests)
runtime/           local-first TypeScript runtime and CLI
adapters/          tool adapters and plugins
factories/loom-core/   the factory that builds Loom
site/              website and docs site
docs/              vision, architecture, UX, roadmap, backlog
```

## Dev setup

The runtime does not exist yet. These steps are placeholders and will be filled in at milestone M1.

```text
# TODO(M1): prerequisites (Node LTS version, package manager choice)
# TODO(M1): git clone https://github.com/TODO/loom && cd loom
# TODO(M1): install dependencies
# TODO(M1): build
# TODO(M1): run unit tests
# TODO(M1): run spec conformance suite
# TODO(M1): run `loom` against the example factory in a scratch directory
```

Until then, contributions are mostly docs, spec drafts, and RFCs.

## Proposing a spec change (RFC)

Anything that adds, changes, or removes a spec object, field, lifecycle state, or file layout under `.loom/` needs an RFC. Bug fixes and typos in spec prose do not.

1. Open an issue labelled `rfc-idea` to check there is appetite.
2. Copy the template below to `spec/rfcs/NNNN-short-title.md` (next free number) and open a PR.
3. A spec editor assigns a shepherd. Comment periods are 7 days (additive) or 14 days (breaking).
4. On acceptance the RFC is merged with status `accepted`. It becomes `implemented` once a conformance test and a reference implementation exist.

```markdown
# RFC NNNN: Title
- Status: draft | accepted | implemented | rejected | withdrawn
- Author(s):
- Shepherd:
- Spec area: (e.g. Outcome Order, Context Pack, Harness policy)
- Stability impact: experimental | beta | stable | breaking

## Summary
## Motivation (what real use case fails today?)
## Detailed design (schemas, file layout, examples)
## Conformance test (how will an implementation prove it?)
## Alternatives considered
## Migration and compatibility
## Open questions
## Commercial interest disclosure (if any)
```

## Pull request expectations

- One concern per PR. Small PRs get reviewed faster.
- Link the issue or RFC. Describe what changed and how you verified it.
- Tests: new behavior needs tests. Spec changes need a schema change, an example, and a conformance test.
- Docs: user-visible changes update docs in the same PR.
- Sign off commits with `git commit -s` (Developer Certificate of Origin).
- Conventional commit prefixes are preferred (`feat:`, `fix:`, `docs:`, `spec:`, `chore:`).
- CI must pass. TODO(M1): list the required checks.
- Review SLA (goal, not promise): first response within 3 working days.
- Breaking changes to `stable` spec objects are not accepted outside a major spec release.

## Contributing with Claude Code and other agents

Agents are welcome contributors. Loom exists to make agent work accountable, so the rules are strict and visible.

1. **A human is accountable.** Every agent-authored PR has a named human sponsor who has read the diff, signs off the DCO, and answers review comments. PRs from unsupervised agent accounts are closed.
2. **Disclose.** Mark the PR with the label `agent-assisted` and name the tool and model in the description. Add a `Co-Authored-By:` trailer for the agent in commits.
3. **Use the project context.** Agents should read `CLAUDE.md` and `.claude/` before working. Do not edit those files, `GOVERNANCE.md`, `LICENSE`, or CI workflows in an agent-authored PR without an issue that asks for it.
4. **Stay in scope.** Work from an assigned issue, with its acceptance criteria. Agent PRs that expand scope are sent back.
5. **Verification is not optional.** The PR must show the commands run and their results. Where a gate exists in `factories/loom-core/`, the agent's work must pass it.
6. **Review is human, and stricter on volume.** Agent-authored PRs get the same review as any other and are reviewed by a human who is not the sponsor when they touch `spec/` or security-sensitive code. Large generated diffs (over about 400 changed lines excluding fixtures) must be split.
7. **No secrets, no private data** in prompts, transcripts, or fixtures committed to the repo.
8. **Spec changes by agents** still go through the RFC process. An agent can draft an RFC, but a human author owns it.
9. **Cost note.** Where practical, record the approximate token cost of the work in the PR. Loom's economics primitive is built from this data and we want real numbers.

## Reporting bugs and security issues

- Bugs: open an issue with steps to reproduce.
- Security: do not open a public issue. TODO: set up `security@` address and GitHub private vulnerability reporting before public launch. Until then, contact the founder privately.

## Recognition

Contributors are listed in release notes. Sustained contributors are invited to become reviewers, then maintainers (see GOVERNANCE.md).
