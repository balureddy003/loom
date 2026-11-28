---
description: Package an accepted order (changelog, version proposal, provenance, PR text)
argument-hint: <order id or path>
---
Precondition: an inspector ACCEPT exists for order $ARGUMENTS. If not, stop and say so.
Use the release-packager subagent to produce the changelog entry, version bump proposal, provenance note, and a PR description using .github/pull_request_template.md (acceptance test evidence, cost note, provenance). Do not tag, publish, push or merge; list the human steps.
