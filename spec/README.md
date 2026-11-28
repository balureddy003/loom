# Loom Open Spec

The Loom spec defines the file formats and event shapes that every Loom runtime, adapter, and factory template shares. It is licensed Apache-2.0. Status: **0.x, draft**. Anything not covered by a schema here is a proposal.

## Layout

```
spec/
  README.md
  validate.mjs                     # validates schemas, their embedded examples, and the fixture files
  examples/
    <schema-name>/
      valid/*.json                 # must validate (typical.json, minimal.json, ...)
      invalid/*.json               # must fail, for the reason in the file name
  schemas/
    factory-template.schema.json   # factory blueprint: stations, routing, work centers, catalog
    outcome-order.schema.json      # what is bought: outcome, acceptance test, price, ceiling, SLA, warranty, bill of context
    context-pack.schema.json       # versioned, scored context with write-back rules
    loop-contract.schema.json      # plan-act-critique-improve loop with owner, budget, metrics
    meeting-template.schema.json   # human+agent ritual: context rules, allowed agents, required outputs
    harness-policy.schema.json     # permissions, sandbox, budgets, gates, observability
    cost-event.schema.json         # append-only cost record
    return-order.schema.json       # warranty/return claim and root cause
    template-manifest.schema.json  # manifest of a template: typed parameters, body files, reserved extends (proposal)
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

# any 2020-12 validator works, for example ajv
npx ajv-cli validate --spec=draft2020 -s spec/schemas/outcome-order.schema.json -d my-order.json
```

## Validating

Needs Node 20 or newer. From the repo root:

```sh
npm install
node spec/validate.mjs              # every schema compiles; embedded examples validate
node spec/validate.mjs --examples   # also check spec/examples/<schema>/{valid,invalid}/*.json
node spec/validate.mjs --instances factories/loom-core   # validate real documents
```

All modes exit 0 on success and 1 on any failure. An unknown flag exits 1 with usage text. `--instances` can be combined with `--examples`.

### `--instances <path>`

Walks `<path>` recursively (skipping `.git` and `node_modules`) and checks real documents against the schemas. It reads every `.yaml`, `.yml` and `.json` file, and every `.md` file that starts with YAML frontmatter (only the frontmatter is parsed).

- A document with a top-level `kind` is validated against the schema whose `properties.kind.const` equals that kind. The result is `OK` or the Ajv errors with the file path.
- A kind that starts with `x-` is an extension sidecar with no schema. It is skipped and listed under "skipped x- kinds" at the end.
- Any other kind with no schema is a failure ("unknown kind").
- A document without a top-level `kind` is ignored; the count is printed.
- A file that does not parse is a failure.

The last line is a summary of files checked, skipped and failures. Exit code is 1 on any failure or parse error, else 0. `--instances` without a path, or with a path that does not exist, exits 1 with usage text.

`--examples` prints one line per schema with the valid and invalid file counts. It fails if a schema has fewer than 2 valid or fewer than 2 invalid files, or if a folder under `examples/` does not match a `<name>.schema.json` file.

### Invalid-file naming

Each file in `invalid/` is named `<defect>-<subject>.json`, where `<subject>` is the kebab-case form of a property name (`max-iterations` means `maxIterations`). The validator checks that the file fails for exactly that reason and no other: a file that fails for a different reason, or for more than one reason, is itself a failure. Use one defect per file.

| Defect | Expected Ajv error |
|---|---|
| `missing-<prop>` | `required` with `missingProperty` equal to the property |
| `wrong-type-<prop>` | `type` at a path ending in the property |
| `extra-<prop>` | `additionalProperties` with `additionalProperty` equal to the property |
| `bad-value-<prop>` | one of `enum`, `const`, `pattern`, `minimum`, `exclusiveMinimum`, `maximum`, `minLength`, `minItems`, `format` at a path ending in the property |

Examples use the placeholder currency `XXX` and contain no real data.

## Conformance (proposal)

A `conformance/` suite will hold valid and invalid fixtures per schema plus behavioral tests (state transitions, gate semantics, cost attribution). A runtime or adapter may claim "Loom-conformant vX.Y" only by passing it.
