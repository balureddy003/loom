# AGENTS.md ({{ name }})

Instructions for any coding agent working in this factory (the AGENTS.md convention, read by many agents; Claude Code also reads CLAUDE.md).

## What this is
A Loom factory, `{{ id }}`, kept as plain files: `factory.yaml` (stations), `operations.yaml` (limits), `orders/` (one YAML file per order plus `ledger.yaml`), `context/` (Context Packs).

## Rules
- Work one order at a time. Read the order file and only the Context Packs in its bill of context.
- Never change `orders/ledger.yaml` by hand while a `loom` command is running; use `loom state <id> <to>` or `loom order new`.
- Do not accept your own work. Stop at `in-inspection`; a human or the inspector accepts.
- Respect the cost ceiling on the order. Report cost as an estimate unless you have an invoice.
- Never print or store secrets, keys or tokens.

## Commands
- `loom validate .` checks every file.
- `loom order list` / `loom order show <id>` read state.
- `loom state <id> ready` then `loom run <id> --executor claude-code` runs the loop (experimental). `loom state <id> accepted` records acceptance.
