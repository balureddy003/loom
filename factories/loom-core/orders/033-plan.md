# Plan: ord_000033 — first-run generative UX

## Context read

- `loom-ui/WORKBENCH.md`: the Workbench uses a scripted scenario; it does not read repositories or call a model.
- `docs/ux-patterns.md`: keep one primary next step, state limitations where the decision is made, and make evidence visible.
- `docs/readiness/product-experience.md` and `docs/reviews/ux-mock-panel-review.md`: persona reviews are simulated, not real user research.
- `factories/loom-core/operations.yaml`: total in-progress WIP limit is 3.
- `factories/loom-core/orders/ledger.yaml`: orders 031 and 032 are in progress; starting 033 fills the third slot.
- Context packs: product-context, engineering-conventions, definition-of-done (all version 0.1.0).

## Acceptance test restated

Give a new user two clear paths from the root page: a guided scripted Workbench walkthrough and factory setup. Make the Workbench brand a clear route home. Verify the delivery decision action opens the Decisions context panel at phone width and remains coherent on desktop. Keep the first-run page operable at 390px without horizontal overflow and capture both requested states.

## Route and implementation

Update only the root first-run page and the Workbench brand link. Reuse the existing sample Workbench route (`/workbench?factory=ready&view=l-req`) and setup route (`/factory/setup`). The approved-delivery decision link already opens the context drawer and selects Decisions in `components/wb/view-delivery.tsx`; verify it without changing adjacent flow. No dependencies, spec/policy changes, or external service connections.

## Estimate and WIP

Estimate: 2.5 placeholder units against a 3.0 unit ceiling. This revises the prior 2.0-unit estimate to include the mainline port and evidence capture. Estimate only; actual model/API spend is not measured here. WIP is 2/3 before ord_000033 starts and 3/3 after. Do not start another order until WIP falls below 3.

## Risks

- A prominent sample CTA could imply real execution unless the scripted-data disclosure stays visible.
- Factory setup should remain reachable on phone layouts, not only in a desktop navigation row.
- The approved-delivery decisions state needs a reviewable fixture or actual local UI flow; do not claim it is verified from source inspection alone.

## Iteration 1: mainline first-run entry

Changed the root page's primary action to open the existing scripted requirements walkthrough and added factory setup as the secondary action. Reframed the hero and example card around a sample customer API change, while preserving the disclosures that no repository is connected and no AI run or code change occurs. Added the explicit accessible name “Loom home” to the Workbench brand link. The existing delivery decision action already opens the context drawer and selects Decisions; it remains unchanged pending browser review.

## Iteration 2: exercise and capture the paths

Manual browser review used isolated local preview sessions. The root CTA opened the scripted Requirements walkthrough; the factory setup CTA opened `/factory/setup`; the Workbench link named “Loom home” returned to `/`. At 390px, the first-run page has 390px document/body width and keyboard Tab reaches the sample CTA. At 1280px the entry page has 1280px document/body width.

To reach the post-delivery decisions state, the browser walkthrough used the sample `customer-api` analysis, created and approved the fixed example plan, clicked the sample approval control at the scripted contract gate, let the simulated run finish, marked each of the three sample changed files reviewed, and ran the scripted verification. Verification showed 8 simulated checks passed, human review approved in the demo, and optional deployment evidence not evaluated. The sample outcome control then opened Delivery; clicking “See recorded decisions” opened the context drawer with Decisions selected. This was browser path verification only. The tool-driven sample clicks are not a human approval or buyer signoff, and no code or repository was changed by the demo.

Saved screenshots and route/viewport/error metadata in [evidence/033](evidence/033/README.md). All captures report no horizontal overflow and no browser errors. The acceptance evidence for the prototype paths is now reviewable; run factory validation and the UI production build, then request independent inspection. Actual spend is still an estimate and must remain within the 3-unit ceiling. Do not start another order while WIP is 3/3.

## Local gates

- `npm run loom -- validate /Users/balu/.codex/worktrees/ord033/loom/factories/loom-core`: pass, 47 instances checked, 5 `x-` records skipped, 0 failures. The local validator ignores one extension record without a `kind` field; the schema-backed OutcomeOrder and context packs passed.
- `npm run build` in `loom-ui`: pass; Next reports its existing multiple-lockfile workspace-root warning.
- `git diff --check`: pass.
- Evidence README relative links: pass; all 11 PNG files are present. Manual browser matrix includes 390px and 1280px views, CTA destinations, first keyboard focus, and the simulated post-delivery Decisions panel.
- No dependency or protected-path changes. No automated tests were added or run for this order.

The demo approval clicks are not buyer signoff. The buyer provided explicit signoff in chat on 2026-12-14 after reviewing the inspected deliverable. The PR is ready for human merge. Keep the ledger state at `in-inspection` until the human merge is complete; WIP remains 3/3, so do not start another order before the merge and WIP recheck.
