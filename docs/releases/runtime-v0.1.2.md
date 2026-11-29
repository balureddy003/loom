# loom-factory 0.1.2 (pre-alpha technical preview)

Status: release candidate. The tarball was installed in a clean folder and exercised on 2026-11-29; not yet published to npm; 0.1.1 is the current registry version.

A small founder-path release on top of [0.1.1](runtime-v0.1.1.md). No file-format change.

## What changed

- **A run after acceptance fails before the `running` banner.** It now says accepted is final and to create a new order, instead of printing a phase banner and then suggesting an impossible state move.
- **The acceptance receipt says what was accepted.** It records the order's `outcome` and `acceptanceGates` alongside the signer, timestamp, estimated cost, ceiling and latest run.
- **The cold-start path is clearer.** `loom init` warns when there is no `package.json` and the default `npm test` check cannot pass; the quickstart creates a stand-in test before the free demo, keeps the stub out of the real order, and uses `git status` for new files.
- **The order view no longer prints the placeholder currency `XXX` as if it were money.** It says "no currency set" when none is set.

## Still true

This is a pre-alpha technical preview, not production software. One local executor (Claude Code), one template (`manual-lite`), no shell in the build phase, no login or multi-user mode, no container sandbox, and a self-declared receipt. The verified real run is one file and one test. Read [the MVP scope](../mvp-v0.1.md) and [the founder-readiness report](../readiness/founder-ready.md).

## Upgrade

Once 0.1.2 is published: `npm i loom-factory@0.1.2`. Existing `.loom/` folders keep working.
