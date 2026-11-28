---
description: Manually score Context Packs against their quality checklist
argument-hint: [pack name or all]
---
Use the context-librarian subagent on $ARGUMENTS (default: all packs in factories/loom-core/context/).
For each pack: list each item in the pack's Quality checklist section with pass or fail and evidence, compute score = passes / items, check freshness against freshness.maxAgeDays, and list missing referenced docs.
Output a table: pack, score, stale yes/no, issues. Packs scoring below 0.7 (a convention until the runtime scores packs) need an order to fix. This is a manual rubric, not an automated score.
