# Surfaces: one core, many ways in

Loom's interfaces must be enterprise ready, work on web, mobile, through MCP and an API, feel elegant and simple, and be customizable. This note turns that into one design rule and a build order. It is a requirements and direction document. Nothing here is built except the visual prototype, and enterprise capabilities are requirements to design for, not claims.

**The rule: one core and one typed contract. Every surface is a thin client of that contract.** Nothing reads or writes Loom's files except the core.

## The picture

```mermaid
flowchart TB
    CORE["Core: plain-file state in git, spec schemas, validation, cost and gates"]
    CORE --> CONTRACT["Contract: local HTTP API (OpenAPI), MCP tools, events and webhooks, all derived from the spec schemas"]
    CONTRACT --> WEB["Web: control tower and forms (desktop first)"]
    CONTRACT --> MOB["Mobile: responsive web app first, native later"]
    CONTRACT --> CLI["CLI: loom commands"]
    CONTRACT --> MCP["MCP: agents such as Claude Code query and act on Loom"]
    CONTRACT --> API["API and SDKs: integrations"]
    CONTRACT --> NOTE["Notifications: chat and email"]
```

The visual prototype of the web surface is [prototype/control-tower.html](prototype/control-tower.html), built from the real `loom-core` files. Its design, and the digital twin behind it, are in [experience/factory-floor-twin.md](experience/factory-floor-twin.md).

## Surfaces, who they serve, and when

| Surface | Who | First deliverable | Phase |
|---|---|---|---|
| Web | Makers, managers, leaders, assurance | Control tower from the prototype, then create and edit | Local first (orders 003 and 007), hosted later with the first value journey |
| Mobile | Leaders and approvers on the move: see, approve, stop | The same web app, responsive, with approvals and stop-the-line | With the web surface. Native apps only on evidence of need |
| CLI | Developers | `loom validate`, `init`, `order new` and so on (orders 002 and 006) | Early |
| MCP | Agents: Claude Code and other MCP clients | Read tools first: list orders, show an order, cost report, context scores | Early. It is cheap and makes Loom usable by the agents that build it |
| API and SDKs | Platform teams, integrations | The same contract the web uses, versioned, with a published OpenAPI document | With the web surface |
| Notifications | Everyone | "Needs you" items pushed to chat and email | Later |

The MCP surface is the highest-leverage addition for dogfooding. An agent can ask Loom for the next order and its acceptance checks instead of reading files, and later record cost and move state, under the harness policy.

## What "enterprise ready" has to mean

Each is a requirement to design for from the start. None is delivered yet.

| Requirement | Design implication now |
|---|---|
| Single sign-on and roles | Identity comes from a standard provider. Roles and separation of duties are in the contract, not bolted on per screen |
| Audit and evidence | Every action through every surface is an event with an actor and an approval. See the [assurance brief](experience/05-assurance.md) |
| Data residency and model controls | Policy decides what leaves the perimeter. The surfaces only show it |
| Multi-tenancy and isolation | Reserved in the contract (tenant, workspace). Built with the hosted tier |
| Stable, versioned API | Semver on the contract, deprecation policy, rate limits, idempotent writes |
| Accessibility and language | WCAG 2.2 AA on every screen, keyboard first, text that can be translated |
| Reliability | Surfaces degrade to read-only when the core is unreachable |

## Elegant and simple

- Three nouns by default: order, context, cost. Everything else appears when asked.
- One primary action per screen, and always an answer to "what should I do now?".
- The same words and the same status colors on every surface.
- The mobile surface shows less, never something different. It is for deciding, not authoring.
- Empty states teach. Cost and acceptance status are always visible.

## Customizable

Customization follows the [five rings](adopt-extend-differentiate.md#the-customization-model-five-rings).

| Ring | Web and mobile | MCP and API |
|---|---|---|
| 1 Configure | Theme tokens, saved views, persona presets, which stages and thresholds show | Per-client scopes and defaults |
| 2 Compose | Templates and catalog items change what the forms offer | The same templates drive tool inputs |
| 3 Extend schema | Custom fields render automatically from their schema, with no UI code | Custom fields appear in the OpenAPI and tool schemas |
| 4 Plug in | Panels contributed as UI plugins | Custom MCP tools and webhooks |
| 5 Replace | Swap the shell or a component | Swap the transport or the store |

## Adopt, do not reinvent

Common choices, from general knowledge, to confirm per order: OpenAPI 3.1 generated from the existing JSON Schemas, since it aligns with JSON Schema 2020-12; the Model Context Protocol for agents; OpenID Connect for sign-in; W3C design tokens for theming; and a responsive web app, installable as a PWA, before any native mobile app. See [adopt-extend-differentiate.md](adopt-extend-differentiate.md).

## What this changes in the build

1. **Visual first, then contract first.** The prototype is done. The real control tower (order 003) is built on a thin local HTTP API, not by reading files in the browser, so the same data can serve mobile, MCP and integrations.
2. **A new order for a read-only MCP server** ([ord_000008](../factories/loom-core/orders/008-mcp-server-read-only.yaml)), after the control tower.
3. **Write tools later.** MCP write tools (record cost, move state) wait until the harness policy and approvals exist, because they let an agent change state.
4. See [build-path.md](build-path.md) for the revised order.

## Risks

- **Enterprise claims outrunning reality.** Say what is built. The enterprise list above is a requirement list.
- **MCP is a new attack surface.** Order and context text returned to an agent is untrusted input and could carry instructions. Tools must return data, never act on it, and write tools need explicit human approval.
- **Duplicated state reading.** Order 003 builds a reader before order 002 builds the shared package. Build the reader as a reusable module, and refactor when 002 lands.
- **Scope.** Six surfaces is a lot. Web, CLI and MCP-read come first. Mobile is the same web app. Native apps and notifications wait for evidence.

## Open decisions

1. **Mobile:** responsive web app first (recommended), or a native app. Native costs a second codebase.
2. **API style:** REST with OpenAPI (recommended), or GraphQL.
3. **First enterprise buyer:** which persona, regulated firm or large delivery firm, shapes the first enterprise requirements.
4. **MCP write tools:** whether and when an agent may change state, and under what approvals.
