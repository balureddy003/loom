# Visual ARD: <system or decision area>

Architecture requirements and decisions. **ID:** ARD-<n> **Owner:** <role> **Status:** draft | reviewed | accepted

## The picture (first screen)

Context diagram first: the system, its users and the outside systems it touches. Then a container diagram. Use Mermaid so it is reviewable in git.

```mermaid
flowchart TB
    U[User] --> S[System]
    S --> X[External system]
```

## Architecture requirements

Requirements that shape the design, traced to the PRD.

| ID | Requirement | PRD | Quality attribute |
|---|---|---|---|
| AR-001 | | P-001 | performance, security, availability, cost or customizability |

## Quality scenarios

Each requirement gets a testable scenario: source, stimulus, environment, response, measure.

| ID | Scenario | Measure |
|---|---|---|
| QS-001 | | |

## Decisions

One block per decision. Keep the diagram that shows its effect.

### A-001: <decision>

- **Status:** proposed | accepted | superseded
- **Satisfies:** AR-001, QS-001
- **Context:** why a decision is needed
- **Options:** at least two, with the trade-offs
- **Decision and rationale:** what and why
- **Adopt, extend or build:** apply the rule in [adopt-extend-differentiate.md](../adopt-extend-differentiate.md). If building, which of the six model objects is it?
- **Consequences:** what gets easier and harder

## State and data flow

State machines and data flow for the parts that carry risk, as diagrams.

## Risks and open questions

## Verification

Which gates, tests or spikes confirm the decision held.
