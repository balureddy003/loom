# Context Packs: ownership, freshness and checks

Context Packs are Markdown files with YAML frontmatter. They tell an agent what the project already knows: product facts, conventions, the definition of done and decisions. The body stays the source of truth. A short index says which packs exist and when they must be reviewed.

This page is for pack owners and reviewers. It describes the fields added by RFC-7 and the read-only checks that use them. Nothing here rewrites or deletes a pack.

## Layout

```text
factories/<factory>/
  context/
    index.yaml              # ContextIndex: id, path, version, summary, optional dates
    product-context.md      # ContextPack: frontmatter + body
    engineering-conventions.md
```

`index.yaml` is factory-relative. A pack path is always `context/<id>.md`. Entries are sorted by id, and the index summary is a pointer (1–240 characters), not a copy of the body.

## Pack fields

Existing required fields are unchanged: `kind`, `specVersion`, `id`, `version`, `owner` and `sources`. Three optional fields were added in spec 0.1.0.

```yaml
kind: ContextPack
specVersion: 0.1.0
id: product-context
version: 0.1.0
owner: "@balureddy003"
reviewBy: "2027-02-28T00:00:00Z"
expiresAt: "2027-08-31T00:00:00Z"
provenance:
  sourceOrder: ord_000030
  evidence:
    - docs/rfcs/RFC-7-context-pack-hygiene.md
sources:
  - { type: file, ref: docs/vision.md, sensitivity: public }
freshness: { reviewedAt: "2026-11-28T00:00:00Z", maxAgeDays: 30 }
```

- **`reviewBy`** is the date by which the owner must review the pack. It is a deadline, not a claim that every sentence is true.
- **`expiresAt`** is the hard stop. It must not be earlier than `reviewBy`; a pack past either date fails `loom context check`.
- **`provenance`** says why the pack changed. It requires `evidence` (repo paths or `https://` links), plus `sourceOrder` or `runId`.

Dates are UTC `date-time` strings. The schema makes the fields optional for compatibility. The linter requires `reviewBy` and `provenance` on a changed pack, and CI checks the whole index.

## Commands

All three commands are read-only. They never write a pack or the index.

```bash
loom context check --require-index
loom context check --now 2027-03-01T00:00:00Z --json
loom context lint --base origin/main
loom context ablate --pack product-context
```

### `context check`

Checks the index and every referenced pack, then every order `billOfContext` in the factory:

- index entries are sorted and unique, every pack exists, and index/file versions match;
- `kind`, id, owner, sources and dates are valid;
- `expiresAt >= reviewBy`;
- a pack is stale past `reviewBy`, past `expiresAt`, or past the derived `freshness.reviewedAt + maxAgeDays` when `reviewBy` is absent;
- a pack with no `reviewBy` and no usable freshness fails as unknown, rather than passing silently;
- each bill entry names an indexed pack and an indexed version;
- the same source cannot be `public` in one pack and `internal` or `restricted` in another.

A missing index is a warning by default and a failure with `--require-index`. CI uses the flag. The report shows the due date and whether it came from `reviewBy` or the derived fallback. `--json` is a stable object with `ok`, `factory`, `contextRoot`, `checkedAt`, `packs`, `problems` and `warnings`.

This is a structural check only. It cannot tell whether two prose sentences contradict each other. That stays a human review job; `loom context ablate` and the eval cases are the deterministic substitute, not a semantic judge.

### `context lint`

Lints only packs changed between `--base` (default `origin/main`) and the working tree, or a saved patch with `--diff-file`. A changed pack must have `owner`, `reviewBy`, `provenance` and at least one source. The body must have exactly one H1, unique headings and at most 400 non-empty lines; over 250 lines is a warning. Secret-shaped strings fail. The command prints what it checked and exits 1 on a problem.

### `context ablate`

Ablation removes one body line at a time in a temporary copy of the context folder and runs only the `context` eval cases from the item 9 runner. A line is **effect** when removing it makes a case fail, and **inert** when every case still passes. If the case file has no `context` case, the result is `UNMEASURED`; that is not a pass.

Ablation is advisory. It measures a required-line proxy, not whether an agent used the line. It is slow by design, writes only to a temp directory, and never edits the real pack.

## Order preflight

`loom order new` reads `context/index.yaml` before writing. If the index is absent it warns and checks pack files only. If the index is present, every `--context` entry must be indexed and the requested version must match the index; otherwise the order is refused and nothing is written. Preflight does not fail a stale pack; `context check` and CI do.

## Migrating a pack

1. Add `reviewBy`, `expiresAt` and `provenance` to the frontmatter. Use evidence you can point to.
2. Add or update the pack in `context/index.yaml`; bump its `version` when the body changes.
3. Run `loom context check --require-index` and `loom context lint --base origin/main`.
4. Read the diff. A pack change is a reviewable change, not an automatic rewrite.

The five loom-core packs were migrated by `ord_000030`. Their dates are planned review dates, not measured truth.

## Limits

- The schema still allows a pack without dates so existing files keep validating; the linter and CI enforce the migration on changes and the index.
- A date is self-declared. The check catches neglect, not dishonesty.
- Structural checks catch duplicate ids, version drift, missing bills and incompatible source sensitivity. They do not read prose for contradictions.
- Ablation with `UNMEASURED` is reported as unmeasured, never as zero value.
- Writes to `factories/*/context/**` are `ask` in the harness policy, so a human reviews pack changes.

## See also

- [RFC-7](rfcs/RFC-7-context-pack-hygiene.md)
- [ContextPack schema](../spec/schemas/context-pack.schema.json)
- [ContextIndex schema](../spec/schemas/context-index.schema.json)
- [Runtime commands](../runtime/README.md)