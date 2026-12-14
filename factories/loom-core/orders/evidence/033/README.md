# ord_000033 UI evidence

Captured 2026-12-14 from the isolated `codex/ord033-first-run-ux` worktree preview on localhost. Browser contexts were fresh and isolated. No real repository, credentials, external service, infrastructure, pull request, or code execution was used.

The app labels the Workbench run as a scripted example. For the post-delivery UI check, the browser automation clicked the sample plan and outcome approval controls to construct the required local view state. This verifies the interaction path only; it is not a human order approval or buyer signoff. The app itself states that no agent runs or code changes occur and that the example receipt is unsigned.

## Captures

| Evidence | What was checked | Result |
|---|---|---|
| [Entry page, mobile](01-entry-mobile.png) | Root route at 390×844 | Clear sample and factory setup actions; no horizontal overflow or browser errors. |
| [Entry page, desktop](02-entry-desktop.png) | Root route at 1280×800 | Same first-run content at desktop width. |
| [Keyboard focus, mobile](03-keyboard-primary-focus-mobile.png) | Tab from the page start | After the skip link and sign-in link, focus reaches “Walk through a sample change”; document width is 390px. |
| [Sample walkthrough, mobile](04-sample-walkthrough-mobile.png) | Click primary CTA | Navigates to `/workbench?factory=ready&view=l-req`; page identifies the transcript and requirements as scripted. |
| [Factory setup, mobile](07-factory-setup-mobile.png) | Click secondary CTA | Navigates to `/factory/setup`; screen discloses setup is example data and does not change repositories. |
| [Workbench home link, mobile](08-workbench-brand-home-mobile.png) | Accessible link “Loom home” | Link navigates to `/`; document width remains 390px. |
| [Approval gate, mobile](03-approval-gate-mobile.png) | Local scripted execution pause | Contract modification waits at an explicit approval decision and shows the risk and reason. |
| [Verification, mobile](04-verification-state-mobile.png) | Completed scripted gates after reviewing all three sample files | 8 simulated checks passed, human-review row approved in the demo, deployment evidence not evaluated; document width is 390px. |
| [Delivery ready, mobile](09-delivery-ready-mobile.png) | Before the sample outcome decision | Package labels its receipt unsigned and says no pull request is opened. |
| [Decisions after delivery, mobile](05-decisions-after-delivery-mobile.png) | Click sample “Approve outcome” then “See recorded decisions” | Context drawer opens, Decisions tab has `aria-selected=true`, decision rows are visible, and dialog count is 1; document width is 390px. |
| [Decisions after delivery, desktop](06-decisions-after-delivery-desktop.png) | Same state at 1280×800 | Decisions remain selected and visible in the context panel. |

`capture-metadata.json` records routes, viewports, measured widths, CTA destinations, and error observations. All captures report document and body widths equal to the viewport. No new dependency was added.

## Limits

These artifacts verify the UX path and layout only. Gate results and agent activity in the Workbench are scripted, deployment is not evaluated, the receipt is unsigned, and the UI automation’s clicks do not count as an actual human approval. The user provided explicit buyer signoff in chat on 2026-12-14 after the independent inspection accepted the deliverable. The feature PR was human-merged as PR #72; this follow-up PR records the formal ledger acceptance.
