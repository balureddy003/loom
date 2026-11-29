# Readiness synthesis: can a founder start building?

Updated 2026-11-29, after the 0.1.1 release, the real Claude Code hook probes, and a cold first-order walk-through. The four original reviews are still linked below; this page now answers the founder's question directly.

## Verdict

**Ready to start, with conditions.** A technical founder with Node 22.12+, git, and a logged-in Claude Code CLI can install `loom-factory`, make a factory, file one small order, run it through a real Claude Code session, see the test gate pass, inspect the result, and accept it with a receipt. That path was run end to end on 2026-11-29: one real order, a test that failed before the work, `hello.html` written by the agent, `npm test` passed, 0.3 estimated units, accepted.

It is **not** ready for unsupervised production work, a non-technical founder, a multi-file feature without a human in the loop, or public launch. The runtime is a pre-alpha technical preview: one local executor, one template, no shell in the build phase, no login or multi-user mode, no container sandbox, and a self-declared receipt.

## What changed since the first review

- The local runtime shipped: CLI, engine, Claude Code harness, reader/API, read-only factory floor, and MCP. The npm package is [`loom-factory@0.1.1`](https://www.npmjs.com/package/loom-factory).
- The full repository suite passes (3 of 3 suite scripts) and the runtime suite passes (299 tests, typecheck and lint included) on this branch.
- Real Claude Code runs have passed on tiny orders, including one with a failing 11-test file where the engine's gate, not the agent's claim, established the pass.
- Real Claude Code probes of the published 0.1.1 hook blocked reads of `.env`, writes outside the repo, writes to policy and `.git`, and writes during critique.
- `loom serve` works from the installed package and served a real accepted order over HTTP 200.
- The cold first-order walk-through found and fixed four onboarding traps: a stub run accepting the same order the founder then wanted to build for real; `git diff` showing nothing for new files; a false promise that an accepted order could be returned; and an unclear error when running an already-accepted order.
- The published 0.1.1 artifact predates the cold-start warning and state-message fixes now on `main`. A packed 0.1.2 tarball has been installed and exercised; publishing it is the remaining packaging step.

The detailed evidence is in [founder-ready.md](founder-ready.md).

## Conditions that still matter

1. **Start small.** The verified first order is one file and one test. There is no evidence yet for a multi-file feature, a long run, or several improve iterations. Do not promise a client delivery from it.
2. **The build phase has no shell.** `act` can read, edit and write files, but cannot run a build or test command. The engine runs the configured test gate after act/improve. Tasks that need installs, generators, migrations or interactive commands still need a human.
3. **The harness is a policy, not a sandbox.** It checks tool calls and has been probed against real Claude Code, but it is not a container. Shell is off in every phase; treat the harness as a safety net.
4. **The receipt is self-declared.** It records who accepted, the outcome, the acceptance checks, the gates and the estimated cost, but there is no signature, login or independent verification.
5. **The product surface is narrow.** One executor, one template, local only, no browser forms for orders, no multi-user, no hosted service, Windows untested.
6. **The docs had drifted.** `CLAUDE.md`, the founder guide, the MVP status and this synthesis had stale claims from before the runtime existed. They are corrected as of this date; keep them current when the runtime changes.
7. **Research is still simulated.** The product reviews are not buyer evidence. The first 12 interviews are still the founder's job.
8. **The repo is public but unannounced.** Keep the hardening checklist and the `@claude` workflow off until the launch conditions are met.

## What the founder should do next

1. Run the first real order in [quickstart.md](../quickstart.md): a test that fails before the work, the real `claude-code` executor, then inspect and accept. Use a throwaway folder for the stub demo, never the order you intend to build.
2. Run one low-risk `loom-core` order by hand, with a human reviewer, and record the cost and friction in `operations.yaml`.
3. Keep the research track running: 12 interviews, PRD-001, then RFC-1.
4. Before widening use: publish 0.1.2, run a multi-file real order, and add the missing login/signature and sandbox work only when the evidence justifies it.

## First review (2026-11-28, before the runtime)

Five reviewers assessed the repo. Four wrote readiness reports and one designed the GitHub Project system. Their findings were from reading files and light checks; the remote had no commits yet.

| Report | Verdict | Lowest scores (of 5) |
|---|---|---|
| [Dogfood](dogfood.md) | Conditional go | Runnable end to end 2, cost and WIP tracking 2, automation 2, inspector independence 2 |
| [Spec and architecture](spec-architecture.md) | Conditional go | Traceability 1, completeness 2, stability 2 |
| [Product and experience](product-experience.md) | Conditional go | PRD readiness 1, research grounding 1.5, positioning 2, roadmap alignment 2 |
| [Security, release, community](security-release-community.md) | Conditional go to ship, **No-go to go public** | Release 1, CI 2, agent permissions 2, workflow injection 2, community files 2 |
| [Project design](../project-management.md) | Design delivered, not applied | Not scored |

The conditions those reviews set still hold where they are not superseded above: keep the `@claude` workflow off, keep spec and policy changes human-reviewed, and do not treat simulated research as evidence.
