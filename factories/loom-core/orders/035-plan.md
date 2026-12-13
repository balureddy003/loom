# Plan: ord_000035 — workbench reads a real factory (DRAFT)

Status: approved by the maintainer on 2026-12-12; ready, not started. It waits until WIP is below the limit (4 of 3 under the ord_000034 exception). Nothing is built. Figures are estimates.

## Context read
- `runtime/README.md`: the tower is a read-only, local-only HTTP API (`/api/v1/health`, `/api/v1/openapi`, `/api/v1/floor`) started with `npm run tower` on `127.0.0.1:4173`. A separate `--write` mode has POST routes and no UI; out of scope here.
- `loom-ui` workbench: all data is scripted; the header badge reads "Example data · scripted".
- Orders 033 and 034 (in progress) change the same front-door and shell files; this order should start after they land.

## Acceptance test restated
A user with a tower running sees real orders, ledger states and WIP on one workbench screen, labelled live and read-only. Without a tower nothing changes.

## Route
1. Read `runtime/src/api/server.ts` and `routes.ts` to learn the exact `/floor` shape and whether the server sends CORS headers. Do not edit `runtime/`.
2. Choose the cross-origin approach: (a) a read-only route handler in loom-ui that proxies GET `/api/v1/floor` to a loopback address from an allow-list, or (b) direct browser `fetch` if the tower already permits it. Prefer (a). Record the choice and reason.
3. Add a small typed client and a mapper from the floor JSON to the screen model, with fixtures (normal, empty, malformed) and tests using the existing built-in test runner.
4. Add a connection state (checking, live, unavailable) to the workbench store; show it in the header badge.
5. Build the Orders and WIP screen; label every other screen's data source.
6. Browser review at 390px and desktop: connected, disconnected, error; keyboard check.

## Estimate and ceiling
Estimate 4.0 placeholder units; ceiling 5.0; price 6.0. Actuals stay null until inspected. If the estimate passes 80% of the ceiling, stop and ask.

## Risks and open questions
- The tower's `/floor` shape may be larger or different from what a single screen needs; scope the screen to orders, states and WIP only.
- A proxy route widens what the Next.js server can reach; the allow-list must be loopback only, GET only.
- WIP: the factory is at 4 of 3 under a temporary exception; start only when below the limit.
- Dependency on 033/034: shared files (`shell.tsx`, store) are being edited in an uncommitted working tree.

## Not in scope
Writes, approvals, agent or model calls, repository reading, persistence, sign-in, replacing other scripted screens.
