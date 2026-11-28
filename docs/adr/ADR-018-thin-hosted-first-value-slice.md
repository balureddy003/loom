# ADR-018: A thin hosted slice for the first value journey

**Status:** accepted 2026-11-28 by the founder, pending the feasibility spike [ord_000005](../../factories/loom-core/orders/005-spike-loom-start-feasibility.yaml). **Satisfies:** [PRD-001](../prd/PRD-001-first-value-journey.md). **Decision ID:** D-007 in the decisions index.

## The picture

```mermaid
flowchart LR
    U["New maker (browser)"] --> W["Loom Start: landing, signup, dashboard"]
    W --> A["Loom GitHub App"]
    A --> R["User's GitHub repo: .loom files, workflow"]
    U -. "own Anthropic key, encrypted in the browser" .-> R
    R --> X["GitHub Actions run: agent, acceptance test, cost record"]
    X --> R
    W -- "reads files and run status" --> R
```

Loom hosts only the web app and the GitHub App. The workspace is a repo in the user's own account. The run executes in that repo with the user's own model key. The dashboard reads the repo.

## Context

The first value journey needs web signup, a workspace, a run and a dashboard in the first hour. The architecture is local-first with plain files, and hosted Cloud was planned for later. Loom must not pay for every new user's model use, and a local install would break the 90-second signup target and lose non-developers.

## Options

| Option | Trade-off |
|---|---|
| a. Local web UI only | Fits local-first. Requires installing tools, so it misses the signup target and non-developers |
| b. Hosted app with Loom-funded runs | Smoothest. Loom pays for model use and hosted runners, with abuse exposure, and Cloud is pulled forward in full |
| **c. Thin hosted app, runs in the user's GitHub repo** | Meets the targets without Loom paying for model use. Files stay the truth. Needs a trusted GitHub App |

## Decision

Option c. Adopt-first: GitHub for identity, the repo, the runner and the secret store. Loom builds only the model objects and the onboarding experience.

## Quality scenarios

| ID | Scenario | Measure |
|---|---|---|
| QS-1 | A new user clicks Run | Run starts in a time that fits the 25-minute run budget |
| QS-2 | A user enters their model key | Loom's server never holds the key in plain text |
| QS-3 | A user leaves Loom | Their repo still holds all their files and runs without Loom |
| QS-4 | The GitHub App is installed | It can act only on the repo it created |

## Consequences

- A thin hosted slice arrives before full Cloud. SSO, audit retention, cost rollups and hosted runners stay later.
- The App needs permissions to create a repo, write files and workflows, and write secrets. That is a large trust ask, so scope each installation to one repo.
- Run speed and the free private-repo minute allowance depend on GitHub, which Loom does not control.
- The journey follows the v0.1 alpha. It needs cost records (M3), one test gate and one ceiling halt (M4), and a live cost meter built inside the journey. It does not wait for the rest of M5.

## Unverified assumptions, to test in the spike

1. Which App permissions repo creation from a template needs.
2. That the key can be encrypted in the browser to the repo's public key without Loom seeing it.
3. That a workflow can run the agent on a starter order within the free allowance, and how long it takes.
4. That status and cost can be read back reliably for the live meter.

## Risks

Running an agent on text a user wrote is safe enough when the user is the author, but the workflow must still avoid untrusted shell input. GitHub changes to Actions limits or pricing would change the economics. Verification: the spike.
