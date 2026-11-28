# Order ord_000003 (003a) hand-off: reader and local read-only API

Branch `order/ord_000003-api`. Inspector verdict: accept, no blocking findings.

## What it is
`runtime/` workspace: a single reader module over the factory files and a Fastify API bound to 127.0.0.1 (GET only, Host check, no CORS) under `/api/v1`. Every non-file value carries a source label (file, derived, annotation, unknown); unknown is null, never guessed. `npm run tower` serves it; `npm run test:tower` runs generate, typecheck, lint and 32 tests.

## Cost note (estimates)
About 4.5 units spent (builder 4.0, inspection 0.5) against a ceiling of 8, 1 iteration. Estimated, not measured. `actuals` in the ledger updated.

## Needs a human
- Approve new dependencies: fastify, tsx, vitest, eslint, typescript-eslint, json-schema-to-typescript, @types/node (plus ajv, ajv-formats, yaml already present). Direct licences MIT/ISC/Apache-2.0; dev-only transitive MPL-2.0 (lightningcss) and PSF-2.0 (argparse). Typescript held at 6.0 (typescript-eslint does not support 7); runtime needs Node >=22.12 while root engines says >=20.
- Apply `docs/releases/ci-tower-api.diff` (adds job `tower-api`). It appends to ci.yml like `ci-spec-examples.diff`, so apply one, commit, then regenerate the other.
- Root `package.json` also carries another session's test-script lines; decide whether they ship in this PR.

## Not proven
- "No network call leaves localhost" is shown by a lint rule and source scans, not a runtime egress test (that belongs to 003b's browser log).
- A live `npm run tower` run was blocked by the permission system in this session; a vitest test does listen on 127.0.0.1 and gets a real response. Please run `npm run tower` once and open http://127.0.0.1:4173/api/v1/floor.
- OpenAPI is checked structurally, not with a dedicated validator.
