# Loom workbench (`/workbench`)

An adaptive three-region workbench, added beside the earlier eight-area prototype. Nothing in the earlier pages was replaced; it reuses the same tokens and UI atoms (`components/ui`). Run: `npm install && npm run dev`, open `/workbench`.

Everything is **example data with a scripted scenario**: no repository is read, no model or agent is called. Replies, plan, diff, gate results and the timeline are fixed. The interactions, permission checks, layout resolution and registry indirection are real code.

## Architecture decisions

| Decision | Where |
|---|---|
| Five state slices kept apart: workspace, preferences, domain, agent runtime, policy | `lib/wb/store.tsx` (state), `lib/wb/policy.ts` (policy) |
| Policy is the only authority. Every state change calls `decide(role, action)` first; the UI also hides actions, but hiding is never the guard | `guard()` in the store; `lib/wb/policy.ts` is a stand-in for a server service |
| Personalisation resolves four layers (organisation, factory, team, individual) and is then clamped by organisation locks | `resolveLayout()` |
| Views and panels are addressed by string id through a component registry; extensions contribute ids, never import the shell | `lib/wb/registry.ts`, `components/wb/register.tsx` |
| Extensions declare capabilities, permissions, version, config, regions and contributions; the organisation allow-list (not the extension) decides if they can be enabled | `ExtensionManifest`, `lib/wb/data.ts` |
| Extension components get `{ selection, config }` only, never the store | `ExtProps` |
| One work item, many views: the conversation, plan, evidence and selection live in the store, so switching tabs never loses them | `WorkspaceState` vs `DomainState` |
| Agent claims and system checks are different event kinds, labelled differently | `EventKind`, `ExecutionView` |

## Component contracts

`WbProvider` / `useWb()` (state + `act` + `can`), `ContextPanel` (adaptive tab order via `RELEVANT`), `InteractionBar` (six contextual actions, slash commands, `@agent`, attachments, voice when supported), `StatusPill` (icon + text + colour), `Prov` (observed / inferred / user-confirmed with source, age, confidence), `Drawer`, `Resizer`.

## Responsive behaviour

- Desktop (xl and up): navigation, canvas and context panel, both side panels resizable (pointer or arrow keys, clamped).
- Tablet (md to xl): icon rail; context panel is a drawer.
- Phone: navigation and context are drawers; an attention chip in the top bar surfaces approvals and reviews first.
- The active Workbench view is mirrored in the `wbView` URL parameter. Browser Back and Forward can restore view navigation, while the saved demo state restores the underlying journey after a reload.

## Remaining integration gaps

- No real analysis, planning, agent or gate execution. Claude Code is the only real executor in the Loom runtime, and nothing here calls it.
- Policy service, audit log, extension loading (sandboxing, signing), and the organisation-layer editor are not built.
- The map is hand-built; impact analysis is precomputed, not a graph query.
- Demo progress (work item, factory setup, knowledge and lifecycle views) persists in this browser's `localStorage` so the prototype can resume after reload. Workbench progress and the outer factory/work-item state use separate stores; the workbench keeps only a selected work-item ID when linking to an accepted item. This is best-effort local demo persistence, not runtime storage, multi-user sync, or a backup.
- No authentication, multi-user presence, notifications or real approvals routing.
- Deployment evidence has no station; it stays “Not evaluated” by design.
- Voice uses the browser's speech API only where available.
- Dependencies added: none beyond the earlier prototype's list.

## Checks run

The original 44-check browser run used an external script against an older navigation. The current repository includes a focused Workbench regression from a clean session. It checks that QA cannot create a plan by typing a command, that the ready package exposes the expected approval controls across all nine demo roles, and that CTO approval and attribution survive reload.

With the Loom UI dev server running and Playwright Chromium installed from the root workspace, run from the repository root:

```sh
LOOM_UI_URL=http://127.0.0.1:3000 node scripts/test/loom-ui-workbench.mjs
```

This exercises Workbench’s demo policy. The shared pilot uses a separate server-enforced reviewer invitation.
