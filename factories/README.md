# Factories

A **Factory Template** is a folder of plain files that defines one production line: what it makes, which stations the work flows through, who or what staffs each work center, which rules and gates apply, and what the work costs. Loom's runtime (not built yet) will read these files. Until then, humans and Claude Code follow them by convention.

## Folder convention

```
factories/<factory-id>/
  factory.yaml        # spec-conformant FactoryTemplate: stations, routing, work centers, catalog, commissioning checks
  operations.yaml     # proposed extensions: lifecycle state, WIP limits, economics, stop-the-line, catalog ceilings and SLAs
  context/            # Context Packs (markdown + frontmatter: owner, version, freshness, checklist)
  loops/              # Loop contracts (plan > act > critique > improve)
  meetings/           # Meeting templates
  policy/             # harness.yaml (permissions) and gates.yaml (verification gates)
  orders/             # Outcome Orders (one YAML per order) plus ledger.yaml for manual state
```

## Instantiate a factory

Manual procedure (until `loom init` exists):

1. Copy `factories/loom-core/` to `factories/<your-id>/` (or into `.loom/factory/` of a target repo).
2. Edit `factory.yaml` (id, stations, work centers, catalog) and `operations.yaml` (economics, WIP).
3. Rewrite the Context Packs for your product. Delete what you do not need.
4. Set `lifecycle.state: Commissioning` in operations.yaml and work through the three checks (installation, operational, performance).
5. Run a pilot batch (2 to 3 low-risk orders). Record yield and cost per accepted outcome.
6. Only then move to `In production` and accept paid orders.

## Lifecycle

Designed > Commissioning > Pilot batch > In production > Maintenance > Decommissioned.
Checks before paid orders: **installation** (files, tools, permissions exist), **operational** (the line runs end to end on a dry-run order), **performance** (pilot yield and cost meet targets).

## How loom-core maps onto the supply chain

| Supply-chain link | In loom-core |
|---|---|
| Plan | Weekly planning meeting; token budget set as capacity; orders ranked |
| Source | Approve models, tools, actions, dependencies (policy/harness.yaml allowlists) |
| Commission | Lifecycle checks in operations.yaml; commissioning-review meeting |
| Assemble | Stations Design and Build, run by spec-author and builder |
| Inspect | Station Inspect, run by inspector against the order's acceptance test, plus gates.yaml |
| Package | release-packager: changelog, version, provenance note |
| Store | Git tags, GitHub releases, `factories/` and `spec/` as the registry |
| Distribute | GitHub release, npm publish (later, human approved) |
| Sell | Outcome catalog entries (placeholder prices; open source, so internal units for now) |
| Deliver | Merged PR plus release notes; acceptance test re-run on main |
| Return | A rejected outcome reopens as a return order (GitHub issue labelled `order:returned`) |
| Service | Bug issues, warranty window per catalog entry |
| Retire | Deprecation RFCs for spec versions |

## Honest status

No runtime exists. Everything above is followed by convention with Claude Code, GitHub issues, PRs and Actions. See the "manual until runtime exists" list in `CLAUDE.md` and `factories/loom-core/factory.yaml`.
