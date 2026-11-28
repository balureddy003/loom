# ord_000009 (009a) PR hand-off

Branch `order/ord_000009-templates`, uncommitted when written. Order: [009-template-framework-v0.yaml](009-template-framework-v0.yaml). Plan: [009-plan.md](009-plan.md).

## What it is

A template manifest schema, `loom template validate`, `loom template instantiate` (and the function `instantiate({ templateDir, target, params, allowNonEmpty })` in `runtime/bin/lib/template.mjs`, outside `runtime/src`), and one template, `factories/templates/manual-lite/`, written from the manual procedure in `factories/README.md`. Plain `{{ name }}` substitution of declared parameters, no new dependency. `extends` is in the schema but reserved: instantiate refuses it until ord_000013.

Gate map: G1 `spec/examples/template-manifest/` (3 valid, 4 invalid) checked by `node spec/validate.mjs --examples`; G2 and G3 and conformance in `runtime/test/template.test.ts`; README in `runtime/README.md` ("Templates").

## Cost note (ESTIMATE, from token use, not measured)

About 5.5 units spent (4.5 for the first build, 1.0 for the inspector fix) against ceiling 9 (order estimate 9, range 7 to 12). One inspector rejection (narrow), fixed. `actuals` in the ledger carry `estimated: true`.

## Needs a human

- **spec/ change (human approval required):** new `spec/schemas/template-manifest.schema.json`, new `spec/examples/template-manifest/`, one line in `spec/README.md`. The five defaults were approved in 009-plan.md; the diff still needs review. Choices inside the schema worth a look: `files` are paths under the template's `files/` folder; `tests` is a list of plain statements; `specVersion` is the spec version the output conforms to; string defaults and values are limited by code, not schema.
- Not touched: `.github/`, `policy/`, `.claude/settings.json`, `runtime/src/`, `factory-template.schema.json`.
- `manual-lite` content (stations, gates, default parameters) is a derivation, not an existing script (none exists in the repo); the maintainer should read it.

## Inspector fix (reject, narrow)

`manual-lite` operations.yaml now uses the loom-core convention `wipLimits.totalInProgressOrders` (plus `perStation`, `economics.unit`), checked against `factories/loom-core/operations.yaml` and `runtime/src/reader/load-factory.ts`. A test instantiates it into `<root>/factories/<id>` and reads it with `readSnapshot`, so the `wipLimit` parameter provably takes effect. Other keys (factory.yaml, ledger, context pack) already follow loom-core.

## For the maintainer to confirm or drop

`--allow-non-empty` (and `allowNonEmpty`) is a flag beyond the order text. It is safe because a colliding file is still refused and nothing is overwritten; confirm it or drop it.

## Not proven

- CI does not run the template code: `ci.yml` validates only `factories/loom-core`; wiring it in is a `.github/` change not made here.
- `loom validate factories/` (the parent folder) fails on the template bodies by design (unfilled placeholders, manifest `kind: factory` has no instance schema); only `loom template validate` checks them.
- Hostile-value defence is a deny list for string values (quote, backslash, braces, control characters, 200 characters). Not proven against every YAML or markdown context; integers and booleans are parsed strictly, enums are allowlisted.
- Symlink checks are made before writing; a race between check and write (another process swapping a path) is not defended beyond exclusive-create of the final file.
- A failure part way through writing (for example disk full) can leave a partial target; there is no rollback.
- Windows paths are not tested.
- The parameter `id` is a free string today: instantiate does not enforce the factory id pattern and the approved schema is unchanged. `loom validate` on the output catches a bad id. Follow-up for ord_000013 (not a 009a change).
## Review decisions (2026-11-28, before PR merge)

- **Placeholders in YAML must be quoted.** An unquoted `{{ ... }}` is not valid YAML, and the `factories-yaml` CI job parses every YAML file under `factories/`, so the template's own body failed that gate. `operations.yaml` now quotes both placeholders and a test parses every YAML file under `factories/templates/` and every instantiated file locally.
- **A quoted integer or boolean placeholder loses its quotes on substitution**, so the instantiated YAML keeps its type (`paidOrdersAllowed: "{{ paidOrders }}"` becomes `paidOrdersAllowed: true`). A string parameter keeps its quotes. Without this, the reader saw `totalInProgressOrders` as the string `"7"`. This is a small extension of "plain replacement" and was made during review of this PR, after the build.
- **`loom validate` on a folder that holds a template still fails** (the manifest's `kind: factory` is not an instance kind, and the body still has placeholders). The README says to use `loom template validate`; the instantiated factory does pass `loom validate`. Whether to rename the manifest kind to `TemplateManifest` with a `creates: factory` field, or to skip template folders in the instance walk, is left for `ord_000013`.