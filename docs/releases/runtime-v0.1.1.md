# loom-factory 0.1.1 (pre-alpha technical preview)

A bug-fix release on top of [0.1.0](runtime-v0.1.0.md). Everything in the 0.1.0 notes, including what is not proven, still applies.

## What changed

- **`loom run` could not converge on a correct result.** In the first real Claude Code run (a small function with a test file in place), the agent wrote correct code in iteration 1, but the read-only critic has no shell and could not run `npm test`, so it rejected every iteration. The engine only ran its own check after a critique that accepted, so the check never ran, and three iterations were spent on finished work.
- **Now:** the engine runs your check itself right after every act and improve phase. A failing check skips the critique (no cost) and sends its output to the next improve phase. The critique sees the check result and is told it cannot run commands. The order is accepted only when the check passes and the critique accepts.
- A repeat of the same real run now converged in the first iteration: 4 steps, 0.33 units (estimate), 3 of 3 tests passing. One run on a tiny project, not a benchmark.

## Also in this release

- `loom order list` has a header and says "no cost yet" instead of "not recorded".
- When a gate fails, `loom run` prints which gate, the start of its output, and how to change the gate command.
- A quickstart ([docs/quickstart.md](../quickstart.md)) and install lines in the READMEs.

## Upgrade

`npm i loom-factory@latest`. No file formats changed; existing `.loom/` folders keep working. Needs Node 22.12 or newer.
