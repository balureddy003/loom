# Plan for ord_000005: spike, is the thin hosted first-value slice feasible

Order: [005-spike-loom-start-feasibility.yaml](005-spike-loom-start-feasibility.yaml). Status: **plan for approval**. Decision under test: [ADR-018](../../../docs/adr/ADR-018-thin-hosted-first-value-slice.md) (D-007). Inputs wanted for PRD-001 D8 (free or paid) and D9 (sequence; already decided, so the spike can only confirm or flag it). Price 10 and ceiling 8 are placeholder budget units. All figures below marked "estimate" are estimates.

**READ FIRST: this order cannot run until the founder completes the FOUNDER GUIDE (steps F1 to F9). The ledger says `ready` only because dependencies and cost are fine. The 72 hour SLA clock starts when the founder posts "guide complete" on the order, not when the state flips.**

Context read: product-context, engineering-conventions, definition-of-done, glossary (billOfContext), plus ADR-018, PRD-001 D1/D2/D8/D9, roadmap row MS, decisions-index D-007 and D-009, factory.yaml, operations.yaml, ledger. Nothing in docs/spikes exists yet. No GitHub documentation was fetched for this plan, so every GitHub limit or permission name below is from general knowledge and is a hypothesis the spike must confirm against current docs and real calls.

## Acceptance test restated as checks

Five questions plus the order's other gates. Each check yields yes, partly or no, with evidence pasted (redacted) into the report. `$SCRATCH` is the scratch repo, `$APP` the App slug. Scripts live in `docs/spikes/scripts/` (written by the builder, run by the founder, see "What an agent may do").

| Q | Check (runnable) | Yes means | Evidence to record |
|---|---|---|---|
| Q1 repo from template, exact permissions | C1a: `scripts/01-create-from-template.sh` calls `POST /repos/{templateOwner}/{templateRepo}/generate` with an installation token, then with a user-to-server token. C1b: permission bisection, start from the full candidate set (F3), remove one permission at a time, re-run, record which removals break which step | Repo exists with template files, and a minimal permission set is named per step | HTTP status per attempt, token type used, final minimal permission table, repo URL |
| Q1 trap to test explicitly | C1c: can an installation token create a **new** repo in a **personal** account at all? Hypothesis: no, an installation only acts on repos it is already installed on, which would conflict with QS-4 (App scoped to one repo it created). Test the same call in the personal account and in the scratch org | A clear answer for personal and for org, and the workaround if any (user token with the user's consent, or user clicks "Use this template") | Status codes and error text; the changed flow if needed |
| Q2 key encrypted before Loom's server | C2a: `scripts/02-set-secret.mjs` fetches the repo public key (`GET /repos/{o}/{r}/actions/secrets/public-key`), seals a dummy value (a fake string, `LOOM_SPIKE_DUMMY_...`, never a real key) with libsodium sealed box in a browser-like context, and sends only ciphertext through a stand-in "Loom server" that logs every byte it receives. C2b: `GET .../actions/secrets` lists the name, a test workflow echoes whether it is set (length only, never the value). C2c: grep the stand-in server log for the dummy plaintext, expect zero hits. C2d: repeat once with the real key via F7, outside Claude | Server log has ciphertext only; secret reaches the workflow; browser can call the two endpoints (CORS, token type) | Redacted log, grep exit code, which token the browser needed and how it got it |
| Q3 workflow runs agent inside free allowance | C3a: template ships `.github/workflows/run-order.yml` that runs the agent on a tiny starter order (one small page with a named acceptance check). C3b: trigger by `workflow_dispatch` through the API. C3c: three runs, log in the measurement table. C3d: read minutes from `GET /repos/{o}/{r}/actions/runs/{id}/timing` and from the founder's billing page (F9), compare. C3e: confirm the repo is private and which plan applies | Run completes, model key reached the step, minutes consumed per run times 3 stay a small fraction of the plan allowance, with a projection of runs per month | Run URLs, timings, plan and allowance seen on the billing page |
| Q4 status and cost readable for the live meter | C4a: `scripts/04-read-back.sh` with an installation token limited to Contents read and Actions read: list runs, jobs (start and end times), and fetch the cost record the workflow writes (`.loom/cost/<run>.json` committed or uploaded as an artifact). C4b: cross-check `totalCostUsd` against the Anthropic console usage page (founder reads it, F9). C4c: poll every 10 s during one run, record lag from event to visibility and any rate-limit headers | Status, job timings and cost are readable without the user's key, lag is bounded and recorded, agent-reported cost matches the console within a stated margin | Read-back output, lag in seconds, cost mismatch percentage |
| Q5 acceptance test outside the agent's step | C5a: workflow has a second job `accept`, `needs: agent`, running a test pinned to the template commit, not the working branch, with no model key in its environment. C5b: tamper test, a starter variant that tempts the agent to edit the test, expect accept to fail or ignore the edit. C5c: record that `accept` shows as a separate job with its own result and timing | Verdict comes from a job and code the agent could not change, and a tampered test does not pass | Job graph, tamper run result |
| G2 times over 3 runs | Fill the measurement log below, three runs minimum, one extra allowed only if a run is invalidated | Table complete with plan used and minutes consumed | Log table |
| G3 total cost vs ceiling | Sum agent spend, runs spend (from the cost record and console) and builder time; compare to 8 | Total at or below 8, or stop and ask | Cost table |
| G4 recommendation | Go, no-go or change for ADR-018, with D8 and D9 inputs | Written with reasons tied to Q1 to Q5 | Report section |
| G5 secret scan | S1 and S2 below, run on the branch and on every recorded log, before and after the report is written | Zero findings | Scan output pasted |
| G6 human review | Founder approves, did the App registration and account steps | Approval comment | PR |

## Route and loop

| Station | Work center | Loop | What happens |
|---|---|---|---|
| plan | planner | none | This file |
| (founder) | maintainer | none | FOUNDER GUIDE F1 to F9. Blocking |
| build | builder | build-feature, up to 2 runs | Writes template files, workflow, scripts, report skeleton. Founder runs scripts and sends back redacted logs |
| inspect | inspector (read-only) | build-feature critique | Checks every report claim has evidence, math on cost, secret scan, verdict |
| package | release-packager | none | Changelog, PR cost note |
| release | maintainer | none | Founder reviews and merges |

Branch `order/ord_000005-spike` for the build (this plan sits on `order/ord_000005-plan`). One order per PR.

## Files to touch

Plan stage (this run): `factories/loom-core/orders/005-plan.md`, `factories/loom-core/orders/ledger.yaml` (005 line only). Build stage, proposed:

| Path | Purpose |
|---|---|
| `docs/spikes/loom-start-feasibility.md` | The report (skeleton below) |
| `docs/spikes/scripts/01-create-from-template.sh`, `02-set-secret.mjs`, `03-dispatch-and-time.sh`, `04-read-back.sh`, `99-secret-scan.sh` | Founder-run helpers; read credentials from env or a file outside the repo; print only redacted output |
| `docs/spikes/template/` | Contents of the scratch template repo (starter order, workflow, `.loom/` skeleton). Published by the founder to the scratch account, not required to stay in this repo |
| `docs/spikes/logs/` | Redacted logs only, after S2 passes |
| `factories/loom-core/orders/ledger.yaml` | Actuals |
| `factories/loom-core/context/decisions-index.md` | Only if the founder accepts a change to D-007 after the report |

No change to `spec/`, `policy/`, `.github/` or `.claude/settings.json` in this repo. The workflow lives in the scratch repo, not here. **Dependencies to flag for a human before adding:** libsodium (`libsodium-wrappers`, for Q2) installed in a scratch directory, not in `runtime/`; and a GitHub Action or CLI to run the agent in the scratch repo (`anthropics/claude-code-action` or `npx @anthropic-ai/claude-code`), pinned by commit SHA. Both are scratch-only.

---

## FOUNDER GUIDE: what only you can do

Rules for every step: never paste a key, token, private key contents or `.pem` into Claude, an issue, a PR or a log. If a step shows a secret on screen, do not copy it into chat. Use a throwaway Anthropic key with a low spend limit, and revoke it at F9.

**F1. Create the scratch space.** Use a separate scratch GitHub account or, better, a new free organization (for example `loom-spike-<yourname>`) so the App cannot reach real repos. Also keep one **personal-account** test (C1c). Record on the order: account type, and plan name shown at Settings, Billing and plans. Do the whole spike on the **free plan first** (the likeliest user), and note if you instead use Pro.

**F2. Create the template repo.** In the scratch org, create a private-or-public repo `loom-start-template`, tick Settings, "Template repository". The builder supplies its files (`docs/spikes/template/`); until then it can hold a README. Then create nothing else by hand: Q1 needs the App to create the next repo.

**F3. Register the GitHub App** (Settings, Developer settings, GitHub Apps, New GitHub App, owned by the scratch org, not by your real account):
- Name `loom-start-spike`, homepage any URL, **Webhook: uncheck Active** (not needed).
- Callback URL: leave empty for now; tick "Request user authorization during installation" only if the builder's C1c asks for a user token, and say so on the order.
- Where can it be installed: **Only on this account**.
- Candidate permission set to test (start here, then bisect down in C1b). Repository permissions: **Administration: Read and write** (create repo; may only matter for orgs), **Contents: Read and write** (files), **Workflows: Read and write** (write `.github/workflows`), **Secrets: Read and write** (repo Actions secret), **Actions: Read** (run status, timings), **Metadata: Read** (default). Account and organization permissions: none to start. Add nothing else. If a call fails, add one permission at a time and write down which one fixed it. Note: GitHub has historically not let an installation token create repos in a personal account, which is why C1c exists.
- Generate a private key. It downloads as a `.pem`. **Move it to `~/.loom-spike/app.pem` (outside every repo) and `chmod 600` it.** Do not open it in an editor that syncs, and never attach it anywhere.
- Note the App ID and the installation ID (numbers, not secret) on the order.

**F4. Install the App** on the scratch org with "Only select repositories" and choose `loom-start-template` only. Later the spike checks whether it can reach the repo it creates (QS-4).

**F5. Protect your machine from the agent.** Add to your own (not repo) Claude Code settings a deny rule for reading `~/.loom-spike/**` and any `.env*`, so Claude Code cannot read the `.pem` even by accident. This is a settings change for you to make by hand; the agent does not touch `.claude/settings.json`.

**F6. Prepare shell variables on your machine only.** In your terminal, not in a file in the repo: `export LOOM_SPIKE_APP_ID=...`, `export LOOM_SPIKE_INSTALLATION_ID=...`, `export LOOM_SPIKE_PEM=$HOME/.loom-spike/app.pem`, `export LOOM_SPIKE_ORG=...`. These are identifiers and a file path, not secrets. Open a new terminal when done so they do not linger in history (`unset HISTFILE` for the session if you prefer).

**F7. Set the Anthropic key as a repo secret without ever showing it to Claude.** After the App creates the scratch repo (step C1a), run in your own terminal: `gh secret set ANTHROPIC_API_KEY --repo <org>/<scratch-repo>`. `gh` prompts for the value; paste it there and press Enter. Do not use `--body` (it lands in shell history), do not pipe it through a file in the repo. Use a key created for this spike with a spend limit of 5 USD in the Anthropic console, and keep the console usage page open to read spend. Also do the dummy-value test in Q2 first, so the real key is only used once the pipeline is proven.

**F8. Run the scripts and return redacted output.** The builder's scripts take care of printing only status codes, timings and ids. You run them, then paste the printed table back into the order thread. Read it once before pasting: if it contains anything that looks like `ghp_`, `ghs_`, `sk-ant-`, `-----BEGIN`, stop and tell me, do not paste.

**F9. Read the numbers only you can see.** (a) GitHub, Settings, Billing and plans, Actions minutes: minutes used before the first run and after the third, and the monthly allowance for your plan on private repos (free plans have historically had a few thousand Linux minutes per month and a multiplier for other runners; confirm the current figure on the page, do not trust this plan). (b) Anthropic console usage page: spend before and after each run. (c) After the spike: delete the scratch repo, uninstall and delete the App, delete `~/.loom-spike/app.pem`, revoke the Anthropic key. Post "guide complete" after F1 to F8 and "cleanup done" after F9c.

**Founder decisions needed during the spike:** whether Pro is available for a second pass; and the D8 view after seeing minutes consumed.

## What an agent may do safely

| Allowed | Not allowed |
|---|---|
| Write the template files, workflow YAML, shell and Node scripts, the report skeleton and the redaction filter | Read `~/.loom-spike/`, any `.pem`, `.env*`, the shell environment, or the output of `env`, `printenv`, `gh auth token` |
| Run scripts only against dummy values and mock servers (local stand-in server, a fake public key) to test the code paths and the redaction | Run any script with the real App key or the real Anthropic key. The founder runs those on their machine |
| Read redacted logs the founder pastes, after running S1 on them | Paste, store or commit unredacted logs; fetch tokens; call the GitHub API with real credentials |
| Compute cost and time statistics, draft the report and recommendation | Register an App, change account or billing settings, accept the terms for any service |
| Propose workflow permissions and `max-turns` or budget caps | Add dependencies or Actions without flagging them (see Files to touch) |

Scripts should sign the App JWT locally with the `.pem` and exchange it for a short-lived installation token held only in memory; they must never echo headers or `set -x`. Every script ends with the redaction filter (S1 patterns) over its own output.

## Measurement log template (3 runs minimum)

Fill from timestamps in the run API, not from memory. Use UTC. Do not fill with estimates; leave `n/m` (not measured) if absent.

| Field | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Date and time started (UTC) | | | |
| GitHub plan, repo visibility | | | |
| Create repo from template: request sent to repo browsable (s) | | | |
| Secret set: request to confirmation (s) | | | |
| Workflow start: dispatch to first job running (s) | | | |
| Agent job duration (s) | | | |
| Accept job duration (s) | | | |
| Complete run: dispatch to conclusion (s) | | | |
| Run conclusion, acceptance verdict | | | |
| Actions minutes consumed (API timing, billed, rounded) | | | |
| Minutes on billing page before and after (F9a) | | | |
| Agent-reported cost (units, USD as recorded) | | | |
| Anthropic console spend delta (F9b) | | | |
| Read-back lag: event to visible (s) | | | |
| Notes (retries, errors, rate limits) | | | |

Cost table: builder and planner model spend (estimated from token use, marked estimate), runs spend (3 or more runs), total, ceiling 8, headroom.

## Secret-scan step

- **S1 patterns** (in `99-secret-scan.sh`): `ghp_[A-Za-z0-9]{20,}`, `gh[ousr]_[A-Za-z0-9]{20,}`, `github_pat_`, `sk-ant-`, `sk-[A-Za-z0-9]{20,}`, `-----BEGIN [A-Z ]*PRIVATE KEY-----`, `Authorization: (Bearer|token)`, JWT shape `eyJ[A-Za-z0-9_-]{10,}\.eyJ`, and the literal dummy string `LOOM_SPIKE_DUMMY`.
- **S2 run**: `git grep -nIE '<patterns>'` over the working tree and all of `git log -p` on the branch, plus the same patterns over every file in `docs/spikes/logs/` before commit. Expected: zero hits, except the documented dummy string in test fixtures, which is allowed only in `docs/spikes/scripts/`.
- Also run `gitleaks detect` or `trufflehog` if the founder already has it installed (do not add it to the repo). Paste the output.
- Run S2 three times: after the build, after logs are added, after the report is written. Any hit stops the line: revoke the credential, then clean the history before any push.

## Cost estimate vs ceiling 8 (estimate, units approximate USD)

| Item | Units (estimate) |
|---|---|
| Plan (this file) | 0.8 |
| Build: template, workflow, 5 scripts, skeleton (up to 2 loop runs) | 1.8 |
| Support during founder runs: reading redacted logs, fixes | 0.6 |
| Spike runs on the founder's key: 3 runs at about 0.7 each, with a cap of 1.0 per run | 2.1 |
| Report, inspection, package | 1.0 |
| **Total** | **6.3** |
| Ceiling | 8 |
| Headroom | 1.7 |

Under the ceiling, so no re-scope is needed. One re-run adds about 0.7 and still fits (7.0); a third re-run or a loop beyond 2 iterations would breach, so stop and ask at 7.5. The run cost depends on the starter order's size: keep it tiny and cap with a turn limit. The model spend lands on the founder's key, and it counts in the spike total as G3 requires.

## WIP check

Per operations.yaml: totalInProgressOrders 3, plan station limit 2, open PRs per work center 2. The ledger shows no order `in-progress` (ord_000012 is `ready`, 004 and 006 to 009 are draft). In progress is 0 of 3, plan station 1 of 2 (this plan). Starting the build for 005 makes 1 of 3, plus 012 if started, 2 of 3. Within limits. Confirm open PR count for the planner and builder before opening a PR.

## Dependencies

`dependsOn: []` in the ledger, so none are blocked. Downstream: ord_000004 depends on this order and cannot be sliced until the report is accepted. D1, D2 and D9 are decided; ord_000011 and ord_000012 are unrelated.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| An installation token cannot create a repo in a personal account | Q1 becomes "partly": the flow needs a user-authorised step or the user clicks "Use this template", and QS-4 and the one-click promise change | C1c tests it first, and the report proposes the changed flow |
| App needs Administration or Workflows write, a big trust ask | Adoption friction, security review | Record the minimal set per step, recommend per-repo installation and a short-lived token |
| Free private-repo minutes are too few or change | D8 answer becomes "paid" or "public repo only" | Record real minutes, projection per month, flag GitHub can change pricing |
| Run longer than the 25-minute run budget | Misses QS-1 and the 60-minute target | Time every phase, find the share spent on install and cold start |
| Key leaks into logs, history or chat | Credential compromise | F5 deny rule, founder-only real-key steps, S1 and S2, spend-limited throwaway key, revoke at F9c |
| Agent edits its own acceptance test | Q5 false positive | Pinned test in a separate job, tamper run C5b |
| Prompt injection from starter-order text into shell steps | Untrusted shell input | Pass order text as a file or env var, never interpolate into `run:` |
| Cost overrun from retries | Ceiling breach | Per-run cap, stop at 7.5 |
| Founder time (App registration, billing pages) | Misses the 72 hour SLA | Clock starts at "guide complete" |
| Results from a single account on one day | Weak evidence | Three runs, record plan, date, region unknown flagged as a limit |

## Questions for the maintainer

1. Do you accept the scratch org plus one personal-account test, free plan first, as the test setup?
2. Should the starter order be a small static page with a named check, as D3 suggests? Confirm so the three-run timings are comparable.
3. Are you willing to use `anthropics/claude-code-action` in the scratch repo (flagged new dependency), or prefer a plain `claude -p` step?
4. Do you want a Pro pass for the minutes comparison, or free plan only?
5. Is the 5 USD key spend limit acceptable for the three runs plus one re-run?
6. The order file still says `status: quoted`; the ledger drives state. OK to leave the order file untouched?

## Report skeleton for `docs/spikes/loom-start-feasibility.md`

Copy exactly. Leave every field empty until measured. Do not fill with invented results.

```markdown
# Spike report: is the thin hosted first-value slice feasible (ord_000005)

**Order:** ord_000005. **Tests:** ADR-018 (D-007). **Date run:** . **Author:** . **Founder review:** .
**Setup:** account type , GitHub plan , repo visibility , App name , token types used .

## Summary
Recommendation for ADR-018: go | no-go | change. One paragraph, with the reason.

## Answers
| # | Question | Answer (yes, no, partly) | Evidence (link or redacted excerpt) |
|---|---|---|---|
| 1 | Repo from a template, exact App permissions | | |
| 2 | Key stored as repo secret, encrypted before reaching Loom's server | | |
| 3 | Workflow runs the agent on a starter order within the free private-repo allowance | | |
| 4 | Status and cost readable for the live meter | | |
| 5 | Acceptance test runs outside the agent's own step | | |

## Q1 details
Minimal permission table (permission, level, step that needs it). Personal account result. Organization result. Workaround if any.

## Q2 details
How the value was encrypted, what the stand-in server received, grep result, token needed by the browser.

## Q3 details
Workflow file reference, agent used, starter order, allowance seen, minutes consumed, monthly runs the allowance would support.

## Q4 details
Endpoints used, token scope, read-back lag, cost record format, cost cross-check.

## Q5 details
Job graph, pinned test method, tamper run result.

## Measurements
Measurement log (3 runs): the table from 005-plan.md, filled.

## Cost
Table: item, units, estimate or measured. Total against ceiling 8.

## Recommendation
Go, no-go or change, with the changes to ADR-018 and to QS-1 to QS-4 if any.

### Input to D8 (free or paid)
Minutes per first-value run, monthly allowance, what it implies for a free app and the Cloud boundary.

### Input to D9 (sequence)
Does the finding confirm that Loom Start follows M4, and what must M3 and M4 deliver (cost record format, test gate, ceiling halt).

## Limits of this spike
One account, one day, number of runs, anything not tested.

## Secret scan
Commands run, dates, output (zero findings required).

## Cleanup
App deleted, scratch repo deleted, key revoked, pem removed (founder confirmation).
```

## Ledger

Ledger line for ord_000005 set to `ready`: dependsOn is empty and the estimate (6.3) is under the ceiling (8). It is blocked on the founder guide, and the slaNote says so.
