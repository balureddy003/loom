# Design lifecycle: visual first, end to end

In Loom, "design" is the whole lifecycle, not a screen-drawing step. Research, product requirements, architecture requirements and decisions, prototypes, build, verification, release and operation are all designed, and each produces a visual artifact first and prose second. This applies at every persona level in [the experience briefs](README.md).

**Rule: if it cannot be drawn, it is not understood yet.** Every lifecycle artifact opens with a picture a stakeholder can read in under a minute. Text supports the picture and does not replace it.

I read "ARD" as architecture requirements and decisions. The repo already uses ADRs for single decisions. Say if you meant something else.

## The chain

Every artifact traces to the one before it, with stable IDs:

`Research insight (R) → Requirement (P) → Architecture decision (A) → Prototype → Acceptance test (T) → Outcome Order (O) → Outcome metric`

A requirement with no insight behind it, or a decision with no requirement, or an order with no acceptance test, is a gap. The control tower can show these gaps as a coverage view.

## Stages and their visual artifacts

| Stage | Visual-first artifact | Opens with | Gate to leave the stage |
|---|---|---|---|
| Research | Evidence board and persona-level journey map | The journey map with pain points marked | Insights traced to real observations; sources and confidence marked. Simulated input labelled as such |
| Define (PRD) | Visual PRD | The problem and the storyboard of the target journey | Every requirement has an insight ID, a persona level and a measurable outcome |
| Architect (ARD) | Visual ARD | Context diagram, then containers, then state and data flow | Every decision has a requirement ID, alternatives, and a quality scenario it satisfies |
| Prototype | Clickable prototype and token set | The prototype itself | Tested with 5 people from the persona level; findings logged |
| Build | Live factory-floor view | Work in progress along the line | Experience criterion met alongside the acceptance test |
| Verify | Acceptance results with evidence | Pass or fail per check, with a screenshot or run link | Independent inspector accepts |
| Release | Release package summary | One page: what shipped, what it cost, what it traces to | Package carries provenance and trace IDs |
| Operate | Control tower and service queue | The stage ribbon with health | Outcome metrics reviewed against the PRD |

Each stage feeds the next and feeds back: operating data and returns return to Research as new evidence.

## Artifact standards

- **Diagrams live as text in git** (Mermaid, already used in the architecture doc) or as HTML in the repo, so they are reviewable and versioned. Binary design files are linked, not the source of truth.
- **One picture per claim.** A requirement with no picture or prototype reference is incomplete.
- **Same visual language everywhere.** Tokens and status colors from [ux.md](../ux.md), so research boards, PRDs and the product look related.
- **Short.** One screen for the picture, then supporting detail below it.
- **Marked confidence.** Every insight shows its source and how sure we are. Simulated reviews are labelled as inputs, not evidence.

Templates:

- [Research synthesis](../templates/research-synthesis.md)
- [Visual PRD](../templates/visual-prd.md)
- [Visual ARD](../templates/visual-ard.md)

Open-source tools that fit the standards (general knowledge, not verified in this pass): Mermaid for diagrams in git, Excalidraw or tldraw for sketches, Penpot for design files, Storybook for components.

## How it maps to Loom

- **Factory stations.** The `loom-core` line has one Design station today. Split it into Discover, Define, Architect and Prototype, with the gates above. The schema has no station-level gate fields beyond ids, so these live in the gates file until an RFC extends the spec.
- **Context Packs.** Research, PRD and ARD artifacts are Context Packs, versioned and scored. A Bill of Context lists the PRD and ARD an order depends on.
- **Outcome Orders.** An order carries the PRD requirement IDs it satisfies, so cost per accepted outcome can be read per requirement.
- **Definition of done.** Add: the visual artifact exists and is reviewed, trace IDs resolve, and the experience criterion passed in a test.
- **Meeting templates.** Design review, research synthesis and PRD review are meeting templates with required outputs and write-back into the artifacts.
- **Coverage view.** A control-tower panel showing requirements without insights, decisions without requirements, and orders without tests.

## What exists and what is missing

| Artifact | Status in the repo |
|---|---|
| Research | [community-blueprint.html](../community-blueprint.html) and [reviews](../reviews/synthesis.md). Public search and simulated reviewers; no interviews |
| Persona-level experience briefs | [Written](README.md) |
| Prototype | [ux-wireframes.html](../ux-wireframes.html), six screens, untested |
| PRD | Missing. None written yet |
| ARD | [architecture.md](../architecture.md) has diagrams and 10 ADRs. No requirement IDs or quality scenarios, so decisions do not yet trace to requirements |
| Trace IDs and coverage view | Missing |

## Next steps

1. Run the first interviews. Without them, Research is simulated.
2. Write the first PRD for the Lite-mode maker flow, using the template, with the maker brief as its source.
3. Add requirement IDs and quality scenarios to the architecture doc.
4. Extend the `loom-core` factory with the four design stations and gates.
5. Prototype the coverage view.
