# Plan: ord_000034 — full factory prototype journey

## Context read

- `loom-ui/WORKBENCH.md`: the workbench has a deep but scripted journey; no repositories, agents, or gates are actually connected.
- `docs/ux-patterns.md`: make provenance, unknowns, action boundaries, and recovery visible at the decision point.
- `docs/readiness/product-experience.md` and `docs/reviews/ux-mock-panel-review.md`: panel reviews are simulated, not customer evidence.
- `factories/loom-core/operations.yaml`: total in-progress WIP limit is 3.
- `factories/loom-core/orders/ledger.yaml`: orders 031, 032, and 033 are currently in progress, filling all three slots.

## Acceptance test restated

Connect first entry and prototype-only identity, workspace and factory onboarding, factory commissioning, a human-governed outcome delivery, and operations/evolution into one understandable responsive session. Show each agent claim next to independent evidence, preserve failures, make approvals and demo-data status explicit, and keep state coherent across all screens.

## Route and implementation

Use a single factory home and persistent workspace identity as the navigation spine. Treat sign-in and account creation as a clearly labelled local demo identity only; do not collect real passwords, call an identity provider, or imply that accounts exist in Loom today. Reuse the current setup, commissioning, knowledge, lifecycle, economics, governance, and workbench panels where they fit, but remove duplicated competing entry paths and connect them through shared state and explicit next actions. Keep execution, integrations, telemetry, receipts, and all example facts labelled according to what is real versus scripted.

Deliver this as one bounded prototype journey: enter/create demo workspace → create or select factory → assess/configure/commission → submit an Outcome Order → review plan/approve → observe scripted execution → inspect independent evidence → accept example delivery → inspect operations → promote a finding into a traceable next requirement. A blocked commissioning or verification gate remains a valid end state with remediation, not a forced happy path.

## Estimate and WIP

Planning estimate: 12.0 placeholder units against a 15.0 unit ceiling. This estimate assumes reuse of current screens and no live auth, repository, model, CI, deployment, or telemetry integrations.

Current WIP was 3/3. The user explicitly said “proceed” after being told about the limit, so this order starts under a recorded exception; total WIP becomes 4/3. Do not start another order until the count returns below 3. Stop at the 15.0 unit ceiling and re-scope if the estimate is exceeded.

## Risks

- A local demo sign-in can be mistaken for production identity unless the prototype status is persistent and explicit.
- The two existing journeys use separate navigation and state models; joining them may expose persistence and route-state inconsistencies.
- Existing commissioning and verification outcomes are scripted, so screenshots prove interaction states only, not software-factory capability.
- The `/factory/setup` page rendered after a refresh, but its `Run discovery` control did not advance in the browser walkthrough even though a handler exists. Fix and capture this before claiming the unified factory setup works.
- The desired full journey may exceed the estimate if it requires splitting existing shells or redefining data models; stop and re-scope instead of crossing the cost ceiling.

## Iteration 1: implementation and narrative validation

Implemented local demo signup/sign-in, workspace onboarding, active workspace/factory identity in both shells, local persistence for the setup and workbench demo state, and a homepage that distinguishes workspace entry from the fixed walkthrough. No credentials, external services, repositories or infrastructure are used.

Validated manually at 390px with screenshots captured inline in the review session:

- Create local profile → workspace ready; the workspace and factory names appeared as entered.
- Sign out → sign in with the saved local profile → workspace ready.
- Setup discovery → 12 example facts (10 observed, 2 inferred) and 3 unknowns; reload restored this state.
- Profile and owner confirmation, foundation gates, provisioning, and commissioning were exercised. The sixth commissioning scenario blocked on a package mirror; the UI preserved the reason and offered an explicit policy v2 approval. Re-run passed all 9 scenarios and exposed evidence-backed capability grants. Human acceptance issued an unsigned example commissioning record with deployment limitations.
- Outcome order creation → plan with impact, gates and a 9-unit ceiling → plan approval → scripted execution → contract-test failure → bounded repair → independent evidence → human acceptance and unsigned example receipt. Recorded actuals were 2 person-days, 4.6 agent units and 2 repair loops.
- `npm run typecheck` and `git diff --check` pass. The dev server required a restart because stale Next.js chunks prevented setup interactions; after restart, discovery and commissioning controls worked.

## Iteration 2: close interaction gaps and validate handoff

Fixed the lifecycle stage control on narrow screens by allowing the nine stages to wrap into two rows; this removed the unreliable clipped horizontal hit targets. Added a direct continuation from the accepted Outcome Order to Operations, a query-driven Operations/Requirements/Evolution entry point, and local browser persistence for the workbench. The incident action now creates an incident-specific requirement for the database failover, including a 30-second recovery test and a p95-under-300-ms criterion. Once created, the incident action becomes an idempotent “Review requirement R2” link.

Validated in the browser with screenshots captured inline in the review session:

- At desktop width, Operations shows example service indicators and resolved incident INC-2037 with a direct requirement review action.
- At 390px, all nine lifecycle controls wrap and remain visible. Clicking Evolve opens findings; returning to Operate and clicking “Review requirement R2” opens Requirements.
- R2 displays the incident title as its source and both measurable acceptance criteria. The mobile document and body widths both remain 390px, with no horizontal overflow.
- Reloading the direct `?factory=ready&view=l-ops` route restored the persisted incident requirement and Operations view. A transient first paint briefly showed the initial control plane before hydration completed; added a visible restore status so the empty default dashboard is no longer presented during that interval.
- `npm run typecheck` and `git diff --check` pass after the interaction changes.

Still open: the old setup/order state and the newer workbench remain separate product state models. The continuation link is navigable, but the Operations feed and requirements are example workbench data, not records from the commissioned factory/order. The route `?factory=ready` clearly identifies setup as skipped. The acceptance test is therefore still incomplete; do not describe this as one connected commissioned factory. Keyboard/empty/loading/blocked/completed screenshots across every route remain outside this iteration, and cost actuals are unrecorded. Keep order in progress and do not start another order until WIP is below its limit.

## Iteration 3: expert-panel direction and front door

A simulated product strategy, first-run UX, and trust/governance panel reviewed the prototype against the competitor scan. All three found the same first-run problem: users meet several routes, workspace naming, factory terminology, and a nine-stage rail before they see why Loom is useful. They recommended leading with one example change and its proof, making setup and identity secondary, and keeping the core request, plan, evidence, cost, and operational follow-up on one record. This was a design synthesis, not real-user feedback.

Replaced the homepage's multi-choice factory-lifecycle pitch with a simpler entry screen: “A software change should come with proof,” a primary path into the existing sample change, a secondary path to draft a local change, a preview of the request/success check/review points/receipt, and explicit disclosure that the sample is scripted and does not modify code. Sign-in and factory exploration are secondary links. The page rendered cleanly in a desktop browser screenshot, and its sample link opened the expected requirements view. `git diff --check` passes. The project `npm run typecheck` command fails in the untracked `loom-ui/tests/rules.test.ts` on four TS5097 import-extension errors; no test files were added or changed in this iteration. Running `npx tsc --noEmit --allowImportingTsExtensions` succeeds, including the edited page.

Remaining: the sample change is still scripted; the user-draft, setup, commissioning, and workbench journeys still do not share one record. Workspace creation still asks for three names. The sample route still exposes the lifecycle rail immediately, and this iteration did not validate the redesigned home at mobile widths or with real users. Preserve the order as in progress and do not call the product differentiated or the acceptance test complete.

## Iteration 4: continue the first-run path beyond the homepage

After the user clarified they expected end-to-end changes, rechecked the path after the front door and found onboarding still treated setup and work as equal, disconnected destinations; the legacy work shell also exposed nine navigation links. Updated onboarding to lead with “What would you like to change?”, make draft creation primary, keep factory setup secondary, and show the scripted walkthrough as an optional example. Reworded the draft form around everyday questions, changed its action to “Save this draft,” and reduced the initial success-check fields to one. Grouped advanced areas under “More” in the legacy shell. In the workbench, the full lifecycle rail is now collapsed to the current step by default and can be expanded on demand.

Browser review confirmed the homepage sample action opens Requirements; “View all stages” reveals all nine stages; onboarding’s “Draft a change” opens the plain-language draft form; and the form renders with one check field and an explicit “requires factory setup” disclosure. Captured/reviewed the homepage and narrow in-app views; this pass did not measure a 390px viewport or complete a submitted draft. `git diff --check` passes and `npx tsc --noEmit --allowImportingTsExtensions` passes. The default `npm run typecheck` remains blocked by four TS5097 errors in the pre-existing untracked `loom-ui/tests/rules.test.ts`.

## Iteration 5: carry the accepted change into operations

Added a local-only handoff from the accepted legacy work item to the workbench. The continuation link carries its stable work ID; the workbench resolves the title, outcome, stage, and example receipt from this browser's saved factory state. Operations displays that same change context, the workbench header uses its title, and an incident-derived next requirement records the accepted change reference in its source. Requirements shows the connection while that journey is active. No data is transmitted and no scripted result is presented as live.

Stress-tested in the browser: opened accepted work item #0046 and followed its continuation link; Operations displayed the matching title, outcome, and receipt; reloaded and confirmed the context remained; followed the incident's existing requirement link and confirmed the incident source, measurable recovery criteria, and linked change were visible. Repeating the incident conversion is guarded in the reducer (one requirement remains, second attempt reports it already exists); its new requirement carries the accepted-change source. QA role testing showed requirement extraction, approval, and rejection disabled. At the 555px in-app viewport, the lifecycle controls wrap and remain reachable; the requirements table uses its own horizontal scroll area. Browser screenshots were reviewed inline for accepted evidence, Operations handoff, Requirements, and narrow layout.

Verification: production `npm run build` passed; `npx tsc --noEmit --allowImportingTsExtensions` and `git diff --check` passed; all 8 existing lifecycle-rule tests passed using Node's type-strip loader, and a direct reducer stress check passed for source reference, 30-second criterion, and duplicate guard. The standard `npm run typecheck` still reports the known TS5097 import-extension errors in the pre-existing untracked test file; the alternate typecheck and production build pass.

This closes the navigable, browser-local handoff, but does not merge the two demo state models. Setup/commissioning and the workbench factory remain separate, and Operations telemetry and incident data remain scripted. The connected route also depends on the same browser retaining the local demo work item. Do not describe this as production execution or a single canonical runtime record. Keep ord_000034 in progress; keyboard/focus and every empty/loading/blocked/completed screen were not exhaustively screenshot-tested in this pass, and no real-user study was run.

## Iteration 6: one canonical journey record

The independent design/state audit found two problems with iteration 5: the handoff copied a second summary from localStorage instead of reading the factory's canonical store, and it described any incident requirement as belonging to the open change. Reworked the handoff so the nested workbench consumes the root `StoreProvider`. It resolves the accepted item and current factory name/phase from the actual Loom state, and workbench-created incident or evolution follow-ups are appended to that accepted work item. The work item detail can show those sourced follow-ups and criteria. Requirements now displays a relationship only when that follow-up is stored on the selected item; unrelated pre-existing incident requirements remain clearly identified as existing.

The accepted-item link no longer uses `factory=ready`, so it does not silently prefill a separate commissioned factory. The workbench header and Operations handoff show the canonical factory and accepted delivery. The shared pointer stores only the selected work-item ID; it does not duplicate the record in workbench storage.

The UX reviewer assessed sign-up, first-run, setup, delivery, operations and disclosure. Their highest-priority findings were setup remains a multi-field commitment, drafts cannot progress until setup elsewhere, and example operations must not imply causal linkage to a delivery. This iteration fixes the false relationship and shared record. The next iteration reduces signup to a single workspace name and gives a blocked saved draft a direct setup-and-return path. Setup itself remains a multi-step, scripted commissioning journey.

Browser review at the current narrow in-app viewport showed the canonical factory name and commissioned phase with work item #0046 and its receipt. Following the existing INC-2037 requirement showed its true incident source and criteria, with no false delivery relation. The QA role still sees approvals disabled. The production build and alternate typecheck pass; 8 lifecycle tests pass through Node's TS loader; a reducer check passes source attribution, recovery criteria and duplicate rejection. `git diff --check` passes. Screenshots were captured inline in this review.

The user removed the original 15-unit ceiling. OutcomeOrder v0.1 requires a `costCeiling` field, so the order retains a 1,000,000-unit schema-compatible placeholder, explicitly non-operative for this work. At the end of iteration 6, total effort was estimated at 17.5 placeholder units over six iterations because no runtime UI cost ledger exists; estimate only, not measured actuals. Iteration 7 updates this estimate below.

Remaining gaps: operations incident/telemetry are scripted; the pre-existing failover incident is unrelated to the locale delivery, so the reviewer correctly rejected linking it as a causal follow-up. A fresh, user-created requirement can be linked explicitly. The commissioning and workbench lifecycle models still provide different domain views, though the accepted work, factory identity and follow-up now share the Loom store. The full keyboard/focus/empty/loading/blocked/completed screenshot matrix and real-user research were not completed. Keep the order in progress; do not label scripted integrations as live.

## Iteration 7: reduce signup and resume the saved draft

Signup now asks only for a workspace name; Loom supplies a clear default profile and factory name that can be changed later. The draft form explains that setup follows after saving. A blocked draft detail offers “Continue factory setup and return here”; the setup route validates the return path as a local `/work/<id>` URL and offers that draft after commissioning. This preserves the same stored work item across the setup detour without accepting arbitrary external redirects.

Browser outcome: signup shows one required field. Opening `/factory/setup?returnTo=%2Fwork%2F0046` in the existing commissioned demo displays the commissioned record and a “Return to your saved draft” link targeting `/work/0046`. The narrow viewport screenshot shows the setup labels and prototype disclaimer; setup remains a deliberately guided multi-step flow. `npx tsc --noEmit --allowImportingTsExtensions`, `npm run build`, and `git diff --check` pass. A stale Next dev server produced a React client manifest error during the first browser attempt; restarting the dev server resolved it. No real credentials or external services are used.

Updated estimate: 20.5 placeholder units across seven iterations (estimate, not measured; no runtime UI cost ledger). The former 15-unit ceiling remains removed at the user's request; the schema-required 1,000,000 value is a non-operative compatibility placeholder.

Remaining: real identity, repository/agent/CI/deployment/telemetry integrations and operations data are not implemented; setup and execution outcomes are examples/scripts. Not every route/state has a screenshot matrix, and no real-user study was run. Therefore this closes the signup-to-saved-draft continuation gaps found in the expert review, but it does not make Loom production-ready or prove world-class usability. Keep order in progress; do not start order 035 until WIP is under its limit.
