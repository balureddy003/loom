# Loom spec v0.1.0 (draft) release notes

Order: [ord_000001](../../factories/loom-core/orders/001-publish-spec-v0.1.yaml). Status of this document: prepared for the maintainer; the tag `spec-v0.1.0` has NOT been created.

## Status

- This is a **0.x draft**. Semver applies to the spec as a whole. Before 1.0, a minor release may break.
- The `$id` host `loom.dev` is a **placeholder**. The domain is not confirmed, and creating the tag makes these `$id` values public. Decide on the host before tagging.
- Anything not covered by a schema is a proposal.

## The eight schemas

| Schema | What it defines |
|---|---|
| `factory-template` | Factory blueprint: stations, routing, work centers, catalog |
| `outcome-order` | What is bought: outcome, acceptance test, price, ceiling, SLA, warranty, bill of context |
| `context-pack` | Versioned, scored context with write-back rules |
| `loop-contract` | Plan-act-critique-improve loop with owner, budget, metrics |
| `meeting-template` | Human and agent ritual: context rules, allowed agents, required outputs |
| `harness-policy` | Permissions, sandbox, budgets, gates, observability |
| `cost-event` | Append-only cost record |
| `return-order` | Warranty or return claim and root cause |

All live under `spec/schemas/` as `<name>.schema.json`, JSON Schema draft 2020-12.

## What is included

- `spec/examples/<schema>/{valid,invalid}/`: 32 JSON files, 2 valid and 2 invalid per schema. Each invalid file must fail for exactly the one reason in its filename.
- `spec/validate.mjs`, a Node validator (Node 20 or newer; Ajv, ajv-formats, yaml):
  - default: every schema compiles and its embedded examples validate;
  - `--examples`: also checks the example folders and prints counts;
  - `--instances <path>`: validates real documents (YAML, JSON, Markdown frontmatter) by `kind`; `x-` kinds are skipped and listed; unknown non-`x-` kinds fail.
- `docs/releases/ci-spec-examples.diff`: a proposed `spec-examples` CI job (not applied).
- The earlier Python validator `spec/validate.py` is removed.

## How to validate

```sh
npm ci
node spec/validate.mjs
node spec/validate.mjs --examples
node spec/validate.mjs --instances factories/loom-core
```

Verified on the committed state (HEAD) in a clean export:

| Command | Result |
|---|---|
| `node spec/validate.mjs` | exit 0 |
| `--examples` | exit 0; 8 schemas, 16 valid, 16 invalid |
| `--instances factories/loom-core` | exit 0; 21 checked, 4 skipped `x-` files |

## Known gaps

1. **Extensions.** Three competing conventions are unresolved (`x-` keys per `spec/README.md`, a namespaced `extensions` block per the adopt note, and `x-` sidecar kinds in the factory). Every schema sets `additionalProperties: false`, so documents cannot carry extension data. A decision is deferred to an RFC.
2. **Sidecar kinds have no schema.** `FactoryOperations`, `OrderLedger`, `VerificationGates` and `OnboardingGates` (`x-` kinds) are not validated. `--instances` skips and lists them (4 files in loom-core).
3. **No VerificationGate schema.** Order acceptance gates are free text and are not machine-checked.
4. **No event envelope schema.** `CostEvent` lacks `humanMinutes`, `model` and `provider`.
5. **No Client object.**
6. **Loop contracts** lack `autonomyLevel`, a success metric and escalation fields.
7. **Silent skip in `--instances`.** A Markdown file whose frontmatter starts with a byte-order mark, or has no closing `---`, is ignored without a warning, so it passes unchecked.

## Provenance

- Order ord_000001, factory loom-core, loop `spec-change`.
- Agents: planner, spec-author, inspector (PRs A and B); release-packager (PR C). Subagent models were not recorded.
- Context packs (all 0.1.0): product-context, engineering-conventions, definition-of-done, glossary.
- Session model: Claude Sonnet 5.5.
- Cost: **ESTIMATE about 7.5 budget units through PR B, plus about 1 for PR C; none measured.** Ceiling is 10.
- Hand-off notes: [PR A](../../factories/loom-core/orders/001-pr-a-handoff.md), [PR B](../../factories/loom-core/orders/001-pr-b-handoff.md).

## What the maintainer does next

Agents do not tag, publish or release. Remaining steps:

1. Review the PRs (the `human-review-spec` gate) and confirm or change the `loom.dev` placeholder.
2. Apply the CI job: `git apply docs/releases/ci-spec-examples.diff`.
3. After approval, set the `examples` gate `ciJob` to `spec-examples` in `factories/loom-core/policy/gates.yaml`.
4. Merge.
5. Create the tag `spec-v0.1.0` (and any GitHub release) yourself; set the date in `CHANGELOG.md` at that time.
