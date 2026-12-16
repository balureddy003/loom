# Order 034 journey evidence

These screenshots come from a fresh, local browser context against the production build of the prototype. The script exercises demo controls with scripted data. Its clicks do not constitute buyer signoff or real commissioning, execution, verification, or delivery.

The captures use 390 × 844 and 1280 × 800 viewports. Each capture checks document and body width against the viewport. The script checks the empty Conversation prompt and action, browser errors, keyboard access to plan approval, and Back, Forward, and reload after promoting a finding. See [capture metadata](journey-metadata.json).

| Capture | View |
| --- | --- |
| [journey-01-home-mobile.png](journey-01-home-mobile.png) | Landing page and sample journey entry |
| [journey-02-keyboard-focus.png](journey-02-keyboard-focus.png) | Keyboard focus on the sample action |
| [journey-03-home-desktop.png](journey-03-home-desktop.png) | Desktop landing page |
| [journey-03b-empty-conversation-mobile.png](journey-03b-empty-conversation-mobile.png) | Empty Conversation before any user request, with the initial prompt and repository action |
| [journey-04-signup-mobile.png](journey-04-signup-mobile.png) | Local demo workspace creation |
| [journey-05-workspace-mobile.png](journey-05-workspace-mobile.png) | Workspace home and draft action |
| [journey-06-signin-mobile.png](journey-06-signin-mobile.png) | Local sign-in screen |
| [journey-07-draft-mobile.png](journey-07-draft-mobile.png) | Saved-change draft before setup |
| [journey-08-discovery-loading-mobile.png](journey-08-discovery-loading-mobile.png) | Discovery loading state |
| [journey-09-architecture-mobile.png](journey-09-architecture-mobile.png) | Architecture choices and example risks |
| [journey-10-knowledge-mobile.png](journey-10-knowledge-mobile.png) | Knowledge sources and unknowns |
| [journey-11-commission-blocked-mobile.png](journey-11-commission-blocked-mobile.png) | Commissioning blocked pending a policy decision |
| [journey-12-commission-blocked-desktop.png](journey-12-commission-blocked-desktop.png) | Desktop commissioning block |
| [journey-13-commissioned-mobile.png](journey-13-commissioned-mobile.png) | Commissioned factory and saved-draft return |
| [journey-14-plan-approval-mobile.png](journey-14-plan-approval-mobile.png) | Plan approval before execution |
| [journey-14b-plan-keyboard-mobile.png](journey-14b-plan-keyboard-mobile.png) | Keyboard focus on plan approval |
| [journey-15-execution-running-mobile.png](journey-15-execution-running-mobile.png) | Scripted execution running |
| [journey-16-verification-failed-mobile.png](journey-16-verification-failed-mobile.png) | Failed verification and retained evidence |
| [journey-17-independent-review-mobile.png](journey-17-independent-review-mobile.png) | Independent review example after repair |
| [journey-18-receipt-mobile.png](journey-18-receipt-mobile.png) | Example acceptance receipt |
| [journey-19-operations-mobile.png](journey-19-operations-mobile.png) | Operations and linked change |
| [journey-20-promoted-mobile.png](journey-20-promoted-mobile.png) | Finding promoted into a requirement |
| [journey-21-requirement-mobile.png](journey-21-requirement-mobile.png) | Requirement with source and acceptance criteria |
| [journey-22-requirement-desktop.png](journey-22-requirement-desktop.png) | Desktop linked requirement |

## Reproduce

From the repository root, install the existing dependencies in the root and `loom-ui`, build the UI, and start it locally in a separate terminal.

```sh
npm ci
npm --prefix loom-ui ci
npm --prefix loom-ui run build
npm --prefix loom-ui run start -- --hostname 127.0.0.1 --port 3104
```

Then run the capture script in another terminal. Playwright needs an installed Chromium browser. Set `LOOM_UI_CHROMIUM_PATH` to an existing Chromium executable when using one. The evidence directory can be redirected with `LOOM_UI_EVIDENCE_DIR`.

```sh
LOOM_UI_URL=http://127.0.0.1:3104 node scripts/test/loom-ui-factory-journey.mjs
```

The default output location is this directory. Use a temporary output directory to preserve the checked-in captures. The review covers representative states and the scripted journey, with no real-user usability study.
