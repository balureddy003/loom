# ADR-019: Pictures are the primary surface, files stay the truth

**Status:** accepted 2026-11-28 by the maintainer in chat; this file is a draft record awaiting review. **Decision ID:** D-011 in the decisions index. **Builds on:** ADR-2 (files in git are the source of truth) in [architecture.md](../architecture.md). **Source:** [vision-visual-first.html](../vision-visual-first.html), decision D1.

## The picture

```mermaid
flowchart LR
    P["Picture: order card, context map, harness card, factory line"] -->|"edit"| D["File diff and equivalent command shown first"]
    D -->|"approve"| F[".loom/ files in git (source of truth)"]
    F -->|"read"| P
    F --> C["CLI and --json"]
    C --> F
```

## Context

The UX draft says "visual first, text second" and also "files are the truth, UI is a lens". The visual-first vision proposed making the interface the headline, with a live view of the factory as the main surface. That raised one question: is the picture only a view of the files, or can it become the primary place where things are defined?

## Options

| Option | Trade-off |
|---|---|
| a. Text first, UI as a thin viewer | Safest for files. Weak first impression for non-engineers, and does not deliver the visual-first headline |
| **b. Pictures are the main surface, files stay the truth** | Visual-first experience with no new store. The editor is limited to what the schemas can express |
| c. An editable canvas is primary, files are generated from it | Richest editing. Needs a second source of truth or a lossy export, breaks diff and review, changes ADR-2 and the "files in git" principle |

## Decision

Option b. Pictures are how most people see and change Loom. The `.loom/` files remain the single source of truth. ADR-2 is unchanged. Option c is rejected.

## Rules that follow

1. **Schema-bound editing.** The editor can only express what the schemas can store. If a picture needs a field the schema lacks, the schema changes first, through the RFC process.
2. **Diff first.** Every edit shows the file diff and the equivalent command before anything is written.
3. **Parity.** Anything done in a picture can be done in the CLI or by hand-editing a file. Every screen shows the file path it renders.
4. **No picture-only data.** Layout, colour and view state are stored as files or discarded. Nothing the product needs lives only in the UI.
5. **Accessible.** Every picture has a text and `--json` equivalent, a keyboard path and a screen-reader description. Colour is never the only signal.

## Consequences

- The control tower, order, context and harness screens are built as readers and editors of files, in line with the build path (F4 read-only lens, then F5 write path).
- The hosted first value journey must share objects and files with the local interface (already a risk in the build path).
- A canvas or diagram editor that is the source of truth is out of scope. Revisit only through a new ADR that supersedes this one.

## Quality scenarios

| ID | Scenario | Measure |
|---|---|---|
| QS-1 | A user edits an order in the interface | The resulting change is one reviewable file diff, and the same change is reproducible with a CLI command |
| QS-2 | A file is edited by hand while the interface is open | The interface shows the new state on the next read, with no conflict from hidden UI state |
| QS-3 | A screen is used with a keyboard and a screen reader | Every object has a text description and every action a keyboard path |

## Not decided here

- Whether a **digital twin** (live mirror, replay, what-if) is the public term and the main surface. It is a proposal in the vision page (D5). Mirror and replay depend on the runtime and event log. What-if needs real cost and yield history.
- The headline wording ("visual factory floor") and whether it helps small makers. Test with real people first.
- Any change to `spec/`, `policy/` or `.github/`, which needs human approval.
