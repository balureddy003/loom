# Plan for ord_000009: template framework v0

Order: [009-template-framework-v0.yaml](009-template-framework-v0.yaml). Status: **plan for approval, not ready**. Design source: [templates-framework.md](../../../docs/templates-framework.md). This file is the `/plan-order` output; no code or spec is written. Verdict up front: the estimate is above the ceiling and a spec change needs a human, so the ledger stays `draft` and the plan recommends a split.

## Status checks (what exists today)

| Item | State |
|---|---|
| Dependency ord_000001 | Accepted (spec v0.1 examples and `spec/validate.mjs`). Order 006 depends on this order and consumes `instantiate` |
| Manifest schema | **None.** `spec/schemas/` has 8 schemas (context-pack, cost-event, factory-template, harness-policy, loop-contract, meeting-template, outcome-order, return-order). `factory-template.schema.json` is a Factory itself (`additionalProperties: false`), not a template manifest: no parameters, no extends |
| Extension convention | Unresolved. `spec/README.md` says `x-` keys are "proposal: reserved, not yet in schemas". templates-framework.md names this RFC as a prerequisite |
| `loom` command | `runtime/bin/loom.mjs` (ord_000002) has one command, `validate`, which shells out to `spec/validate.mjs --instances`. Unknown commands exit 2. `loom-cli.test.ts` asserts the help text starts with `Usage: loom validate <path>` |
| Validator behaviour | `spec/validate.mjs --instances` fails any top-level `kind` without a schema, so a manifest kind needs a schema before any template folder under a validated path passes |
| Writes | `runtime/src/` forbids fs writes, network and process APIs (`eslint.config.js` `srcRestrictions`, enforced by `safety.test.ts`). `instantiate` must write files, so it cannot live in `src/` |
| Reader and API | `buildServer({ root, factory })` reads `<root>/factories/<id>/`. Stations, catalog and floor come from the files, so a swap test needs no new reader code (to confirm in S5) |
| Templates | None. `factories/` holds only `loom-core`. The manual procedure is in `factories/README.md`. templates-framework.md says the starter-kit script becomes `manual-lite`; I found no script in the repo by that name, so `manual-lite` is derived from `factories/README.md` and `loom-core`, not copied |
| Templating engine, registry | Open decisions 1 and 2 in templates-framework.md, not decided |
| WIP | No order is `in-progress`; ord_000012 is `ready`. Limit 3 total, plan station 2: fine |

## Acceptance checks as runnable commands

`T` below is a fresh temporary folder. Paths assume the layout proposed in question 3.

| # | Gate | Command / evidence |
|---|---|---|
| G1 | Manifest schema, 2+ valid and 2+ invalid examples | `node spec/validate.mjs --examples` exits 0 with `spec/examples/template-manifest/{valid,invalid}/` present (4 or more files); a test deletes nothing and counts them |
| G2 | Unused, undeclared parameter and missing file each fail with a named message | `loom template validate <dir>` on three fixtures exits 1; stdout contains `parameter "x" is declared but never used`, `parameter "x" is used but not declared`, `referenced file "f" is missing`; a clean fixture exits 0 |
| G3 | Instantiate makes a valid factory and refuses to overwrite | `loom template instantiate manual-lite T/out --param id=demo` exits 0, then `loom validate T/out` exits 0; running it again exits 1 and every file's bytes are unchanged (hash before and after); a pre-existing file in the target also refuses |
| G4 | Extends and override, base unchanged | Test: extend `manual-lite`, override one parameter, one station and one catalog item; result passes `loom validate`; hash of the base template tree equal before and after |
| G5 | Three first-party templates, conformance test | `template.conformance.test.ts` loops over `manual-lite`, `web-product-studio`, `saas-product-line`: validate template, instantiate with defaults, `loom validate` the result |
| G6 | Swap the template, the interface changes | Test instantiates two templates into two roots, calls `buildServer` on each and asserts `/api/v1/floor` stations and `/api/v1/factory` catalog differ and equal each template's own files; a source scan asserts no template id appears in `runtime/src` or `runtime/web/src` |
| G7 | No network, tests pass, README documents authoring and instantiating | `npm run test:tower` (typecheck, lint, tests) from `runtime/`; `safety.test.ts` stays green unchanged; README section with an authoring example and an instantiate example |

## Route

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| design | spec-author | spec-change | S1: the manifest schema and examples. **Human review required** (`human-review-spec`) |
| build | builder | build-feature, up to 3 runs | S2 to S6; failing check first |
| inspect | inspector (read-only) | build-feature critique | Runs G1 to G7 and gives a verdict |
| package | release-packager | none | Changelog, cost note |
| release | maintainer | none | Approves spec and merges |

Routing: plan, design, build, inspect, package, release, as for `implement-spec-schema` plus a runtime build. The catalog item `implement-runtime-feature` has ceiling 10 and no design station; this order needs both, which is part of why it does not fit (risk 1).

## Slices

**S1, manifest schema (about 1.5 units).** `spec/schemas/template-manifest.schema.json`: `name`, `kind` (the template kind: factory first), `version` (semver), `summary`, `specVersion` compatibility, `parameters` (typed `string | integer | boolean | enum`, default, description, capped count), `extends` (template ref plus overrides), `files` (the list of body files), `tests`. Four examples. **Needs human approval** (spec change, design-review meeting).

**S2, validation rules (about 1.5).** `loom template validate`: schema check, then parameter-vs-placeholder cross-check and file-reference check. Logic in new code outside `src/`, not in `spec/validate.mjs` (that file is under `spec/`, so editing it also needs approval). Messages name the parameter or file.

**S3, instantiate (about 2.0).** Substitute parameters into the body files with a small purpose-built `{{ name }}` replacement (no new dependency; question 2), write into an empty or absent target, refuse before writing anything if any target file exists, exit 1 with a list. Exposes a function `instantiate({ templateDir, target, params })` returning the list of files written, so order 006 imports it instead of shelling out.

**S4, extends (about 2.0).** Resolve `extends`, deep-merge parameters, replace stations and catalog items by `id`, never mutate the base. Cycle and missing-base errors. Parameters in the child can override the base's defaults.

**S5, three templates and conformance (about 2.0).** `manual-lite` (from the manual procedure and `loom-core`), `web-product-studio`, `saas-product-line`. The last two are my sketches from templates-framework.md and the company notes; content needs a maintainer read, since the framework doc gives names and purposes only. Conformance test plus the swap test (G6).

**S6, command wiring and README (about 1.0).** `loom template validate|instantiate` in `bin/loom.mjs`, usage text and the existing help test updated together, README sections.

## Files touched

- Spec (human approval): `spec/schemas/template-manifest.schema.json`, `spec/examples/template-manifest/{valid,invalid}/*.json`, `spec/README.md` (schema list line)
- Runtime outside `src/` (location is question 3): `runtime/bin/loom.mjs`, `runtime/bin/lib/template.mjs` (validate, instantiate, extends)
- Templates: `factories/templates/{manual-lite,web-product-studio,saas-product-line}/` (path is question 3)
- Tests: `runtime/test/template.test.ts`, `template.conformance.test.ts`, `template.swap.test.ts`, `loom-cli.test.ts` (help text change), fixtures under `runtime/test/fixtures/templates/`
- `runtime/README.md`, `docs/build-path.md` ledger sentence only if the order splits

No change to `policy/`, `.github/` or `runtime/src/`. The `x-` sidecars stay as they are (the RFC that makes them real is out of scope). If `runtime/test/safety.test.ts` has to widen to cover the new folder, that is a flag, not a quiet edit.

## Cost estimate (ESTIMATE, not measured) vs ceiling 12

| Stage | Estimate (units) | Basis |
|---|---|---|
| plan | 0.5 | This plan |
| S1 schema and examples | 1.5 | Design loop, review round |
| S2 validation rules | 1.5 | Three checks, fixtures |
| S3 instantiate | 2.0 | Refusal semantics and the function API |
| S4 extends | 2.0 | Merge rules and base-unchanged test |
| S5 three templates, conformance | 2.0 | Mostly authored content |
| S6 wiring and README | 1.0 | |
| inspect | 1.5 | Seven gates |
| package, cost note, PR | 0.5 | |
| Subtotal | 12.5 | **above the 12 ceiling** before any rework |
| Rework contingency (one rejected inspection) | 1.5 | |
| Total expected | 14.0 | 2.0 over ceiling |

Calibration: ord_000002 (about 1.2) and ord_000003 (4.5) came in under their estimates, so this may be pessimistic, but both were narrower and had no spec slice. The order's own price of 15 leaves a 3 unit margin the ceiling does not. The stop-the-line rule fires at 1.0x ceiling, so I do not recommend starting as one order. Not ready.

## Re-scope options

**A (recommended): split into two orders.**
- **ord_000009a, foundation (instantiate path).** G1, G2, G3, plus `manual-lite` only and its conformance check, plus the README for authoring and instantiating. Estimate: plan 0.3, S1 1.5, S2 1.5, S3 2.0, `manual-lite` 1.0, README 0.3, inspect 1.0, PR 0.4 = 8.0, contingency 1.0, expected 9.0, ceiling 9. This is all order 006 needs (`instantiate` and a template to instantiate), so 006 can depend on 009a and start sooner.
- **ord_000009b, composition and catalog.** G4, G5 (the other two templates), G6. Estimate about 7.5 expected, ceiling 9. Depends on 009a.
- Cost: the two total about 16.5 against 14.0 for one order, because inspect, package and plan repeat. The gain is that no single order breaches its ceiling and the spec change is reviewed once, up front.

**B: keep one order and raise the ceiling to 15.** Expected 14.0 leaves 1.0 of margin, equal to the order price. A pessimistic run stops the line. Not recommended, and the ceiling is the maintainer's call.

**C: one order, drop G6 (swap test) and the third template.** About 9.5 expected. Weakens the order's headline outcome (no hard-coded factory in the interface), so it needs a follow-up order and the maintainer's agreement.

## Risks

1. **Estimate over ceiling** (above). Catalog fit is also off: `implement-runtime-feature` has no design station and a ceiling of 10.
2. **Spec change blocks the start.** S1 cannot merge without human approval, and the extension convention RFC (open per templates-framework.md) may change how `extends` and namespaced fields are expressed. Building S2 to S4 on an unapproved shape risks rework.
3. **Where write code lives.** `src/` forbids writes and process APIs, so the template code sits in `bin/` or a new folder. A new folder is not covered by `srcRestrictions`, so no lint rule would stop it growing a network call. I would add a test asserting that no network module is imported there; that is new gate surface, so flag it.
4. **Template placeholders versus the validator.** `{{ x }}` unquoted is invalid YAML, and a template body with a `kind:` is validated as a real file by `loom validate <path>` if someone points it at `factories/`. Body files must be quoted or stored so `loom validate factories/` stays green; the plan's choice is to validate templates only through `loom template validate` and keep bodies quoted, to confirm in S2.
5. **Two of three templates are invented content.** Names and one-line purposes exist; stations, catalog and gates do not. Without a maintainer read they can pass the conformance test and still be wrong.
6. **Changing the help text** breaks `loom-cli.test.ts` by design; update test and usage together.
7. **Parameter sprawl and over-engineering.** Cap parameters (proposed 12) in the schema; keep the substitution to plain replacement, no conditionals or loops.

## Questions for the maintainer

1. **Split?** Option A, B or C. Plan assumes A.
2. **Templating engine (spec decision and dependency).** Purpose-built `{{ name }}` replacement, no new dependency (my choice), or a library such as Handlebars or Nunjucks (new dependency, flag per CLAUDE.md). Backstage-style workflows are out of scope for v0.
3. **Layout.** Where templates live (`factories/templates/<name>/` or a top-level `templates/`; roadmap mentions a future `loom-templates` repo) and where the template code lives (`runtime/bin/lib/*.mjs`, no build, importable by 006; or TypeScript in a new `runtime/cli/` run through `tsx`, a dev dependency).
4. **Spec decisions that need human approval.**
   - The manifest schema itself (new file in `spec/schemas/`) and its `kind` value.
   - How extension data is namespaced (`x-` reserved or not); the manifest should not outrun that RFC.
   - Whether the manifest is a separate schema or a wrapper (`template` block around a FactoryTemplate). I propose separate, so `factory-template.schema.json` is untouched.
   - Parameter types (string, integer, boolean, enum) and the cap.
   - Whether `extends` may point to a path, a name, or both.
5. **Dependency flags.** Ledger says 009 depends on 001 only, which is accepted. Order 006 depends on `instantiate`'s function signature; confirm `instantiate({ templateDir, target, params })` returning written paths. If 009 splits, 006's `dependsOn` should become ord_000009a, which I do not edit here.
6. **Content of `web-product-studio` and `saas-product-line`.** Who writes or reviews the stations, catalog and gates? Defaults may not mention any real customer.
7. **Starter-kit script.** The framework doc says it becomes `manual-lite` and retires. I found none in this repo; is it elsewhere, or is `manual-lite` to be written from the manual procedure?

## Ledger

`ord_000009` stays `draft`: estimate 14.0 is above the ceiling 12 and S1 needs a spec change approved by a human. After the maintainer picks a re-scope option, re-quote and move to `ready` in the same PR as the order edit. `actuals` stay `null` and `estimated: true`. `status` in the order file stays `quoted`.

## SPLIT DECISION (maintainer chose option A, 2026-11-28)

The maintainer chose option A and plain `{{ name }}` substitution with no new dependency (question 2 is closed). The plan above is the original combined plan; read it with this split.

- **ord_000009 (009a)** keeps G1, G2, G3, the `manual-lite` template with its conformance check, the CLI wiring and the README for authoring and instantiating. It keeps slices S1, S2, S3, S6 and `manual-lite` from S5. The `extends` field is in the manifest schema (the schema lands once) but is reserved: 009a does not resolve it, and instantiate refuses a template that sets it until ord_000013. Estimate about 9 units (range 7 to 12), ceiling 9, price 12, SLA 120 hours. All are estimates.
- **ord_000013 (009b)** takes G4 (extends and overrides), G5 for the two other templates, and G6 (swap test). Slices S4 and the rest of S5. Estimate about 7.5 (range 5.5 to 10), ceiling 9, price 10, SLA 96 hours, depends on ord_000009. Order file: [013-template-extends-and-first-templates.yaml](013-template-extends-and-first-templates.yaml).
- **ord_000006** keeps `dependsOn: [ord_000002, ord_000009]`: it needs only `instantiate` and `manual-lite`, which 009a delivers.
- **Ledger state:** ord_000009 stays `draft`, not `ready`, because the manifest schema is a spec/ change that needs human approval. The schema file lands in this order's PR, where a human approves it; the builder may start S2 onwards against the approved defaults below only if the maintainer accepts them first. Flip to `ready` once the five decisions below are approved.
- `instantiate({ templateDir, target, params })` returning the written paths is as proposed in question 5 and lives in `runtime/bin/lib/` (outside `runtime/src`, per question 3 default).

### Spec decisions the maintainer must approve (recommended default for each)

1. **Manifest schema and `kind` value.** New `spec/schemas/template-manifest.schema.json`. Default: approve; `kind` is the template kind, `factory` first, an enum so other kinds need a schema change.
2. **Extension namespacing.** Default: no `x-` keys in the manifest in v0 (`additionalProperties: false`); the `x-` RFC stays open and the manifest does not outrun it.
3. **Separate schema or wrapper.** Default: separate schema; `factory-template.schema.json` is untouched.
4. **Parameter types and cap.** Default: `string`, `integer`, `boolean`, `enum`, each with a default; at most 12 parameters; names match `^[a-z][a-zA-Z0-9]*$`.
5. **`extends` reference form.** Default: a template name (resolved in the templates folder), not a path, so a template cannot point outside it; paths can be added later without breaking names. Reserved in 009a, resolved in ord_000013.

Not a spec decision but still the maintainer's: template folder layout (default `factories/templates/<name>/`) and who reviews the two invented templates in ord_000013.

## Maintainer approval (2026-11-28)

The maintainer approved the five spec defaults above as recommended: (1) new template-manifest.schema.json with kind an enum starting with factory; (2) no x- keys in the manifest for v0; (3) separate schema, factory-template.schema.json untouched; (4) parameter types string, integer, boolean, enum with a cap of 12; (5) extends takes a template name, not a path. Plain {{ name }} templating, no new dependency. The schema file itself still lands in the order PR, where a human reviews it before merge. ord_000009 (009a) is set to ready.
