# Plan for ord_000031: Gate commands and a security gate (gaps 6, 8, 24)

Planner output. All costs are ESTIMATES; nothing is measured. Order file: `031-security-gate.yaml`. Catalog item: `implement-runtime-feature`. Placeholder budget units; nothing is billed.

## Status checks

- WIP: no order is `in-progress` (limit 3); no PR is open (limit 2). This is the only order in progress.
- Dependencies: ord_000025 (gate hardening) and ord_000030 (context packs) are accepted.
- Ceiling: 10 units. Total loop budget 120 units (maintainer, 2026-12-01); stop and ask at 96.
- Branch: `order/ord_000031-security-gate`, cut from `main` at `13550a3`.

## What the code already does (found while planning; the gap register understated it)

- `runtime/bin/lib/engine/gates.mjs` already runs a gate's `command` argv from `policy/gates.yaml` and returns `manual` when there is none. `gates.yaml` on `main` has no `command` fields, so every engine gate is manual.
- `runtime/bin/lib/gate-hardening.mjs` keeps its own commands in `GATE_CHECKS` for the four automatable gates. `loom gates prove` fails a gate that has no verifier there.
- So the order is: make `gates.yaml` the source of truth and add the security gates. It is not new gate machinery.

## Scanners (checked 2026-12-01 against the GitHub API; not yet run here)

| Gate | Tool | Pinned version | Licence | Released |
|---|---|---|---|---|
| secrets | gitleaks | v8.30.1 | MIT | 2026-03-21 |
| dependency-audit | OSV-Scanner | v2.7.1 | Apache-2.0 | 2026-11-09 |
| static-analysis | Semgrep (engine) | v1.187.0 | LGPL-2.1 | 2026-11-24 |
| sbom | Syft | v1.57.2 | Apache-2.0 | 2026-11-16 |

Semgrep's registry rules carry their own licence and are NOT used: static analysis uses a small rule file we own under `policy/scanners/`. Gitleaks' newest release is about eight months old.
None of the four is installed on the build machine. Flag: these are four new external tools, and CI needs them. The no-dependency alternative is manual gates plus the existing regex in `context lint`; it is much weaker.

## Design

- `loadGateDefinitions` validates optional `command` (argv array, no shell) and `tool` ({ name, version, licence }).
- One missing-or-wrong-version rule, shared by the engine runner and `gates prove`: ENOENT or a version differing from the pin is a FAIL with the tool named, never a pass, never manual.
- Engine gate results gain `tool: { name, pinned, actual }`, so the run record names what ran.
- Scanner configs live under `factories/loom-core/policy/scanners/` (human-approved zone): gitleaks allowlist for the fixture tree, a Semgrep rule file, and the OSV lockfile list. Explicit lockfiles are scanned instead of recursing, so stored defect fixtures are not flagged by the baseline scan.
- Bad fixtures are overlaid on a clean checkout by the existing prover: a generic-API-key file, a lockfile pinning a package with a known advisory, a JS file the Semgrep rule matches, and a `.syft.yaml` that empties the catalog.
- SBOM: Syft produces the SBOM; a small wrapper `runtime/bin/sbom-gate.mjs` runs it and rejects a missing or empty result. The wrapper calls the scanner and checks its output; it does not catalog packages.
- The fake secret is a generic high-entropy key, not a vendor-prefixed token, so push protection is not triggered.

## Acceptance checks

| Id | Check | Evidence |
|---|---|---|
| C1 | gates.yaml commands and tool pins | gate-hardening test, diff |
| C2 | prove covers all gates | `loom gates prove` (needs scanners) |
| C3 | missing/wrong version fails | unit test with a fake binary |
| C4 | no command is manual | engine test |
| C5 | tool recorded in run record | engine test |
| C6 | no scanner code, licences recorded | review, this plan |
| C7 | fixtures not flagged by baseline | `loom gates prove` (needs scanners) |
| C8 | approvals separated | two commits, flagged |
| C9 | full suites | runtime, typecheck, lint, root, schema, links |

## Cost estimate (ESTIMATE) vs ceiling 10

| Stage | Estimate |
|---|---|
| Plan and order | 0.3 |
| Runtime (command source, pin check, tool record, sbom wrapper) | 3.0 |
| Fixtures and tests | 2.7 |
| Policy and CI drafts | 1.5 |
| Docs | 0.5 |
| Contingency | 1.0 |
| Total expected | 9.0 |

Stop rule: at 9.5 stop and report.

## Risks

- Scanner flags and exit codes are written from the tools' documented behaviour and are UNVERIFIED until the tools are installed. A wrong flag will show up as a clean-baseline failure in `gates prove`.
- Scanner install needs download approval; none was given.
- Semgrep and OSV may be noisy on the real repo; allowlists need maintainer review.
- `gate-hardening.mjs` and its test are protected gate files; editing them is flagged by `loom gates lint-diff` by design and needs human review.
