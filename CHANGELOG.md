# Changelog

All notable changes to the Loom spec are listed here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Semver applies to the spec as a whole; before 1.0 a minor release may break.

## [Unreleased]

## [spec-0.1.0] (draft, not yet tagged)

Date set at tagging. Release notes: [docs/releases/spec-v0.1.0.md](docs/releases/spec-v0.1.0.md).

### Added

- Eight JSON Schema (draft 2020-12) files under `spec/schemas/`: factory-template, outcome-order, context-pack, loop-contract, meeting-template, harness-policy, cost-event, return-order. The `$id` host `loom.dev` is a placeholder.
- Valid and invalid examples for every schema under `spec/examples/` (2 valid and 2 invalid each).
- Node validator `spec/validate.mjs` with a default mode, `--examples` and `--instances <path>`.
- Release notes for spec v0.1.0, including known gaps.

### Removed

- The Python validator `spec/validate.py`, replaced by the Node validator.
