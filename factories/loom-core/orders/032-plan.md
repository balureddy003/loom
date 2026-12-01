# Plan for ord_000032: Extensions and plugin contract RFC (gaps 16, 20)

Planner output. All costs are ESTIMATES. Order file: `032-extensions-plugin-contract-rfc.yaml`. Catalog item: `write-adr`. Placeholder budget units; nothing is billed.

## Status checks

- WIP: ord_000031 is `in-progress` (its part 2 is waiting for approval); this makes 2 of 3. No PR is open (limit 2).
- Dependencies: ord_000017, ord_000019 and ord_000025 are accepted. ord_000031 part 2 is not needed.
- Ceiling 3, RFC only. Loop budget: about 9 of 120 units used before this order; stop and ask at 96.
- Branch `order/ord_000032-extensions-plugin-rfc` from `main` at `40809dc`.

## Scope

RFC-8 and two draft schemas outside `spec/`. No `spec/`, policy, context, CI or settings edit. No runtime code.

## Findings that shaped it

- The spec has `additionalProperties: false` everywhere and no `extensions`; the `x-` prefix is only a proposal in `spec/README.md`.
- Only `commandExecutor` and the Claude Code adapter exist. Non-Claude agents report their own `actions`; `--sandbox` is refused for them.
- There is no top-level `adapters/` directory; CLAUDE.md's repo map is out of date.
- Ajv test (8.20.0): custom `validate` and `macro` keywords are not counted by `unevaluatedProperties`; unknown keywords throw under `strict:true`.

## Cost estimate (ESTIMATE) vs ceiling 3

| Stage | Estimate |
|---|---|
| Plan and order | 0.3 |
| Ajv probe and report | 0.5 |
| Draft schemas and check | 0.5 |
| RFC | 1.0 |
| Inspection and PR | 0.4 |
| Total | 2.7 |

## Risks

- The Ajv result covers one validator and version.
- The RFC can overstate enforcement; section 5.3 and 10 say what it does not claim.
