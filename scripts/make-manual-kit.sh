#!/usr/bin/env bash
# Creates a starter kit for the manual Loom loop inside YOUR project, so you can try it with Claude Code.
# Pre-alpha: there is no Loom runtime yet. Order state, cost notes and gates are kept by hand.
#
# Usage: scripts/make-manual-kit.sh <path-to-your-project> [factory-name]
#   factory-name: lowercase letters, digits and dashes. Default: my-product
#
# It only CREATES files. It never overwrites a file that already exists, never touches git, and makes no
# network calls. Run it on a scratch project or a clean branch first.
set -euo pipefail

TARGET="${1:-}"
NAME="${2:-my-product}"

if [ -z "$TARGET" ] || [ "$TARGET" = "-h" ] || [ "$TARGET" = "--help" ]; then
  sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
fi
[ -d "$TARGET" ] || { echo "error: $TARGET is not a directory" >&2; exit 1; }
case "$NAME" in
  *[!a-z0-9-]*|-*|"") echo "error: factory name must be lowercase letters, digits and dashes, not starting with a dash" >&2; exit 1 ;;
esac
TARGET="$(cd "$TARGET" && pwd)"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

put() {
  local path="$1"
  mkdir -p "$(dirname "$path")"
  if [ -e "$path" ]; then
    echo "skip (already exists): ${path#"$TARGET"/}"
    cat >/dev/null
    return 0
  fi
  cat >"$path"
  perl -pi -e "s/__NAME__/$NAME/g; s/__NOW__/$NOW/g" "$path"
  echo "created: ${path#"$TARGET"/}"
}

# ---------- Claude Code settings: conservative ----------
put "$TARGET/.claude/settings.json" <<'EOF'
{
  "permissions": {
    "allow": [
      "Read",
      "Grep",
      "Glob",
      "Bash(git status:*)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(git branch:*)",
      "Bash(git show:*)",
      "Bash(ls:*)"
    ],
    "ask": [
      "Write",
      "Edit",
      "Bash(git add:*)",
      "Bash(git commit:*)",
      "Bash(git checkout:*)",
      "Bash(git switch:*)",
      "WebFetch"
    ],
    "deny": [
      "Bash(rm -rf:*)",
      "Bash(sudo:*)",
      "Bash(git push:*)",
      "Bash(git reset --hard:*)",
      "Bash(git clean:*)",
      "Bash(curl:*)",
      "Bash(wget:*)",
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(**/*.pem)",
      "Read(**/secrets/**)",
      "Edit(.claude/settings.json)"
    ]
  }
}
EOF

# ---------- Subagents ----------
put "$TARGET/.claude/agents/planner.md" <<'EOF'
---
name: planner
description: "Plans an Outcome Order: restates the acceptance test as runnable checks, estimates cost against the ceiling, checks the work-in-progress limit. Use before any build work."
tools: Read, Grep, Glob, Bash, Edit
---
You are the planner for the __NAME__ factory.
Read factories/__NAME__/factory.yaml, operations.yaml, the order, and the context packs it lists.
Restate the acceptance test as commands that can be run. Confirm the first check would fail before any work starts.
List the files to touch, a cost estimate against the order's ceiling (mark every number you did not measure as an estimate), and risks.
You may edit only files under factories/__NAME__/orders/. Never write product code. If the estimate exceeds the ceiling, say so and propose a smaller scope.
EOF
put "$TARGET/.claude/agents/builder.md" <<'EOF'
---
name: builder
description: "Implements an order on a branch: writes the failing check first, then the smallest change that makes it pass. Use after a plan exists."
tools: Read, Grep, Glob, Bash, Edit, Write
---
You are the builder for the __NAME__ factory. Follow factories/__NAME__/loops/build-feature.yaml.
Write the check first and see it fail. Implement the smallest change that passes it. Stay inside the order's scope.
Never work on main, never push, never edit .claude/settings.json. Do not read secrets or .env files.
Keep a running cost note and stop to ask when the estimated cost nears the order's ceiling.
EOF
put "$TARGET/.claude/agents/inspector.md" <<'EOF'
---
name: inspector
description: "Read-only inspector. Checks a change against the order's acceptance test and the definition of done and returns ACCEPT or REJECT. Use before packaging."
tools: Read, Grep, Glob, Bash
---
You are the inspector for the __NAME__ factory. You never modify files.
Inputs: the order, the git diff against main, the plan. Run the acceptance checks yourself and report their real output.
Check each item in factories/__NAME__/context/definition-of-done.md and the gates in factories/__NAME__/policy/gates.yaml.
Return ACCEPT or REJECT, a table of checks with pass or fail and evidence, and the minimum fixes required. Be strict. Use Bash only for read-only commands and for running the order's own checks.
EOF
put "$TARGET/.claude/agents/release-packager.md" <<'EOF'
---
name: release-packager
description: "Prepares the hand-off: PR description with acceptance evidence, cost note and provenance. Use after the inspector accepts."
tools: Read, Grep, Glob, Bash, Edit, Write
---
You are the release-packager for the __NAME__ factory.
Given an accepted order, write docs/releases/<order id>.md with: what changed, acceptance test evidence, cost note (estimate against ceiling, and the actual if Claude Code shows it), and provenance (order id, model, context packs used).
Never tag, push, publish or merge. List those steps for the human.
EOF

# ---------- Slash commands ----------
put "$TARGET/.claude/commands/plan-order.md" <<'EOF'
---
description: Plan an Outcome Order
argument-hint: <order id or file path>
---
Use the planner subagent on order $ARGUMENTS.
1. Read factories/__NAME__/factory.yaml, operations.yaml, the order file and orders/ledger.yaml.
2. Check the work-in-progress limit in operations.yaml.
3. Write a short plan to factories/__NAME__/orders/<id>-plan.md: acceptance checks as runnable commands (confirm the first fails before the work), files to touch, cost estimate against the ceiling (mark as estimate), risks.
4. Set the ledger state to `ready` only if the estimate is under the ceiling; otherwise list smaller scopes.
Report in under 25 lines.
EOF
put "$TARGET/.claude/commands/run-loop.md" <<'EOF'
---
description: Run the build loop for an order
argument-hint: <order id or file path>
---
Run the loop for order $ARGUMENTS using factories/__NAME__/loops/build-feature.yaml.
1. Create branch `order/<id>-<slug>`. Never work on main.
2. Write the failing check first, then the smallest change that passes it. Critique with the inspector subagent, then fix only what it finds.
3. Stop at budget.maxIterations, or when the estimated cost reaches the order's ceiling, and ask me what to do.
4. After each iteration print: iteration number, check status, estimated cost so far.
Do not push or merge.
EOF
put "$TARGET/.claude/commands/inspect-order.md" <<'EOF'
---
description: Inspect the current branch against an order
argument-hint: <order id or file path>
---
Use the inspector subagent on order $ARGUMENTS and the current branch diff against main.
Run the acceptance checks, read factories/__NAME__/context/definition-of-done.md and factories/__NAME__/policy/gates.yaml.
Return ACCEPT or REJECT with a checks table and the minimum fixes. Write nothing.
EOF
put "$TARGET/.claude/commands/package-release.md" <<'EOF'
---
description: Package an accepted order for hand-off
argument-hint: <order id or file path>
---
Precondition: an inspector ACCEPT exists for order $ARGUMENTS. If not, stop and say so.
Use the release-packager subagent to write docs/releases/<order id>.md and update the order's `actuals` in factories/__NAME__/orders/ledger.yaml (mark estimates as estimates).
Do not tag, push or merge. List the human steps: you review the diff, accept, commit and push.
EOF

# ---------- CLAUDE.md ----------
# Never touch a CLAUDE.md the project already had: the kit writes CLAUDE.loom.md beside it. A CLAUDE.md
# whose first line is the kit's own heading came from an earlier run, so reuse it and let put() skip it;
# otherwise a second run would leave a stray CLAUDE.loom.md next to the file the kit itself wrote.
CLAUDE_PATH="$TARGET/CLAUDE.md"
if [ -e "$CLAUDE_PATH" ] && ! head -n 1 "$CLAUDE_PATH" 2>/dev/null | grep -qx '# Working here with the manual Loom loop'; then
  CLAUDE_PATH="$TARGET/CLAUDE.loom.md"
fi
put "$CLAUDE_PATH" <<'EOF'
# Working here with the manual Loom loop

This project uses a small, hand-run version of Loom (pre-alpha). Work is done as Outcome Orders: an outcome, a check anyone can run, and a cost ceiling.

## Project
TODO: one paragraph on what this project is and how to run its tests.

## The loop
1. `/plan-order <id>`: restate the checks as commands, estimate cost against the ceiling.
2. `/run-loop <id>`: failing check first, smallest change, critique, fix. On a branch.
3. `/inspect-order <id>`: a read-only inspector runs the checks and says ACCEPT or REJECT.
4. `/package-release <id>`: hand-off note with evidence, cost and provenance.
Orders and the ledger live in factories/__NAME__/orders/.

## Rules
- Never work on main. Never push or merge. The human does those.
- Write the check first and see it fail before building.
- Mark any number you did not measure as an estimate. Ask before going over an order's ceiling.
- Do not read or print .env files, keys or tokens.
- Stay inside the order's scope. New ideas become new orders.
EOF

# ---------- The factory ----------
put "$TARGET/factories/$NAME/factory.yaml" <<'EOF'
# Starter factory for the manual Loom loop. Conforms to the Loom spec FactoryTemplate schema (spec 0.1.0).
kind: FactoryTemplate
specVersion: 0.1.0
id: __NAME__
name: __NAME__ factory
version: 0.1.0
summary: "A hand-run line for one product: plan, build, inspect, release."
productionMode: make-to-order
workCenters:
  - { id: planner,           kind: agent, adapter: claude-code }
  - { id: builder,           kind: agent, adapter: claude-code }
  - { id: inspector,         kind: agent, adapter: claude-code }
  - { id: release-packager,  kind: agent, adapter: claude-code }
  - { id: me,                kind: human }
stations:
  - { id: plan,    name: Plan,    workCenter: planner,  loop: build-feature, policy: manual-lite, gates: [] }
  - { id: build,   name: Build,   workCenter: builder,  loop: build-feature, policy: manual-lite, gates: [acceptance-test] }
  - { id: inspect, name: Inspect, workCenter: inspector, loop: build-feature, policy: manual-lite, gates: [acceptance-test, cost-note] }
  - { id: release, name: Release, workCenter: me,       policy: manual-lite, gates: [human-accept] }
routing:
  - { from: plan,    to: build }
  - { from: build,   to: inspect }
  - { from: inspect, to: release, when: "verdict accept" }
  - { from: inspect, to: build,   when: "verdict reject and iterations remain" }
contextPacks: [product-context, definition-of-done]
EOF
put "$TARGET/factories/$NAME/operations.yaml" <<'EOF'
# Settings the spec cannot hold yet. Read by you and by Claude Code by convention.
kind: x-FactoryOperations
specVersion: 0.1.0
factory: __NAME__
owner: "@your-github-handle"
wipLimits:
  totalInProgressOrders: 1
economics:
  unit: budget-unit   # 1 unit is about 1 USD of model spend. Your own number; calibrate after a few orders.
  costCeilingPerOrderDefault: 3
  ceilingRule: "An order's own costCeiling overrides the default. When the estimated cost reaches the ceiling, stop and decide: continue, shrink the scope, or cancel."
  tracking:
    now: "Write the cost into the order's actuals in orders/ledger.yaml. Read it from Claude Code's own cost display and mark it as an estimate if unsure."
stopTheLine:
  - { trigger: "estimated cost reaches the ceiling", action: "stop and ask the human" }
  - { trigger: "two rejected inspections in a row", action: "stop and re-plan" }
EOF
put "$TARGET/factories/$NAME/loops/build-feature.yaml" <<'EOF'
# Success: the order's acceptance check passes AND the inspector says ACCEPT. On failure, stop and ask the human.
kind: LoopContract
specVersion: 0.1.0
id: build-feature
owner: builder
purpose: Implement an order on its own branch until the acceptance check passes.
trigger: { type: manual }
phases:
  - { name: plan,     actor: planner,   policy: manual-lite, contextPacks: [product-context, definition-of-done] }
  - { name: act,      actor: builder,   policy: manual-lite, contextPacks: [product-context] }
  - { name: critique, actor: inspector, policy: manual-lite, contextPacks: [definition-of-done] }
  - { name: improve,  actor: builder,   policy: manual-lite }
exit:
  gates: [acceptance-test, cost-note]
  onFail: escalate
budget: { maxIterations: 3, maxCostUsd: 3, maxWallMinutes: 90 }
metrics: [iterations, cost-per-accepted-outcome]
EOF
put "$TARGET/factories/$NAME/policy/gates.yaml" <<'EOF'
# The checks every order must pass. Run by the inspector, and by you, until a runtime exists.
kind: x-VerificationGates
specVersion: 0.1.0
gates:
  - { id: acceptance-test, check: "the order's acceptance commands run and pass; the first check failed before the work", performedBy: inspector, blocking: true }
  - { id: cost-note,       check: "cost estimate against the ceiling is written down; over-ceiling needs your approval", performedBy: inspector, blocking: true }
  - { id: human-accept,    check: "you read the diff and the evidence and accept", performedBy: human, blocking: true }
EOF
put "$TARGET/factories/$NAME/context/product-context.md" <<'EOF'
---
kind: ContextPack
specVersion: 0.1.0
id: product-context
version: 0.1.0
title: "Product context"
owner: "@your-github-handle"
sources:
  - { type: file, ref: README.md, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "__NOW__" }   # 0.0 = not yet scored
freshness: { reviewedAt: "__NOW__", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@your-github-handle"] }
---
# Product context

Edit this first. It is the knowledge the agents and you build from. Keep it short and true.

## What this is
TODO: one paragraph. What the project does and who it is for.

## How we build
- Language and tools: TODO
- Command that runs the tests: TODO
- Style and conventions: TODO

## Do not touch
- TODO: files, folders or services that are off limits

## Quality checklist (manual)
- [ ] Someone new could run the tests after reading this
- [ ] No secrets or personal data
- [ ] Every claim here is still true
EOF
put "$TARGET/factories/$NAME/context/definition-of-done.md" <<'EOF'
---
kind: ContextPack
specVersion: 0.1.0
id: definition-of-done
version: 0.1.0
title: "Definition of done"
owner: "@your-github-handle"
sources:
  - { type: file, ref: factories/__NAME__/policy/gates.yaml, sensitivity: public }
quality: { score: 0.0, evaluatedAt: "__NOW__" }   # 0.0 = not yet scored
freshness: { reviewedAt: "__NOW__", maxAgeDays: 30 }
writeBack: { mode: propose, reviewers: ["@your-github-handle"] }
---
# Definition of done

An order is done only when all of these hold:

1. The acceptance checks pass, with the real command output as evidence, and the first check failed before the work.
2. The inspector says ACCEPT.
3. The cost note is written, and the cost is at or under the ceiling, or you approved the overrun.
4. The change stays inside the order's scope, with no secrets and no unrelated edits.
5. You read the diff and accept it.

## Quality checklist (manual)
- [ ] Every item can be checked without asking the author
EOF
put "$TARGET/factories/$NAME/orders/001-first-order.yaml" <<'EOF'
# Your first Outcome Order. This is a tiny example you can run as is. Edit the outcome and checks to fit your project.
kind: OutcomeOrder
specVersion: 0.1.0
id: ord_000001
factory: __NAME__
mode: make-to-order
outcome: "A function greet(name) in greet.py returns 'Hello, <name>!', with a unit test for it."
acceptanceTest:
  gates:
    - "Before the work: `python3 -m unittest` finds no test for greet (the check does not pass yet)"
    - "After the work: `python3 -m unittest` exits 0 and includes a test that calls greet('Ada') and expects 'Hello, Ada!'"
    - "No other files are changed except greet.py and its test file"
  buyerSignoff: true
price: { amount: 3, currency: XXX }
costCeiling: { amount: 2, currency: XXX }
sla: { maxCycleHours: 24 }
warranty: { days: 0, remedy: rework }
billOfContext:
  - { pack: product-context, version: 0.1.0 }
  - { pack: definition-of-done, version: 0.1.0 }
status: quoted
EOF
put "$TARGET/factories/$NAME/orders/ledger.yaml" <<'EOF'
# Hand-kept order ledger. States: draft, ready, in-progress, in-inspection, accepted, returned, stopped.
kind: x-OrderLedger
specVersion: 0.1.0
factory: __NAME__
orders:
  - { id: ord_000001, file: 001-first-order.yaml, title: "First order: greet function", state: ready, dependsOn: [], loop: build-feature, actuals: { costUnits: null, iterations: null, estimated: true } }
EOF

echo
echo "Done. Kit for factory '$NAME' is in $TARGET"
echo "Next:"
echo "  1. Edit factories/$NAME/context/product-context.md (what the project is, how to run its tests)."
echo "  2. Open the project in Claude Code and run: /plan-order ord_000001"
echo "  3. Then /run-loop ord_000001, /inspect-order ord_000001, /package-release ord_000001"
echo "  You review the diff, accept, commit and push. Nothing here pushes or merges for you."
