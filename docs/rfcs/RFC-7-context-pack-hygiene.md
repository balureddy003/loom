# RFC-7: Context Pack hygiene, ownership and freshness

- **Status:** Accepted and implemented by ord_000030 on 2026-11-30. Sections 2 and 5 describe the state before implementation; §11 records what shipped.
- **Date:** 2026-11-30
- **Order:** ord_000029 (RFC, item 11 step 1); ord_000030 (implementation, item 11 step 2).
- **Depends on:** item 9 (ord_000026, deterministic golden-set eval runner); item 8 (ord_000025, gate hardening); the existing ContextPack schema.
- **Spec edit:** proposed optional `reviewBy`, `expiresAt` and `provenance` fields on ContextPack, plus a new ContextIndex schema. **No `spec/` edit has been made.**

## 1. Problem

Context Packs are the part of Loom that tells an agent what the project already knows. Today a pack is a Markdown file with YAML frontmatter under `factories/<factory>/context/`. `order new` checks that each pack named in `billOfContext` exists; the runtime does not inject the body, score it, or record which lines an agent actually used. `/context-score` is a manual checklist.

That is enough for five hand-written packs. It is not enough to keep packs short, owned and fresh as the factory grows:

- **No review deadline.** `freshness.maxAgeDays` exists, but nothing fails when it passes. A stale pack is detected only if someone runs the manual score.
- **No hard expiry.** A pack can remain in a bill of context forever, even after its sources changed or its owner left.
- **No provenance.** A pack cannot say which accepted order, run or evidence produced a change. A lesson from a run has no route back into the pack that should have prevented it.
- **No short index.** Loading a pack means opening a full Markdown file. There is no small, deterministic map of what exists and when it was last reviewed.
- **No diff discipline.** An agent can edit any context file (the harness policy allows it) and there is no pack-specific lint.
- **No measured value.** No one knows which pack lines affect a decision. The item 9 golden set tests harness decisions, not pack content.

The evidence does not support “add more context”. LLM-generated context files did not help and raised cost in the study cited by the roadmap. The aim is fewer, human-written, non-discoverable lines, with a visible owner and a date.

## 2. What exists, and what does not

### Exists

- `spec/schemas/context-pack.schema.json` (`ContextPack`): required `kind`, `specVersion`, `id`, `version`, `owner`, `sources`; optional `title`, `quality`, `freshness` (`reviewedAt`, `maxAgeDays`), `writeBack`, `tokenBudget`.
- Five loom-core packs with frontmatter and a Markdown body under `factories/loom-core/context/`.
- `order new` resolves each `billOfContext` entry to `context/<pack>.md` and fails if the file is missing. It does not compare the requested version with the pack’s `version`.
- Manual `/context-score` and a read-only `context_scores` API/MCP surface.
- Item 9’s deterministic eval runner: `loom eval run`, YAML cases, NDJSON baseline, two repeats, no LLM judge.

### Does not exist

- `reviewBy`, `expiresAt` or a `provenance` object on ContextPack.
- A ContextIndex schema or file.
- A stale-pack check in `loom validate`, CI or the runtime.
- A pack diff lint, a contradiction check or a line-ablation report.
- A policy that makes context writes ask-for-approval.
- Runtime injection of pack bodies. The agent still opens the files its tools allow.

## 3. Goals and non-goals

### Goals

1. Every changed pack has an accountable owner, a review deadline and provenance.
2. An expired pack fails a deterministic check; nothing is deleted automatically.
3. A short index lists what exists and where the body lives, in deterministic order.
4. Pack changes are reviewed as a diff in a PR, never written by the runtime.
5. A deterministic report names lines whose removal changes no golden-set result.
6. Existing packs keep validating during migration.

### Non-goals

- A semantic contradiction detector, an LLM judge or an embedding store. Those need a model, a key and a calibration campaign; they are not in this order.
- Automatic pack rewriting, compression, deletion or “self-healing” context.
- Injecting pack bodies into a prompt. The index is metadata; the executor still reads a body by path.
- Scoring prose quality. A date and an owner are not a quality score.
- A hosted context service, vector search or retrieval index (E4).
- Identity proof. An owner string is self-declared.

## 4. Options

### Option A — status quo plus a manual checklist

Add a checklist item to `/context-score` and rely on the reviewer.

**Pros:** no spec change, no code. **Cons:** the failure mode is already known: stale packs survive because no command fails. Rejected.

### Option B — required fields and a hard CI gate immediately

Make `reviewBy`, `expiresAt` and `provenance` required in the existing schema version, then fail CI on every pack that lacks them.

**Pros:** strongest signal. **Cons:** breaks every existing pack and every external template in one commit; no migration; a date that passes tomorrow stops unrelated work. Rejected as a first step.

### Option C — optional fields, an index and deterministic checks (recommended)

Add optional fields, a ContextIndex schema and read-only commands. The schema stays backward compatible. A pack **changed in a PR** must add `reviewBy` and provenance; old packs use a labelled fallback from `freshness.reviewedAt + maxAgeDays`. The stale check fails, but no file is rewritten. The index is authored and checked against files and order bills of context. A structural contradiction check and an advisory ablation report cover the parts that can be deterministic.

**Pros:** additive, testable, no dependency, keeps the files as truth. **Cons:** optional fields allow an untouched pack to stay unowned-in-practice; the fallback is a policy, not a fact. The linter and CI job make the migration visible.

### Option D — external context database and automatic pruning

Move pack metadata to a service and delete or rewrite stale packs automatically.

**Pros:** central control. **Cons:** violates local-first and files-as-truth, adds a service and a new failure mode, and automatic deletion is the opposite of a reviewed supply chain. Rejected.

### Option E — LLM contradiction and value scoring

Ask a model to compare packs and score each line.

**Pros:** catches semantic conflicts. **Cons:** non-deterministic, needs a key and a model call per change, and cannot be a blocking gate without calibration. It can be an advisory command later, after the deterministic layer exists. Not in this order.

## 5. Recommended design

### 5.1 ContextPack fields

All new fields are optional in `specVersion: 0.1.0`. A later `0.2.0` may make them required after every first-party pack has migrated.

```yaml
kind: ContextPack
specVersion: 0.1.0
id: product-context
version: 0.1.0
owner: "@balureddy003"
reviewBy: "2026-12-31T00:00:00Z"     # review deadline (UTC)
expiresAt: "2027-01-31T00:00:00Z"     # hard stop; must be >= reviewBy
provenance:
  sourceOrder: ord_000028
  runId: ord_000028-2026-11-30T22-07-23-092Z
  evidence:
    - docs/receipts.md
    - https://github.com/balureddy003/loom/pull/59
sources:
  - { type: file, ref: docs/vision.md, sensitivity: public }
freshness: { reviewedAt: "2026-11-30T00:00:00Z", maxAgeDays: 30 }
```

- **`reviewBy`** is the date by which the owner must review the pack. It is not a claim that the content is true.
- **`expiresAt`** is the hard stop. If both are present, `expiresAt` must be on or after `reviewBy`.
- **`provenance.sourceOrder`** is the accepted order that motivated the change; **`provenance.runId`** is the run that produced the evidence. At least one of the two is required when provenance is present.
- **`provenance.evidence`** is a non-empty list of repository-relative paths or `https://` links. No secrets, no `javascript:` or `data:` URLs.
- `owner` already exists and stays required. It is a role or a handle, not proof of identity.

**Migration rule (not a schema rule):**

1. An unchanged pack keeps validating without new fields.
2. A pack changed in a PR must add `reviewBy` and `provenance`; `expiresAt` is optional but recommended.
3. If `reviewBy` is absent, the checker derives a deadline from `freshness.reviewedAt + freshness.maxAgeDays` and labels it `derived`.
4. If neither a date nor a usable fallback exists, the checker fails the pack as `unknown-freshness`.
5. No order rewrites existing pack bodies or frontmatter as part of this RFC.

### 5.2 ContextIndex

Add `factories/<factory>/context/index.yaml`:

```yaml
kind: ContextIndex
specVersion: 0.1.0
factory: loom-core
packs:
  - { id: product-context, path: context/product-context.md, version: 0.1.0, summary: "What Loom is, who it serves and which docs are canonical." }
  - { id: engineering-conventions, path: context/engineering-conventions.md, version: 0.1.0, summary: "Coding, schema and review rules." }
```

- `packs` is sorted by `id`; duplicate ids are an error.
- `summary` is at most 240 characters, one sentence, no newline. It is a pointer, not a copy of the body.
- `path` is relative to the factory directory and must resolve inside it. The body stays in the Markdown file.
- A `reviewBy` on an index entry, if present, must equal the pack value; the index does not create a second truth.
- The runtime reads the index metadata at preflight, checks that every `billOfContext` pack has an entry, and records the index digest. It does **not** inject the body. The executor still reads a body by path, in the order the order lists.

This is deliberately smaller than a retrieval index. It makes the set of packs visible and deterministic without pretending the runtime has become a context server.

### 5.3 Commands and checks

All three commands are read-only except for writing a report to stdout. None edits a pack.

**`loom context check [--now <date-time>] [--json]`**

- Parses every pack in the index and every pack in a `billOfContext` in `orders/*.yaml`.
- Fails (`exit 1`) when a pack is past `expiresAt`, past `reviewBy`, past the derived fallback deadline, has no usable freshness, has an id/version mismatch with the index, has a duplicate index id, or has a missing/unreadable body.
- Fails on structural contradictions: the same `source.ref` with incompatible `sensitivity` across packs (`public` vs `restricted`), or two different bodies claiming the same `id` and `version`.
- Reports semantic contradictions as `not-checked`; it does not guess.
- In `--json`, emits stable fields (`pack`, `status`, `due`, `source`, `problems`) so CI and the API can share it.

**`loom context lint --base <ref> [--json]`**

- Runs only on pack files changed between `--base` and the working tree.
- Requires owner, `reviewBy`, provenance, at least one source, one H1, unique headings, at most 400 body lines and no private-key/token patterns.
- Warns, not fails, on a pack over 250 body lines; fails over 400.
- It does not judge prose. A human reviewer still reads the diff.

**`loom context ablate --cases <file> [--pack-root <dir>] [--json]`**

- Reads the item 9 cases and baseline. For each non-empty Markdown body line in each selected pack, creates a temporary pack copy with that line removed and runs the cases with a `--pack-root` override.
- Reports `effect` when at least one case result changes, `inert` when no case changes, and `UNMEASURED` when no case reads that pack (the current state).
- Advisory: exits 0 even when inert lines exist. A future policy may make a regression on a **required** line blocking.
- Never writes to the real pack. The temporary copies live under the system temp directory and are removed in a `finally`.

**Context case kind (implementation, after approval).** Item 9 gains a deterministic `context` case: it declares one or more pack ids and an expected ordered list of selected section ids. The selector reads only the indexed pack bodies and headings; no model call. Removing a required line changes the selection and is reported as `effect`. This is a deterministic proxy for “the line mattered to a documented check”, not proof that it improved a real agent run.

### 5.4 PR-only writes

The prompt is explicit: agents may propose pack changes only as PRs; nothing writes a pack autonomously.

- No runtime command creates, edits or deletes a pack. `loom context check`, `lint` and `ablate` are read-only.
- A proposed policy change makes `factories/*/context/**` an `ask` in `harness.yaml`, and adds the context path to the protected set or to the human-review gate. This is a **separate policy approval**, not part of the RFC merge.
- A CI job runs `loom context check` and `loom context lint --base origin/main` on a PR. It is a check, not a writer. Adding the job touches `.github/` and needs approval.
- The human merge is the approval. A green check does not replace it.

### 5.5 CI

Proposed (not applied):

```yaml
# .github/workflows/context-packs.yml
- run: node runtime/bin/loom.mjs context check --json
- run: node runtime/bin/loom.mjs context lint --base origin/main --json
```

No workflow is added by this RFC. `policy/gates.yaml` would gain a `context-packs` gate and a `ciJob` after approval.

## 6. Compatibility and migration

- Existing packs validate unchanged because every new field is optional.
- Existing `billOfContext` entries keep working. The index is a new required runtime input only for factories that adopt it; a missing index is a warning in the first release and an error after the migration window.
- Existing `freshness` is the fallback, so a pack with `reviewedAt` and `maxAgeDays` becomes checkable immediately.
- The proposed `0.2.0` schema makes `reviewBy` required and removes the derived fallback. It is a separate spec order after every first-party pack migrates.
- No pack body is rewritten and no history is deleted by this RFC.

## 7. Threat analysis

| Risk | Control | Limit |
|---|---|---|
| Stale context survives | `loom context check` fails on `reviewBy`/expiry/fallback | A wrong date is self-declared; the check only catches neglect |
| Index lies | Compare every entry with the file, the order bill of context and the pack frontmatter | A local writer can edit both file and index |
| Agent rewrites a pack | No runtime write command; proposed `ask` policy and PR lint | An agent with shell access can still edit before review; the diff is the control |
| Contradictory packs | Structural conflicts fail; `not-checked` is explicit | Semantic conflicts need a human or a model |
| Ablation gives false comfort | `UNMEASURED` when no case reads the pack; advisory only | A deterministic context case is not a real agent outcome |
| Secrets in evidence | Path/URL checks and secret-pattern lint | No content scanner; a human still reviews |
| Denial through dates | A past date fails the check but does not block reading an existing pack | Deliberate: evidence stays readable |

## 8. Acceptance map for item 11 step 2

| Item 11 acceptance condition | Planned test |
|---|---|
| A stale pack fails the check | Fixture pack with `reviewBy` yesterday; `loom context check` exits 1 and names the pack |
| Fallback freshness works | Fixture with no `reviewBy` but `reviewedAt + maxAgeDays` in the past fails as `derived` |
| A pack line whose removal changes no eval result is reported | Fixture context case where one selected line is required and one is inert; `loom context ablate` reports `effect` and `inert` |
| Unmeasured packs are honest | Current golden set has no context cases; report says `UNMEASURED` |
| A pack change arrives only as a diff in a PR | Lint reads `--base`; a test proves no command writes a pack; policy/CI approval recorded |
| Index is short and deterministic | Schema test rejects duplicate ids/unsorted entries; runtime preflight resolves every bill-of-context pack |
| Existing packs still load | Existing five packs parse unchanged; schema examples still validate |
| No new dependency | `package.json` diff empty; commands use Node, `yaml` and the existing eval runner |
| No spec/policy edit before approval | Diff limited to RFC, drafts, order, plan, ledger, proposed decision |
| Full checks | Runtime, typecheck, lint, root suite, schema examples/instances, links, `git diff --check` |

## 9. Approval questions

All seven questions were approved by the maintainer on 2026-11-30. Implementation is ord_000030.

1. **Spec fields.** Approve optional `reviewBy`, `expiresAt` and `provenance` on ContextPack, with the migration rule in §5.1 and a later `0.2.0` that can make them required. **Approved 2026-11-30.**
2. **Index.** Approve `factories/<factory>/context/index.yaml` (`ContextIndex`) and the rule that the runtime loads only its metadata, not pack bodies. **Approved 2026-11-30.**
3. **Stale rule.** Approve a hard failure on `reviewBy`/`expiresAt`/derived fallback, with no automatic deletion and a one-release warning when an index is missing. **Approved 2026-11-30.**
4. **Contradiction scope.** Approve deterministic structural conflicts only; semantic contradictions are reported `not-checked`, not guessed. **Approved 2026-11-30.**
5. **Ablation.** Approve an advisory `loom context ablate` report that says `UNMEASURED` when no eval case reads a pack, and a deterministic `context` case kind in step 2. **Approved 2026-11-30.**
6. **PR-only policy.** Approve a separate policy change making `factories/*/context/**` an `ask` and adding a context-packs CI job under `.github/`; both need their own review. **Approved 2026-11-30.**
7. **Dependencies.** Approve no new dependency; all checks use Node, the existing YAML parser and the item 9 runner. **Approved 2026-11-30.**



## 10. What this RFC does not claim

- It does not make a pack true, complete or fresh. It makes neglect visible.
- It does not detect semantic contradictions, plagiarism, stale external facts or prompt injection inside a pack.
- It does not prove that an agent used a line, only that a deterministic case changed when the line was removed.
- It does not inject context into a model or reduce tokens. It keeps bodies by reference.
- It does not add a model call, a database, a vector index or a hosted service.
## 11. Implementation record

ord_000030 implemented the approved design on 2026-11-30. This is the as-built record; where §5 and this section differ, this section wins.

- **Spec:** `spec/schemas/context-pack.schema.json` gained optional `reviewBy`, `expiresAt` and `provenance`; `spec/schemas/context-index.schema.json` is new. Examples cover both. Existing packs and examples still validate.
- **Index:** `factories/loom-core/context/index.yaml` lists the five packs in id order; each pack has `reviewBy`, `expiresAt` and `provenance`. The index carries the same review and expiry dates.
- **Read-only checks:** `runtime/bin/lib/context.mjs` implements `checkContext`, `lintContext` and `ablateContext`; `loom context check|lint|ablate` are thin printers. No command writes a pack or the index.
- **Stale rule:** past `reviewBy`, past `expiresAt`, or past `freshness.reviewedAt + maxAgeDays` is a problem. No `reviewBy` and no usable fallback is a problem. There is no automatic deletion.
- **Structural contradictions:** duplicate or unsorted index entries, index/version mismatch, missing packs, bill/version mismatch and incompatible source sensitivity fail. Prose contradictions are not checked.
- **Ablation:** the item 9 eval runner gained a deterministic `context` case kind, a context root override and a kind filter. `loom context ablate` reports `effect`, `inert` or `UNMEASURED`; it runs against a temp copy and writes only there.
- **Preflight:** `order new` warns when the index is absent and rejects a bill entry that is missing from the index or has the wrong version. It does not block on a stale pack.
- **Policy and CI:** `factories/*/context/**` is `ask`; `gates.yaml` and `harness.yaml` add `context-packs`; `.github/workflows/ci.yml` runs `context check --require-index` and `context lint` against the PR base. `.claude/settings.json` and CODEOWNERS are unchanged.
- **No new dependency.** The checks use Node, the existing YAML parser and the item 9 runner.
- **Limits:** a self-declared date is not proof of truth; the schema still allows old packs without dates; semantic contradiction detection remains out of scope; ablation is a required-line proxy, not usage telemetry.
