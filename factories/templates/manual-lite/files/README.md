# {{ name }}

Made from the `manual-lite` template of Loom (version 0.1.0). Factory id: {{ id }}. Owner: {{ owner }}.

This factory is plain files in `.loom/factories/{{ id }}/`. Work flows through orders:

1. `loom order new --title ... --outcome ... --gate ... --ceiling 5 --price 8` files an order (state draft).
2. `loom state <id> ready` approves it to start. WIP limits and cost ceilings are enforced.
3. `loom run <id> --executor claude-code` builds it with Claude Code under `policy/harness.yaml`. The engine then runs the gates in `policy/gates.yaml` (default: `{{ testCommand }}`) and feeds failures back to the agent.
4. If the run succeeds the order is `in-inspection`: review the work, then `loom state <id> accepted` (writes a receipt). If it stops or fails the order is `stopped`: read the message, fix the cause, `loom state <id> ready`, run again.

Also useful: `loom order list`, `loom order show <id>`, `loom validate .loom`, and `loom serve` (the factory floor, needs a checkout of the Loom repository).

Notes:
- Copy or link `AGENTS.md` and `skills/` from this folder to your project root if you want your coding agents to read them; agents do not look inside `.loom/`.
- The harness asks a human before touching `package.json`, `.github/` or `.claude/`; a headless run stops and tells you what it was blocked on.
- Cost is an estimate (Claude's reported dollars, 1 unit = 1 USD). Check the files at any time with `loom validate .loom`.
