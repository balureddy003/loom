# ord_000019 — layered sandbox profiles

## What this order does
Item 3 of the architecture-map roadmap: make a headless run harder to escape by layering two optional boundaries around the existing harness.

1. **Claude Code's built-in Bash sandbox**, passed from the adapter when the operator asks for it. Claude Code owns the OS boundary; Loom only hands it settings and refuses to start when the boundary cannot be provided.
2. **A container profile** for unattended and CI runs. It runs the whole Loom CLI, not only the agent, with the workspace mounted and everything else out of reach by default.

The existing harness remains in both paths: it is the layer that judges Loom tool calls and paths. The new layers are not a replacement for it.

## What exists today
- `runtime/bin/adapters/claude-code.mjs` writes a temporary settings file with hooks and runs the user's `claude` with `--setting-sources user`. It has no `sandbox` key.
- `runtime/bin/adapters/claude-code.mjs` offers Read, Grep and Glob in plan/critique and adds Edit and Write in act/improve. **Bash is never offered**, so Claude Code's sandbox has no command to wrap in the current adapter. The profile is still worth carrying: it is the vendor boundary the moment a shell is offered, and it is the layer the container cannot provide.
- `factories/loom-core/policy/harness.yaml` already says `sandbox: { type: process, network: none }`, but the adapter ignores that field.
- There is no container file and no sandbox documentation.

## Design

### Opt-in CLI
`loom run <id> --executor claude-code --sandbox` is the only way to turn the Claude profile on. It is rejected:
- with any executor other than `claude-code`;
- on native Windows (`process.platform === "win32"` and no `WSL_DISTRO_NAME`);
- when the harness policy has no usable `sandbox` block, has a `type` other than `process`, or asks for `network: full`;
- when an allowlist entry is empty, contains `*`, or is not a hostname.

The adapter also refuses when called directly with `LOOM_SANDBOX=1` on an unsupported platform. The engine refuses before printing the running banner, so the order does not move.

### Settings passed to Claude Code
```json
{
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "excludedCommands": [],
    "filesystem": { "denyRead": ["~/.ssh", "~/.aws"] },
    "network": { "allowedDomains": [] }
  }
}
```
`allowedDomains` is empty for `network: none`; for `network: allowlist` it is the policy's `networkAllowlist`. `full` is refused rather than mapped to `*`. `failIfUnavailable` makes the vendor refuse an unavailable boundary; `allowUnsandboxedCommands: false` closes the retry escape hatch the vendor documents. Denying `~/.ssh` and `~/.aws` is a credential boundary for sandboxed Bash.

The settings file stays in the existing per-run temporary directory, mode 0600, outside the workspace, as the hook settings are today.

### Container profile
`runtime/sandbox/` holds:
- `Dockerfile`: Node 22 Debian slim, a non-root `loom` user, runtime dependencies installed from the repository lockfile, the Loom CLI and Claude Code installed in the image. No secrets and no host credential folders copied.
- `compose.yaml`: workspace mounted at `/workspace`; no `~/.ssh`, `~/.aws`, `~/.claude`, `~/.config/gh` or Docker socket mount; `network_mode: none` (default-deny egress), `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`, writable `/tmp` and `/home/loom` tmpfs only.
- `Dockerfile.dockerignore`: keeps `.git`, `.env`, keys and host caches out of the build context.
- `runtime/sandbox/README.md`: exact commands and limits.

Docker Compose cannot express a domain allowlist. The profile therefore defaults to no egress; a run that needs the model API must use an operator-supplied allowlisting proxy on an explicit network, documented as an extension, not silently turned on. The container is a profile, not an enforcement product: the host kernel, Docker, the image build and the operator's mount choices remain trusted.

### Documentation
`docs/sandboxing.md` is the user-facing page:
- the three layers and their boundaries;
- opt-in command and the policy fields it reads;
- per-OS support: macOS/Linux/WSL2 for the Claude Bash sandbox, native Windows unsupported (use WSL2 or the container);
- what each layer stops and does not stop, including that Claude's sandbox covers Bash only, while Read/Write/MCP/hooks run outside it;
- container setup, no host credential folder mount, model auth held by an allowlisting proxy, default-deny egress, and the proxy extension;
- residual risks: shared kernel, host Docker, mounted workspace, model provider traffic, TOCTOU, hard links, and no test on this machine for the container (Docker is not installed here).

## Acceptance checks
- [x] C1 `--sandbox` is opt-in, claude-code-only, and refuses unsupported platform or policy before the banner.
- [x] C2 settings carry enabled, failIfUnavailable, no unsandboxed commands, denyRead `~/.ssh` and `~/.aws`, and the policy allowlist; `network: full` is refused.
- [x] C3 an adapter called with an unavailable sandbox exits with a failed result naming the sandbox, and the engine records a clear phase failure.
- [x] C4 container files exist, mount only the workspace, run non-root, and default to no egress; docs mark it a profile.
- [x] C5 docs cover WSL2, native Windows and per-OS limits, and do not claim isolation that was not tested.
- [x] C6 tests for settings, policy validation, unsupported platform, adapter refusal, CLI wiring and container static shape; existing runtime tests pass.
- [ ] C7 no change under spec/, policy/, .github/, CODEOWNERS or .claude/settings.json; human review of docs and container files.

## Test plan
- A pure module test for the generated sandbox object: empty allowlist, populated allowlist, `none`, `full` rejected, bad host rejected, missing block rejected, `type: none` rejected, native Windows and WSL2.
- An adapter integration test with the existing fake `claude`: settings file has the sandbox block; `LOOM_SANDBOX=1` with a fake that exits before JSON produces a clear sandbox message; without the profile there is no sandbox key.
- CLI tests: `--sandbox` with the stub executor is a usage error before any run; a policy with `network: full` is refused before the running banner.
- Run the full runtime suite, typecheck, lint, root tests, spec validator and link check.

## Build record
- `runtime/bin/lib/claude-sandbox.mjs`, `claude-sandbox.d.mts`: policy-to-settings translation, host validation, platform refusal.
- `runtime/bin/adapters/claude-code.mjs`: opt-in `LOOM_SANDBOX`, settings injection, no-fallback failed result.
- `runtime/bin/lib/engine-cli.mjs`, `runtime/bin/loom.mjs`: `--sandbox`, claude-code-only check and preflight before the banner.
- `runtime/test/claude-sandbox.test.ts` (new), `runtime/test/container-profile.test.ts` (new), `runtime/test/claude-adapter.test.ts`, `runtime/test/founder-setup.test.ts`.
- `runtime/sandbox/Dockerfile`, `Dockerfile.dockerignore`, `compose.yaml`, `README.md`.
- `docs/sandboxing.md`, `runtime/README.md`.
- `factories/loom-core/orders/019-sandbox-profiles.yaml` (this order), `019-plan.md`, `ledger.yaml`.
- Verification: `npm test -w runtime` 23 files / 335 tests pass; `npm run typecheck -w runtime` and `npm run lint -w runtime` pass; root `npm test` 3 suites pass; `npm run validate` passes; `node spec/validate.mjs --instances factories/loom-core` 32 checked, 4 skipped, 0 failures; relative markdown links 0 broken; `git diff --check` clean. Container install command dry-runs (163 packages); Docker itself is not installed, so the image was not built.

## Cost
Actual 3.0 units (estimate from token use), against the 8-unit ceiling; 1 build iteration.

## Estimate
7.0 of 8 units planned. The vendor settings are small; the container, docs and honest limits are most of the work.

## Risks
1. Claude Code's sandbox is Bash-only and the adapter does not offer Bash. The profile therefore does not change the current tool surface; the docs must say so plainly.
2. `failIfUnavailable` is vendor behaviour, not ours; the acceptance test uses the fake adapter for our message and documents the vendor boundary.
3. No Docker on this machine, so the container files cannot be built or run here. They are shipped as a profile and marked untested on this host.
4. A model API needs egress. Default-deny means the container profile cannot call the model until the operator adds an allowlisting proxy; that is intentional and documented.
5. The built-in sandbox may not work inside an unprivileged container; the container is the outer layer there.
6. Native Windows remains unsupported for the Claude sandbox. WSL2 is the documented path; the container is the alternative.
