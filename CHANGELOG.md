# Changelog

All notable changes to the Loom spec are listed here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Semver applies to the spec as a whole; before 1.0 a minor release may break.

## [Unreleased]

## [runtime-0.1.2] (release candidate, not yet published)

Founder-path fixes: a run after acceptance now fails with an accurate next step before the banner; the receipt records the outcome and acceptance checks; the cold-start docs and the placeholder-currency line are corrected. See [docs/releases/runtime-v0.1.2.md](docs/releases/runtime-v0.1.2.md).

## [runtime-0.1.1] (published to npm 2026-11-29)

Fixes a loop-order bug found in the first real Claude Code run: the engine now runs the gates right after every act and improve phase, before the critique, so a critic with no shell is no longer asked to verify tests it cannot run. See [docs/releases/runtime-v0.1.1.md](docs/releases/runtime-v0.1.1.md).

## [runtime-0.1.0] (published to npm 2026-11-29, tag pending)

The `loom-factory` package (the `loom` command, engine, Claude Code adapter and harness, local API and factory floor). Pre-alpha technical preview. Release notes, including what is not proven: [docs/releases/runtime-v0.1.0.md](docs/releases/runtime-v0.1.0.md). Quickstart: [docs/quickstart.md](docs/quickstart.md).

## [spec-0.1.0] (draft, not yet tagged)

Date set at tagging. Release notes: [docs/releases/spec-v0.1.0.md](docs/releases/spec-v0.1.0.md).

### Added

- Eight JSON Schema (draft 2020-12) files under `spec/schemas/`: factory-template, outcome-order, context-pack, loop-contract, meeting-template, harness-policy, cost-event, return-order. The `$id` host `loom.dev` is a placeholder.
- Valid and invalid examples for every schema under `spec/examples/` (2 valid and 2 invalid each).
- Node validator `spec/validate.mjs` with a default mode, `--examples` and `--instances <path>`.
- Release notes for spec v0.1.0, including known gaps.

### Removed

- The Python validator `spec/validate.py`, replaced by the Node validator.
