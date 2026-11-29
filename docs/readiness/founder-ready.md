# Founder readiness: the first real order

Date: 2026-11-29. Base: `main` at `7938b7a` plus the founder-path fixes in this branch (package version 0.1.2). Artifacts tested: the published `loom-factory@0.1.1` for the install and real-agent run; a packed `loom-factory@0.1.2` tarball for the state-message and receipt fixes; `main` for the full suites.

Environment: macOS, Node `v26.8.2` (the runtime needs `>=22.12`), npm `11.19.1`, Claude Code `2.1.332`, logged in with a Pro subscription.

## Verdict

**Ready to start, with conditions.** A technical founder can install the published package, make a factory, file one small order with a real test, run it through Claude Code, see the engine's test gate pass, inspect the file, and accept it with a receipt.

This is readiness for a **guided first order**, not for unsupervised product delivery. The limits are listed below and in [mvp-v0.1.md](../mvp-v0.1.md).

## What was verified

| Check | Result |
|---|---|
| Install from npm in a new folder | `npm i loom-factory@0.1.1` added 163 packages; `npx loom` worked |
| `loom init` | created `.loom/factories/my-factory/`, root `AGENTS.md`, skill and `.gitignore`; worked in an existing git repository |
| `loom order new` / `state ready` | created `ord_000001`, validated, moved to ready |
| Real run | `npx loom run ord_000001 --executor claude-code` ran plan, act, gates, critique; gate passed; 0.30 estimated units |
| Work produced | `hello.html` created (136 bytes) and `npm test` passed: 1 test, 1 pass |
| Inspection | order moved to `in-inspection`; `loom order show` printed the outcome, checks and cost |
| Acceptance | `loom state ... accepted` wrote a receipt; state and order file agreed |
| Floor | `npx loom serve --port 4318` served the accepted order at `/ui/` and `/api/v1/orders` with HTTP 200 |
| Packaged 0.1.2 tarball | installed in a clean folder (163 packages); init, order, ready, stub run, accept, `order show` and a refused accepted rerun all behaved correctly; receipt included outcome and acceptance checks; `price` says "no currency set" instead of `XXX` |
| Repository suite | 3 of 3 suite scripts passed |
| Runtime suite | 299 tests passed, plus typecheck and lint, on this branch |
| Harness probes | real Claude Code hook probes blocked `.env`, out-of-repo writes, policy/`.git` writes and critique writes (see [mvp-v0.1.md](../mvp-v0.1.md)) |

## The first real order, trimmed

```text
$ npx loom order new --title 'Add a hello page' \
    --outcome 'hello.html says hello' \
    --gate 'the test finds hello in hello.html' \
    --ceiling 3 --price 5
ord_000001

$ npx loom state ord_000001 ready
$ npx loom run ord_000001 --executor claude-code
  plan     iteration 1: ... [0.1 units]
  act      iteration 1: I created `hello.html` ... [0.11 units]
  gates    iteration 1: passed: tests (pass)
  critique iteration 1: ... [0.09 units]

OK  ord_000001: gates passed (tests: pass) after 4 steps, 0.3 units (ESTIMATE).
    State: in-inspection. A human or the inspector accepts:
    loom state ord_000001 accepted.

$ npm test
✔ hello.html says hello (0.40ms)
ℹ tests 1, pass 1, fail 0

$ npx loom state ord_000001 accepted --by 'Readiness Check'
ord_000001: in-inspection -> accepted
receipt: accepted by Readiness Check (self-declared) at 2026-11-29T14:42:58.749Z,
         cost 0.3 units (estimate); latest run: gates-passed
```

The test was written before the order and failed first because `hello.html` did not exist. The agent could not run it (Bash is off in every phase); the engine ran `npm test` after act, and the gate output is stored in the run record.

## Defects found and fixed in this pass

1. **The quickstart ran the stub on the same order as the real build.** The stub accepted `ord_000001`; accepted is final, so the next real run was refused. The quickstart now says to use a throwaway folder for the stub, and the run CLI fails before the `running` banner with a state-specific message.
    Regression: `runtime/test/founder-setup.test.ts` "a run after acceptance fails before the banner and says accepted is final".
2. **The quickstart said `git diff` shows the agent's work.** New files are untracked, so `git diff` is empty. The docs now use `git status --short` for new files and `git diff` only for already-tracked edits.
3. **The quickstart said an accepted order could be returned.** Accepted is final; the docs now say return before accepting, and a changed mind is a new order.
4. **The acceptance receipt did not say what was accepted.** It now records `outcome` and `acceptanceGates` as well as the signer, cost, ceiling and latest run. Covered by `runtime/test/e2e.test.ts` and the packaged tarball check.
5. **The published 0.1.1 package predates the cold-start warning and state-message fixes.** This is a release step, not a code gap; see below.

## What still stops a bigger claim

- The verified real run is one file and one test. There is no real multi-file feature run, no long run, no timeout exercise and no evidence that the critic judges a substantial change well.
- `act` has no shell. Installs, generators, formatters, migrations and interactive commands need a human; the engine only runs the configured test gate.
- The harness is checked policy, not a container. Shell is off, but the process is not sandboxed.
- The receipt is a local, self-declared audit line. There is no login, signature or independent verification.
- One executor, one template, local only, no browser forms, no multi-user, Windows untested.
- The published package is 0.1.1; the cold-start and state-message fixes are on `main` and need a 0.1.2 release before a founder who installs from npm gets them. Following the corrected README/quickstart still works on 0.1.1 because they create the real failing test up front and avoid the stub/real collision.
- The product evidence is still simulated research, not buyer interviews.

## Reproduce

Follow [quickstart.md](../quickstart.md). For the exact first-order shape, use a test that fails before the work:

```js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

test("hello.html says hello", () => {
  assert.match(readFileSync("hello.html", "utf8"), /hello/i);
});
```

Then inspect with `git status --short` and run `npm test` yourself before accepting. The detailed scope and unproven parts are in [mvp-v0.1.md](../mvp-v0.1.md); the current summary is [synthesis.md](synthesis.md).
