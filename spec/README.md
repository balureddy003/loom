# Loom Open Spec

The Loom spec defines the file formats and event shapes that every Loom runtime, adapter, and factory template shares. It is licensed Apache-2.0. Status: **0.x, draft**. Anything not covered by a schema here is a proposal.

## Layout

```
spec/
  README.md
  validate.py                      # validates schemas and their examples
  schemas/
    factory-template.schema.json   # factory blueprint: stations, routing, work centers, catalog
    outcome-order.schema.json      # what is bought: outcome, acceptance test, price, ceiling, SLA, warranty, bill of context
    context-pack.schema.json       # versioned, scored context with write-back rules
    loop-contract.schema.json      # plan-act-critique-improve loop with owner, budget, metrics
    meeting-template.schema.json   # human+agent ritual: context rules, allowed agents, required outputs
    harness-policy.schema.json     # permissions, sandbox, budgets, gates, observability
    cost-event.schema.json         # append-only cost record
    return-order.schema.json       # warranty/return claim and root cause
```

Planned (proposal): `event.schema.json` (envelope for the event log), `verification-gate`, `plan`, `release-package`, `adapter-manifest`, `supplier-scorecard`.

## Conventions

- JSON Schema draft 2020-12. `$id` values live under `https://loom.dev/schemas/v1/` (placeholder host until the domain is confirmed).
- Every document has `kind` (constant per schema) and `specVersion` (semver of the spec it conforms to).
- Files in `.loom/` are authored as YAML or JSON; YAML is parsed to the JSON data model before validation.
- Ids are lowercase kebab-case strings; order ids use prefixes (`ord_`, `ret_`); events use ULIDs.
- Money is `{amount, currency}` with ISO 4217 codes. No floats-as-strings.
- Secrets never appear in documents; only handles.
- `additionalProperties: false` on core objects. Extension data goes under an `x-` prefixed key (proposal: reserved, not yet in schemas).

## Versioning

Semver applies to the spec as a whole.

- **Patch**: clarifications, examples, description text.
- **Minor**: new optional fields, new enum values on fields marked extensible, new schemas.
- **Major**: removed or renamed fields, tightened constraints, removed enum values.
- 0.x: minor versions may break; breaking changes are listed in `CHANGELOG.md` (proposal: to be added) with a codemod via `loom migrate`.
- Deprecation: a field is marked `deprecated: true` for at least one minor release and two months before removal after 1.0.
- Runtimes declare the range they support and refuse documents with a newer major.

## Validate

```sh
# with the Loom CLI (planned)
loom validate .loom/

# standalone: check that every schema is valid and its examples conform
python3 -m venv .venv && .venv/bin/pip install jsonschema
.venv/bin/python spec/validate.py

# any 2020-12 validator works, for example ajv
npx ajv-cli validate --spec=draft2020 -s spec/schemas/outcome-order.schema.json -d my-order.json
```

## Conformance (proposal)

A `conformance/` suite will hold valid and invalid fixtures per schema plus behavioral tests (state transitions, gate semantics, cost attribution). A runtime or adapter may claim "Loom-conformant vX.Y" only by passing it.
