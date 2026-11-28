# Loom project views

Views cannot be created with `gh` or the REST API in a supported way, so create them once in the web UI (Project > "+ New view"). Filter syntax is GitHub's project filter language. Names, layouts and filters below are the contract; `docs/project-management.md` explains why each exists.

Field names refer to `fields.yaml`. "Slice by" is the side panel available on Table and Board layouts.

| # | View | Layout | Filter | Group by | Sort | Show fields |
|---|---|---|---|---|---|---|
| 1 | Roadmap | Roadmap (timeline) | `-status:Done -type:Chore` | Milestone | Milestone asc, Priority asc | Start date / Target date as bar (fall back to milestone due date), Priority, Epic, Owner role |
| 2 | Board by station | Board | `-status:Done is:open` | none (columns = Status) | Priority asc, then Size asc | Type, Priority, Size, Persona level, Needs human, Blocked. WIP limits from factories/loom-core/operations.yaml: Plan 2, Design 2, Build 2, Inspect 2, Package 1, Release 1, Service 2 (column limits in the UI; total in progress 3) |
| 3 | Backlog | Table | `status:Inbox,Plan -type:Bug is:open` | Epic | Priority asc, Milestone asc | Milestone, Priority, Size, Type, Persona level, Trace IDs |
| 4 | Bugs triage | Table | `type:Bug,"Return order" is:open` | Severity | Severity asc, created asc | Status, Priority, Order state, Trace IDs, Milestone, Assignees. Save a second tab filter `no:severity` as the untriaged queue |
| 5 | Needs human | Table | `needs-human:Yes is:open` | Type | Updated asc (oldest first) | Status, Owner role, Blocked, Trace IDs. This is the maintainer inbox |
| 6 | Cost vs ceiling | Table | `has:"Cost ceiling" is:open` | Milestone | Actual cost desc | Cost ceiling, Actual cost, Order state. Turn on the field sum in the group header for both cost fields. Look for rows where actual exceeds ceiling |
| 7 | Experience tests | Table | `type:Feature status:Inspect,Package,Release` | Experience criterion met | Persona level asc | Persona level, Trace IDs, Design stage, Status. Rows in "No" must not pass Inspect |
| 8 | This milestone | Board | `milestone:M3 -type:Chore` (edit to the active milestone) | none (columns = Status) | Priority asc | Priority, Size, Owner role, Blocked. Slice by Epic |

## Notes

- Loom uses milestones, not an iteration field, so the "This milestone" filter names the active milestone and is edited at each milestone start (one step in the milestone close checklist).
- Filter tokens for fields with spaces use hyphens in the filter bar (`needs-human:Yes`, `experience-criterion-met:Yes`). Type in the filter bar to see the exact autocompleted token; adjust the table above if the UI differs.
- Keep the Board column order identical to the Status option order in `fields.yaml`.
- Every new item lands in Status=Inbox (built-in "Item added to project" workflow).
- Save each view after editing its filter. An unsaved filter shows a dot on the tab.
