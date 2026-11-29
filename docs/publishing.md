# Publishing loom-factory to npm

The package is `runtime/` published as **loom-factory** (the command it installs is `loom`). Publishing is a human step; nothing here publishes.

## What `npm pack` does
`prepack` (`runtime/scripts/stage-package.mjs`) builds the server (`dist/`) and web UI (`web/dist/`), then copies `spec/`, `factories/templates/` (as `templates/`) and `LICENSE` into `runtime/`. `postpack` removes the copies. `bin/lib/paths.mjs` uses the bundled copies when present and the repo layout otherwise, so a clone and an installed package both work. `loom serve` runs the compiled `dist/` when it exists (no `tsx`, no build).

## Check before publishing
```bash
cd runtime && npm pack --dry-run          # the file list: bin, dist, schemas, spec, templates, web
npm pack                                  # makes loom-factory-0.1.2.tgz
mkdir /tmp/try && cd /tmp/try && npm init -y && npm i /path/to/loom-factory-0.1.2.tgz
npx loom init . --id demo && npx loom order new --title T --outcome O --gate g --ceiling 5 --price 8
```

## Publish
```bash
npm login                                  # an account with 2FA
cd runtime && npm publish --dry-run
npm publish                                # publishConfig.access is public
```
Prefer publishing from GitHub Actions with `npm publish --provenance` and a token you create. Tag and release after: `git tag v0.1.0`.

## Verified
The tarball was unpacked into a folder with no repository above it (dependencies linked from the checkout) and ran `init`, `order new --context`, `validate`, `state`, `run --executor stub`, and `serve` (UI, JS and API all 200). A real registry install of `loom-factory@0.1.1` was also run on 2026-11-29: install, `init`, `order new`, `state`, `run --executor claude-code`, acceptance and `serve` all worked. The 0.1.2 tarball was installed in a clean folder and exercised through init, order, stub run, acceptance (with the new receipt fields) and a refused accepted rerun. Recheck after any further change before publishing.
