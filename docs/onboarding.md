# Onboarding: eight gates, none skippable

Onboarding takes a person or team from "installed Loom" to "a factory taking paid orders". It is also how a factory is commissioned. Every layer is a gate that is gated, monitored and measured. Open the visual version first: [onboarding.html](onboarding.html).

The data lives in [factories/loom-core/policy/onboarding-gates.yaml](../factories/loom-core/policy/onboarding-gates.yaml). The page and this table come from it. Regenerate the page with `ruby scripts/build-onboarding-html.rb`.

```mermaid
flowchart LR
    G0["G0 Identity"] --> G1["G1 Environment"] --> G2["G2 Context"] --> G3["G3 Policy"] --> G4["G4 Economics"] --> G5["G5 First order"] --> G6["G6 Pilot batch"] --> G7["G7 Release"]
    G0 -.- IQ["Installation check"]
    G1 -.- IQ
    G2 -.- OQ["Operational check"]
    G5 -.- OQ
    G6 -.- PQ["Performance check"]
    G7 -.- REL["Released: In production"]
```

## Rules that apply everywhere

1. Every gate applies in every profile. A profile changes thresholds and depth, never whether a gate exists.
2. A gate passes only on recorded evidence. A claim without evidence does not pass.
3. Gates expire and re-run on triggers. Passing once is not passing forever.
4. A waiver is time-boxed to 14 days, needs a named approver who is not the requester, and is recorded as an event.
5. Five gates cannot be waived at all: G0, G3, G5, G6 and G7. The others allow a waiver for a narrow scope only.
6. Bypass attempts are blocked, logged and counted.

## The gates

| Gate | Question | Passes when | Cannot be waived |
|---|---|---|---|
| G0 Identity and access | Who is acting, in what role? | Verified identity, recorded role and level, agents on their own identities | Yes |
| G1 Environment | Is the tooling installed and safe? | `loom doctor` green, secret scan clean, sandbox set | Secret findings only |
| G2 Context | Does the factory know how we build? | A scored Context Pack above the profile threshold | Score shortfall may be waived |
| G3 Policy and harness | What may agents do, and who approves? | Default-deny policy in force, deny tests pass | Yes |
| G4 Economics | Will we know the cost before we accept? | A ceiling on every order, cost capture verified | Margin target only |
| G5 First order | Can a stranger check the outcome? | An executable acceptance test that fails before the work starts | Yes |
| G6 Pilot batch | Does the line produce accepted work at an acceptable cost? | Pilot orders pass with an independent inspector and a separate approver | Independence: yes. Yield: once |
| G7 Release and operate | Is it safe to take paid orders and recover them? | Release package with provenance, return path defined, all earlier gates current | Yes |

The three checks used to release regulated plants map onto the gates: installation is G0 and G1, operational is G2 to G5, performance is G6.

## Profiles

| Profile | For | Difference |
|---|---|---|
| Lite | Solo maker, domain expert | Lowest thresholds, 1 pilot order, GitHub login for identity |
| Studio | Small services firm, product studio, SaaS team | Adds tracker adapter, per-item ceilings, 3 pilot orders, roles from CODEOWNERS |
| Enterprise | Regulated or large delivery firm | Adds SSO, region and provider allowlists, 5 pilot orders, a named assessor, evidence bundle |

Thresholds are hypotheses until tested with real people.

## What is monitored and measured

Every gate records the evidence event that proves it passed, and the control tower shows:

- Conversion, so you see where people drop out.
- Time in gate, P50 and P90.
- First-try pass rate.
- Waivers requested and granted, which also lower the factory's readiness score.
- Blocked bypass attempts.
- Support questions asked per gate.

Gates re-run when context freshness expires (default 30 days), the policy changes, a new agent, model or adapter is added, a ceiling changes, first-pass yield drops below target for three orders in a row, or the spec has a major version change.

## What stops a bypass, honestly

Today there is no runtime, so "cannot be skipped" is only as strong as the controls around the repo. A repository admin can override GitHub rules, and several checks are manual attestation.

| Control available now | What it gives |
|---|---|
| GitHub ruleset on `main` with required checks and code-owner review, admins included | Blocks merging unverified work |
| CODEOWNERS covering `.claude/`, `CLAUDE.md`, `spec/` and policy files | A second person must approve guardrail changes |
| `.claude/settings.json` permissions | Limits what the agent may run |
| CI jobs | Validates schemas and files |
| Manual attestation recorded in the order ledger | Evidence, but bypassable |

The [readiness review](readiness/security-release-community.md) found settings that weaken these controls today, listed in the [founder guide](founder-guide.md). The per-gate "enforced today" and "with the runtime" columns are on the [visual page](onboarding.html).

Until the runtime exists, treat the gates as a checklist with evidence, not a lock.
