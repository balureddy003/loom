# Loom Backlog

Prioritized backlog, grouped by epic, ready to turn into GitHub issues. IDs are stable; do not renumber.

- Priority: P0 = needed for the milestone to exit, P1 = important, P2 = nice or later.
- Size: S = under 1 day, M = 1-3 days, L = 3-8 days (for one person or one agent order with review).
- Milestones refer to `docs/roadmap.md` (M0 foundations ... M10 Cloud beta). Sizes and priorities are estimates [H].
- Suggested labels: `epic:<name>`, `P0|P1|P2`, `size:S|M|L`, `milestone:Mx`, plus `good-first-issue` where noted below.

## Spec

Open spec (Apache-2.0). Schemas, conformance, RFC process.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-001 | Spec repo layout, versioning and stability labels | Set up spec/, schema folder, semver and experimental/beta/stable labels | P0 | S | M1 |
| LOOM-002 | Outcome Order schema | Acceptance test, price, cost ceiling, warranty, state machine | P0 | M | M1 |
| LOOM-003 | Bill of Context schema | Lists data, components, models, tools, templates an order uses | P0 | M | M1 |
| LOOM-004 | Context Pack schema | Versioned standard work with score fields and changelog | P0 | M | M1 |
| LOOM-005 | Station, Gate and Factory schemas | Routing, who may run a step, gates, lifecycle states | P0 | L | M1 |
| LOOM-006 | Cost Record schema | Tokens, money and time per station, agent and order | P0 | M | M1 |
| LOOM-007 | `.loom/` file layout spec | Directory conventions, event log format, state files | P0 | M | M1 |
| LOOM-008 | Conformance test suite v0 | Fixtures plus a runner that any implementation can run | P1 | L | M1 |
| LOOM-009 | RFC template and shepherd workflow | Template, labels and automation for RFC PRs | P1 | S | M0 |
| LOOM-010 | Harness policy schema | Permissions, tool allowlists, stop-the-line limits | P1 | M | M5 |
| LOOM-011 | Reverse-flow objects (Return, Remediation, Retire) | Model returns, warranty reserve and retirement | P1 | L | M8 |
| LOOM-012 | Spec 1.0 stabilization review | Freeze stable objects and write migration notes | P1 | M | M8 |

## Runtime

Local-first TypeScript runtime. State as plain files.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-013 | Monorepo and build tooling | TypeScript workspace, lint, test, release scripts | P0 | M | M0 |
| LOOM-014 | State store over `.loom/` files | Read, write and lock plain-file state with validation | P0 | L | M2 |
| LOOM-015 | Append-only event log | Every state change recorded for audit and replay | P0 | M | M2 |
| LOOM-016 | Order state machine | Move orders through stations with guards | P0 | L | M3 |
| LOOM-017 | Station runner for agent steps | Invoke an agent (Claude Code first) with context and limits | P0 | L | M3 |
| LOOM-018 | Gate engine | Run test-command and human-approval gates, route to rework | P0 | L | M5 |
| LOOM-019 | Stop-the-line and cost ceiling enforcement | Halt an order when cost or quality limit breaks | P0 | M | M5 |
| LOOM-020 | Context Pack loader and Bill of Context resolver | Assemble inputs for each station from versioned packs | P1 | L | M3 |
| LOOM-021 | Provenance record and lot traceability | Seal each output with inputs, models and hashes | P1 | L | M8 |

## CLI

The `loom` command.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-022 | `loom init` and `loom validate` | Scaffold a factory and validate it against the spec | P0 | M | M2 |
| LOOM-023 | `loom order new|list|show` | Create and inspect Outcome Orders | P0 | M | M2 |
| LOOM-024 | `loom run` and `loom status` | Run an order and show station progress | P0 | M | M3 |
| LOOM-025 | `loom cost report` | Standard versus actual cost by stage, agent and order | P1 | M | M5 |
| LOOM-026 | `loom commission` command | Run the three qualification checks and a pilot batch | P1 | L | M6 |

## Adapters

Connectors to existing tools. Plugin SDK.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-027 | Adapter SDK and manifest format | Interface, capability declaration, spec-range declaration | P0 | L | M7 |
| LOOM-028 | GitHub adapter | Repos, PRs, issues and checks as stations and gates | P0 | L | M3 |
| LOOM-029 | Claude Code adapter | Run Claude Code as an agent with harness policy | P0 | L | M3 |
| LOOM-030 | Adapter conformance test kit | Shared tests every adapter must pass | P1 | M | M7 |
| LOOM-031 | Linear adapter | Sync issues to Outcome Orders and status back | P1 | M | M7 |
| LOOM-032 | Jira adapter | Sync issues to Outcome Orders and status back | P1 | M | M7 |
| LOOM-033 | CI/CD adapter (GitHub Actions) | Use CI results as gate evidence | P1 | M | M5 |

## Control tower UI

Local web view of the whole chain.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-034 | Control tower shell reading `.loom/` | Localhost web app, no server dependency | P1 | L | M6 |
| LOOM-035 | Orders and WIP board | Open orders, stations, queue and age | P1 | M | M6 |
| LOOM-036 | Spend versus ceiling panel | Live cost against ceilings and standard cost | P1 | M | M6 |

## Economics

Tokens and economics primitive.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-037 | Token ledger and price table | Per-model prices, versioned, used to cost every step | P0 | M | M5 |
| LOOM-038 | Standard cost and variance calculation | Quote versus actual with variance reasons | P1 | M | M5 |

## Outcome Orders

Order intake, acceptance and warranty.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-039 | Order intake from issue or form | Turn a request into a valid order with acceptance test | P0 | M | M3 |
| LOOM-040 | Acceptance test authoring helper | Guided creation of testable acceptance criteria | P1 | M | M5 |
| LOOM-041 | Warranty and remediation flow | Post-delivery defects become tracked orders with reserve | P2 | L | M8 |

## Commissioning

Factory lifecycle, templates, pilot batch.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-042 | `loom-core` factory definition | Define the factory that builds Loom, with real stations and gates | P0 | L | M3 |
| LOOM-043 | Factory Template format and 3 starter templates | Solo maker, small services firm, open-source project | P1 | L | M6 |
| LOOM-044 | Installation, operational and performance checks | The three qualification checks as runnable tests | P1 | L | M6 |

## Meetings

Meeting Templates primitive.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-045 | Meeting Template schema and runner | Agenda, inputs and outputs that create orders | P1 | M | M7 |
| LOOM-046 | Fireflies and Otter transcript ingest | Parse transcripts into decisions and candidate orders | P1 | M | M7 |

## Marketplace

Registry and distribution of templates and packs.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-047 | Git-based listing index | Repo of YAML listings, no service to run | P1 | S | M7 |
| LOOM-048 | Signing and provenance on install | Verify publisher and contents before install | P1 | L | M9 |
| LOOM-049 | Registry service and `loom install` | Search and install by name | P2 | L | M9 |

## Docs/Community

Docs, onboarding, community machinery.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-050 | Quickstart (under 15 minutes) | Measured with 5 people before v0.1 | P0 | M | M4 |
| LOOM-051 | Concept pages for the five primitives and the Outcome Order | One page and one example each | P0 | M | M4 |
| LOOM-052 | Good-first-issue seeding (10 issues) | Written with files, tests and mentor named | P0 | S | M1 |
| LOOM-053 | Discord or Matrix, Discussions and labels setup | Channels and triage rules | P1 | S | M0 |
| LOOM-054 | Security policy and private reporting | SECURITY.md, contact, disclosure timeline | P1 | S | M0 |
| LOOM-055 | `loom-core` public build log | Biweekly post with cost and yield numbers | P1 | S | M3 |

## Loom Cloud

Hosted tier for shared state only.

| ID | Title | Description | Priority | Size | Milestone |
|---|---|---|---|---|---|
| LOOM-056 | Cloud boundary rule and design-partner program | Publish what is never gated; recruit 5 partners | P1 | S | M6 |
| LOOM-057 | SSO and org model | SAML/OIDC, orgs and roles | P2 | L | M10 |
| LOOM-058 | Audit log export | Tamper-evident export of events across factories | P2 | L | M10 |
| LOOM-059 | Cost rollups across factories | Shared ledger view for teams and finance | P2 | L | M10 |
| LOOM-060 | Hosted runners | Run stations on managed workers with isolation | P2 | L | M10 |

## Good-first-issue candidates

Items that are small, well-bounded, and suitable for a first contribution once their prerequisites exist: Good-first-issue seeding, RFC template and shepherd workflow, Security policy, Discord/Matrix setup, Git-based listing index, plus new example factories, schema examples and error-message improvements filed as they arise.
