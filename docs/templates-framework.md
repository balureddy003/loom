# A template-based framework, end to end

Loom is a framework of templates. Every part of a factory, and every surface that shows it, comes from a template that is validated, versioned, parameterized, composable and customizable. Instantiating a template gives you a working factory, and the web interface, API and MCP tools read that factory, so they need no code changes per factory.

This turns the existing idea (a Factory Template sits above the five primitives) into the rule for the whole product. It is a design direction. Today only part of it exists.

## The picture

```mermaid
flowchart LR
    REG["Template registry: git-based, versioned"] --> INST["Instantiate with parameters"]
    INST --> FAC["Factory: plain files in your repo"]
    FAC --> FLOOR["Interface: floor, forms and views rendered from the templates"]
    FAC --> API["API and MCP tools generated from the catalog and schemas"]
    FAC --> LIFE["Onboarding, gates and commissioning from the templates"]
    FLOOR --> FB["Use produces data: cost, yield, context score"]
    FB --> UP["Improve the template, publish a new version"]
    UP --> REG
```

## The templates, end to end

| Template | What it defines | Customized by | Status today |
|---|---|---|---|
| Factory Template | Stations, work centers, routing, WIP limits, economics, lifecycle, commissioning checks | Makers, platform teams | Schema exists. WIP, economics and lifecycle sit in an `x-` sidecar until an RFC adds them |
| Catalog and order templates | An outcome with its acceptance checks, cost ceiling, SLA, warranty and price | Makers, services firms | Only inside `factory.yaml`, with ceilings in the sidecar |
| Context Pack templates | The starting knowledge for a kind of project, with its quality checklist | Makers, staff engineers | Ad hoc, in the starter-kit script |
| Loop templates | Plan, act, critique, improve with budget and exit gates | Platform teams | Three loop contracts exist as files |
| Meeting templates | A ritual with context rules, allowed agents, required outputs and write-back | Managers | Schema and four examples exist |
| Policy packs | Harness permissions, approvals, separation of duties, data rules | Security, platform | Schema and one policy exist |
| Onboarding paths | The gates and thresholds per profile (Lite, Studio, Enterprise) | Founders, enterprises | [Defined as data](../factories/loom-core/policy/onboarding-gates.yaml), not a schema |
| View and interface templates | Floor layout, dashboards, persona presets, saved views, theme tokens | Everyone, no code | Not defined. The [prototype](prototype/control-tower.html) reads stations from the factory but hard-codes the layout and words |
| Surface templates | Which API routes and MCP tools a factory exposes, generated from its catalog and schemas | Platform teams | Not defined |
| Document templates | Research synthesis, PRD, ARD | Product, design | [Exist](templates/) |
| Journey templates | A guided path such as the first value journey | Product | Specified in [PRD-001](prd/PRD-001-first-value-journey.md) |

## What every template contains

- **Manifest:** name, kind, version, summary, required spec version.
- **Parameters:** typed, with defaults and descriptions. Instantiating asks only for these.
- **Extends:** a base template, with overrides to parameters, stations, catalog items or views. The base stays unchanged.
- **Body:** the objects and files it creates, each validated against the spec schemas.
- **Tests:** a fixture that instantiates it and validates the result, with a preview of the interface it produces.
- **Compatibility:** the spec and runtime versions it works with.

## Lifecycle of a template

Author, then validate, then publish a version, then instantiate, then use. Upgrades are proposed as a diff against your customizations, so nothing is overwritten. Use produces data, and that data improves the template. Templates are plain files in git, so a registry is initially a repository. Signing and a marketplace come later, when there is demand.

## Interfaces rendered from templates

- The factory floor draws stations, workers, limits and gates from the Factory Template. Swapping the template changes the floor.
- Order and context forms are generated from the catalog item and the schema, so a custom field needs no UI code.
- Views, persona presets and themes come from view templates. Saved views are templates too.
- API routes and MCP tools are generated from the catalog and schemas, so a new factory is reachable from every surface the moment it exists.
- The first value journey picks its Context Pack and order from templates: "Personal project", "Small service" and "Open source" are Context Pack templates.

## Customization

The [five rings](adopt-extend-differentiate.md#the-customization-model-five-rings) become template operations. Configure means set parameters. Compose means extend and combine templates. Extend the schema means add namespaced fields in a template. Plug in means a template can reference an adapter or a panel. Replace means swap a template for another that satisfies the same contract.

## Adopt, do not reinvent

Use JSON Schema for manifests, parameters and validation. Use schema-driven forms for generated UI. Copy the pattern of a mature scaffolder such as [Backstage's](https://www.npmjs.com/package/@backstage/plugin-scaffolder): templates that take parameters and run a workflow. Use a standard templating engine for file generation, and an overlay idea like Helm or Kustomize for extends. The last two are common choices from general knowledge, to confirm when the order is planned.

## First-party templates to ship

1. `manual-lite`: today's starter kit, as a real template.
2. `web-product-studio`: the one template a simulated reviewer said would earn a pilot.
3. `saas-product-line`: customer customizations sold as priced outcomes.
4. Later, one per company function, proven on our own company first, per the [company OS note](company-os.md).

## What this changes in the build

- A new draft order, [ord_000009](../factories/loom-core/orders/009-template-framework-v0.yaml), defines the manifest schema, validation, instantiation, extends and the first three templates.
- `loom init` (order 006) instantiates templates instead of writing fixed files, so order 006 now depends on 009.
- Order 003 reads its stations from the template. A view template defines the floor layout, so it no longer hard-codes it.
- The starter-kit script becomes the first template, then retires.
- The `x-` sidecars (operations, ledger, gates, onboarding) become real parts of template schemas through an RFC.

## Risks

- **Template sprawl.** Many templates with small differences. Keep a small first-party set, and require a conformance test.
- **Over-parameterization.** A template with forty parameters is a program. Cap parameters and push the rest into extends.
- **Breaking upgrades.** Semantic versions on templates, and upgrades as diffs over local changes.
- **Hidden complexity.** Generated interfaces must stay simple. Three nouns by default.
- **Schema debt.** The template manifest depends on the unresolved extension convention. Decide that RFC first.

## Open decisions

1. Instantiation tool: build on an existing scaffolder, or a small purpose-built one.
2. Where the registry lives first: a repo of templates, as the roadmap's `loom-templates` suggests.
3. Whether view and surface templates are separate kinds or sections of the Factory Template.
4. Template signing, and when.
