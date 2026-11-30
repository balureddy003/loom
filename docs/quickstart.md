# Quickstart: your first order, about 15 minutes

Loom v0.1 is a **pre-alpha technical preview**. This page gets one small order from idea to accepted, with every step a command you can read. Cost figures are **estimates**. Read "What is not proven yet" before you rely on any of it.

## Before you start

- Node 22.12 or newer, and git.
- For a real agent run: the Claude Code CLI (`claude`), logged in with your own account. Skip it and use the stub agent to learn the flow for free.
- git, with `user.name` and `user.email` set (`loom init` makes a first commit in a new repository).
- A project folder **with a way to run its tests**. Loom's default check is `npm test`, so the folder needs a `package.json` with a `test` script. To just learn the flow in a throwaway folder, make a stand-in that always passes (it proves nothing about your work):

  ```bash
  npm init -y && npm pkg set scripts.test="exit 0"
  ```

Words you will see: an **order** is one unit of work (an outcome, acceptance checks, a price, a cost ceiling). A **check** or **gate** is a command that Loom itself runs to test the work; the default is `npm test`, set in `policy/gates.yaml`. **Acceptance checks** on an order are written sentences for people and the critic to judge against; they are not run as commands. A **station** is a stage the order moves through (plan, build, inspect, release). A **unit** is Loom's cost unit, about one US dollar (an estimate). The **ceiling** is the most an order may spend. The **harness** is the policy that decides which tool calls an agent may make.

## 1. Install and make a factory

```bash
mkdir my-project && cd my-project
npm init -y
npm pkg set scripts.test="node --test"
npm i loom-factory
npx loom init . --id my-factory
```

`init` creates `.loom/factories/my-factory/` (stations, limits, a harness policy, an order ledger), puts `AGENTS.md` and a `plan-order` skill where coding agents read them, writes a `.gitignore` that keeps `.env` and keys out of git, and, in a folder that is not yet a git repository, makes a first commit of only the files it wrote. Inside an existing repository it commits nothing.

The check Loom runs on finished work is `npm test`. `init` tells you if there is no `package.json` yet. A stand-in `exit 0` proves the plumbing, not your work: for the first real order, make the test fail before the build and pass after it. That is the evidence the receipt points at. For another stack, pass the real check now:

```bash
npx loom init . --id my-factory --test-command "pytest -q"
```

(or edit `command:` in `.loom/factories/my-factory/policy/gates.yaml` later).

## 2. File an order

An order is the unit of work: an outcome, an acceptance check, a price, and a cost ceiling.

```bash
npx loom order new \
  --title "Add a hello page" \
  --outcome "hello.html exists and says hello" \
  --gate "hello.html exists" \
  --ceiling 3 --price 5
npx loom order list
```

`--gate` is a written acceptance check (it is not run as a command; the automatic check is the gate from step 1). The ceiling is in **units**; one unit is about one US dollar (an estimate, set in `operations.yaml`). Optional: `--sla <hours>`, `--warranty <days> --remedy rework|refund|credit`, and `--context <pack>` for a Context Pack.

### Write the failing test first

Save this as `hello.test.js`. It fails now because `hello.html` does not exist; that is the evidence the run has to produce.

```js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

test("hello.html says hello", () => {
  assert.match(readFileSync("hello.html", "utf8"), /hello/i);
});
```

Run `npm test` now. It should fail with `ENOENT` for `hello.html`. Do not create `hello.html` yourself; the agent's job is to make this test pass.

## 3. Approve it to start

```bash
npx loom state ord_000001 ready
```

Moving an order to `ready` checks the work-in-progress limit and the cost rules.

## 4. Run it

The stub is a free demo of the loop, not a build step. It changes nothing, accepts its order with `--accept-on 1`, and **accepted is final**. Try it in a separate throwaway folder (the README's "Try it" block), then come back here; do not spend the stub on the order you intend to build for real. If you already accepted an order in this folder, create a new one for the real run.

In this project, run the real thing with your own Claude Code login:

```bash
npx loom run ord_000001 --executor claude-code
```

What happens: Loom runs plan, act, critique and improve phases, each as a separate Claude Code session. A **harness** checks every tool call against `policy/harness.yaml` before it runs:

- The plan and critique phases are read-only. Only act and improve can write files.
- The agent cannot write its own policy, the order ledger, the audit trail or anything under `.git`.
- Secrets (`.env*`) cannot be read, writes to `package.json`, `.github/` and `.claude/` need a human, and the network is off.
- Before each agent phase the engine reserves a per-phase estimate (2 units by default, override with `LOOM_ESTIMATE_UNITS_PER_PHASE`) against the order's ceiling. If the reservation would exceed it, the agent is not called and the run stops with `stopped-budget-reservation`. The Claude Code adapter also caps a phase to what is left, but a single response can still overshoot its estimate; the actual is settled and the order stops `over-ceiling` rather than pretending the ceiling held.

Right after every act and improve phase the engine runs your check (`npm test`) itself, because the critic has no shell and cannot run tests. A failing check skips the critique and goes back to the next improve phase with its output. The critique sees the passing result and judges the code by reading it. The order is accepted only when the check passes and the critique accepts.

Exit codes of `loom run`: `0` accepted (the check passed, or the critique accepted with no automated check), `1` failed, `3` stopped by design (needs a human, cost ceiling reached, iteration limit, wall clock, no progress, or nothing actually checked the work). A designed stop writes an `x-ExceptionCard` next to the order with the rule, failing gate, attempt, cost, budget left and a suggested next action.

`loom run` records every step in `audit/journal/<order>/steps.jsonl` and saves an xstate snapshot beside it. If the process is killed, do **not** start over: `npx loom resume ord_000001 --executor claude-code` replays the steps that already have a result without calling the agent or charging again, and continues at the next step. Pass the same executor options as the original run. If the journal has an **intent with no result**, the agent may have run and its output was lost; `loom resume` stops with `resume-unsafe` and writes a card instead of silently re-running that step. Inspect the journal and workspace, then decide whether a manual retry is safe.

If the run stops because the agent wanted something the harness would not allow, it says what and why. Do it yourself or change `policy/harness.yaml`, then `loom state <id> ready` and run again.

## 5. Look at it

```bash
npx loom order show ord_000001
npx loom serve
```

`loom serve` opens the factory floor at `http://127.0.0.1:4173` (or `--port <n>`): stations, work in progress, cost against the ceiling, and what needs a human. It reads your files and, by default, changes nothing.

## 6. Inspect and accept

The engine moves a finished order to `in-inspection`. It never accepts one. After a real run, read what the agent changed: `git status --short` lists new files, and `git diff` shows edits to files that were already tracked. The `.loom/` folder, `AGENTS.md` and `.claude/` are yours to commit when you are happy. Run the project yourself if you want, and then:

```bash
npx loom state ord_000001 accepted --by "Your Name"
```

That writes a receipt line to `.loom/factories/my-factory/audit/receipts.ndjson`: the outcome and acceptance checks, who accepted, when, cost (an estimate) and the latest run. The name is **self-declared**; nothing is signed. **Before you accept**, you can send the order back with `npx loom state ord_000001 returned` and run it again. Once accepted, the order is final; a changed mind is a new order.

## What is not proven yet

- The harness has been tested against the hook process and in a few real Claude Code runs, not exhaustively. Treat it as a safety net, not a sandbox: shell access is off in every phase, but it is not a container.
- Cost is `total_cost_usd` as reported by Claude Code, converted at 1 unit = 1 USD. Under a subscription login that figure is notional.
- One agent runtime (Claude Code), one template (`manual-lite`), local only. No logins, no hosted version, no browser forms for orders yet. Windows is untested.
- A receipt is an audit line in a file you control. It is not a signed, independently verifiable artifact; see the "Today" notes in [design.md](design.md).

## When something goes wrong

- **A gate failed** (for example "npm error ENOENT" in an empty folder): `loom run` prints the failing gate and the start of its output, and if the ceiling ran out while the check kept failing, the headline says so. Fix the command in `.loom/factories/<id>/policy/gates.yaml` (it is a plain command, split on spaces, with no shell), then `loom state <id> ready` and run again. `loom init` refuses to run twice, so edit that file rather than re-initialising.
- **`loom init` refuses:** it will not overwrite an existing `.loom`.
- **Stopped over the ceiling:** cut the scope or file a new order with a higher ceiling. An order that is already over its ceiling is refused when the next run starts (exit 3); the exit code 3 also covers "needs a human", so read the message.
- **Bugs and ideas:** open an issue on [github.com/balureddy003/loom](https://github.com/balureddy003/loom).

Next: [founder-guide.md](founder-guide.md) for how a founder works day by day, and [mvp-v0.1.md](mvp-v0.1.md) for exactly what v0.1 does and does not do.
