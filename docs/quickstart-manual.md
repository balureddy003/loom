# Try the manual loop on your own project

Loom has no runtime yet, so there is no `loom` command and no signup. This is the hand-run version: a starter kit that sets up Claude Code with four commands, one tiny factory and one example order, all as plain files in your project. It is for developers who are comfortable with Claude Code and git.

**Be clear about what this is.** It is the manual loop that Loom itself is built with. It is not the first value journey in [PRD-001](prd/PRD-001-first-value-journey.md). Order state, cost notes and gates are kept by hand, and nothing enforces them. **I have not run this loop end to end with Claude Code on a sample project.** The kit generator was tested only by generating the files and checking them against the Loom schemas.

## What you need

- A scratch project in a git repo, on a clean branch. Any language. The example order uses Python 3.
- Claude Code installed and signed in.
- `bash` and `perl` (macOS and Linux have both; on Windows use WSL).
- A spend limit set on the account that pays for your model use. The loop uses your own usage, and I have no measured cost for it yet.

## Steps

### 1. Generate the kit

Clone Loom if you have not, then point the script at your project:

```bash
scripts/make-manual-kit.sh ~/path/to/your-project my-product
```

The second argument is a name for your factory. Lowercase letters, digits and dashes.

It only creates files. It never overwrites a file that exists, makes no network calls and does not touch git. If you already have your own `CLAUDE.md`, it writes `CLAUDE.loom.md` next to it for you to merge; a `CLAUDE.md` the kit wrote itself is reused, so a second run adds nothing.

| Created | What it is |
|---|---|
| `.claude/settings.json` | Permissions: blocks `git push`, `curl`, `sudo`, destructive commands and reading `.env` or key files. Writes and commits ask first |
| `.claude/agents/` | Four helpers: planner, builder, inspector (read-only) and release-packager |
| `.claude/commands/` | Four commands: `/plan-order`, `/run-loop`, `/inspect-order`, `/package-release` |
| `CLAUDE.md` | Short rules for working in the project |
| `factories/my-product/` | The factory file, a cost ceiling, one loop, three gates, two context packs, one example order and a ledger |

Read `.claude/settings.json` before you run an agent. It is your safety net.

### 2. Tell it about your project (about 5 minutes)

Open `factories/my-product/context/product-context.md` and fill in what the project is, how to run its tests, and what is off limits. This is the knowledge the helpers build from, so keep it short and true.

### 3. Look at the order

`factories/my-product/orders/001-first-order.yaml` is a tiny example: a `greet` function with a test. It has three checks anyone can run, a cost ceiling of 2 budget units, and no price you will actually be charged. Run it as it is, or edit the outcome and checks to fit your project. The first check must fail before the work starts.

### 4. Run the loop in Claude Code

Open your project in Claude Code and run these in order:

1. `/plan-order ord_000001`: restates the checks as commands, estimates cost against the ceiling and writes a plan. Read it.
2. `/run-loop ord_000001`: works on its own branch, writes the failing check first, then the smallest change. It stops to ask you near the ceiling.
3. `/inspect-order ord_000001`: a read-only inspector runs the checks and answers ACCEPT or REJECT.
4. `/package-release ord_000001`: writes a short hand-off note with the evidence, the cost and which model and context were used.

Claude Code will prompt you for permission on writes and commits. That is the `ask` setting working.

### 5. You accept, commit and push

Read the diff and the evidence. Nothing in the kit pushes or merges for you. Commit and push yourself when you accept.

### 6. Tell us what happened

Open an issue in the Loom repo titled "Manual loop feedback" with:

- Minutes from running the script to an accepted order, and where you waited.
- What the order cost, and where you read that number.
- Anything that confused you, or that you would have wanted to see.
- Whether you could explain afterward what you did and what it cost. This is the question the real journey will be measured on.

## What to expect

- It is slower and less polished than the real thing, and more work to set up.
- The cost figures are your own reading of Claude Code's display, entered by hand. Mark guesses as estimates.
- The checks and gates are instructions to the helpers, not enforcement. You are the gate.
- It works only with Claude Code.
- Treat it as an experiment on a scratch project, not as a way to run real work yet.

## Limits worth knowing

- No automatic cost meter or stop at the ceiling. The loop asks you, and you decide.
- No dashboard. Your ledger is `factories/my-product/orders/ledger.yaml`.
- The example order is Python-specific. Rewrite the checks for another language.
- Fixes to this kit come back as changes to `scripts/make-manual-kit.sh`, so regenerate into a scratch folder when you update.
