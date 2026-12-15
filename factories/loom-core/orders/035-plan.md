> Planning draft. Revalidate assumptions and obtain required approvals before starting.

# Plan for ord_000035: workbench reads a real factory

Status is draft in this sequence. Start after orders 033 and 034 are accepted and WIP is below the limit.

## Context read
- `runtime/README.md`: the tower is a read-only, local-only HTTP API (`/api/v1/health`, `/api/v1/openapi`, `/api/v1/floor`) started with `npm run tower` on `127.0.0.1:4173`. A separate `--write` mode has POST routes and no UI; out of scope here.
- `loom-ui` workbench: all data is scripted; the header badge reads "Example data · scripted".
- Order 033 is accepted. Recheck shared front-door and shell files after order 034 lands.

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
Estimate 4.0 placeholder units; ceiling 5.0; price 6.0. Actuals stay null until inspected. Stop if the order ceiling is exceeded.

## Risks and open questions
- The tower's `/floor` shape may be larger or different from what a single screen needs; scope the screen to orders, states and WIP only.
- A proxy route widens what the Next.js server can reach; the allow-list must be loopback only, GET only.
- Check current WIP against the limit before starting.
- Recheck shared navigation and store interfaces after 034 lands.

## Not in scope
Writes, approvals, agent or model calls, repository reading, persistence, sign-in, replacing other scripted screens.
