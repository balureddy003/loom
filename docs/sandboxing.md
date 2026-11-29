# Sandboxing a headless run

Loom has three layers around a `claude-code` run. They are independent, and none is a guarantee: each covers a different surface, and the host remains trusted.

| Layer | What it wraps | When it is on | What it does not cover |
|---|---|---|---|
| **Loom harness** | Every tool call Claude Code reports, before the tool runs | Always with `--executor claude-code` | A process that never goes through the hook; the hook itself runs outside Claude's sandbox |
| **Claude Code's Bash sandbox** | The shell commands Claude Code starts | Only with `--sandbox` | Read, Write, Glob, Grep, MCP servers, hooks, and any process started outside Bash |
| **Container profile** | The whole Loom CLI, including the agent, file tools and hooks | Only when you run it in the container | The host kernel and Docker; anything you mount into `/workspace` |

This page describes what each layer actually does. It does not promise isolation that was not tested on your OS.

## The opt-in Claude Code profile

```bash
npx loom run ord_000001 --executor claude-code --sandbox
```

`--sandbox` is refused for any executor other than `claude-code`. It reads the `sandbox` block of the factory harness policy and writes these settings into the per-run temporary settings file:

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

- `failIfUnavailable: true` makes Claude Code refuse to start rather than run without a sandbox. If the session produces no result, Loom refuses to fall back and says the sandbox was requested.
- `allowUnsandboxedCommands: false` closes Claude Code's documented retry escape hatch.
- `filesystem.denyRead` blocks sandboxed shell reads of the two credential directories.
- `network.allowedDomains` is empty for `sandbox.network: none`, and is the policy's `networkAllowlist` for `network: allowlist`. `network: full` is refused instead of being translated to `*`.

Loom does not add `@anthropic-ai/sandbox-runtime` to `package.json`: Claude Code carries its own copy and its licence applies to that copy. The adapter only passes settings. It does not version-check the host's `claude`; the settings are the documented Claude Code keys, and the container pins 2.1.332. An older build that ignores them would not give you the boundary, so check `claude --version` before relying on it.

The policy fields are the same ones the harness already uses:

```yaml
sandbox:
  type: process
  network: none
  # or:
  # network: allowlist
  # networkAllowlist: [api.anthropic.com]
```

The profile is refused before the run banner when:

- the executor is not `claude-code`;
- the platform is native Windows (`process.platform === "win32"` outside WSL2);
- the policy has no `sandbox` block, has a `type` other than `process` (`none`, `container` or `vm`), has an unknown network mode, or asks for `network: full`;
- an allowlist entry is empty, `*`, a URL/path, a host with a port, or anything that is not an explicit hostname. `*.example.com` is a hostname wildcard; `*` is not accepted.

### What this layer does not do

**Claude Code's sandbox wraps Bash only.** The current Loom adapter does not offer Bash in any phase: plan and critique get Read/Grep/Glob, and act and improve add Edit/Write. So the sandbox currently has no shell command to wrap, and it does not cover the file tools, MCP servers or the Loom hook. It is the vendor boundary that is ready if a shell is offered, not a boundary around Loom's file edits.

That means `--sandbox` alone does not stop an Edit from writing a file. The harness path policy and the protected-file snapshot are what cover that surface. Read [engine-foundation.md](engine-foundation.md) for the harness and [path-guard](../factories/loom-core/orders/018-plan.md) for the realpath layer.

## Per-OS support

| OS | Claude Code sandbox (`--sandbox`) | Container profile |
|---|---|---|
| macOS | Yes, when Claude Code can start its Seatbelt-based sandbox. `--sandbox` asks for it; `failIfUnavailable` refuses if it cannot start. | Yes, with Docker Desktop or another Linux-container runtime. |
| Linux | Yes, when Claude Code's sandbox dependencies (user namespaces and its helper tools) are available. An unprivileged container may need extra setup. | Yes, on a Linux host. |
| WSL2 | Yes, inside the WSL2 distribution. | Yes, from Docker Desktop's WSL2 backend or Docker inside the distribution. |
| Native Windows | **No.** Claude Code runs commands unsandboxed there. Use WSL2 or the container. | Only with a Linux-container runtime; Docker Desktop uses WSL2. |

Loom does not detect whether the vendor sandbox dependencies are installed. It only refuses native Windows and lets Claude Code's `failIfUnavailable` make the final call. That is why the error says the session did not start a sandbox rather than claiming a specific missing package.

## The container profile

`runtime/sandbox/` contains a Dockerfile and a Compose file that run the **whole** Loom CLI, not only the agent. The workspace is bind-mounted at `/workspace`; the process runs as a non-root user; the root filesystem is read-only; `/tmp` and `/home/loom` are tmpfs; all capabilities are dropped; and the default network is `none`.

```bash
cd runtime/sandbox
export LOOM_WORKSPACE=/absolute/path/to/project
docker compose build
docker compose run --rm loom run ord_000001 --executor claude-code
```

The default compose passes no model key and no host credential directory; the image and the default environment carry none. Model auth belongs to the allowlisting proxy extension, which holds the key outside the container. Any workspace content is still visible, so keep credentials out of it. Do not set `LOOM_WORKSPACE` to your home directory or a folder containing `.ssh`, `.aws`, `.claude` or `.env`: Docker cannot exclude a nested path from a bind mount. See [runtime/sandbox/README.md](../runtime/sandbox/README.md) for the exact mounts and the allowlisting-proxy extension.

### What the container does not do

- It does not make the mounted workspace trusted. Any `.env` or key you put there is readable inside.
- It does not defend against a host kernel or Docker escape, a malicious image, or a compromised daemon.
- It does not provide a domain allowlist by itself. The default is no egress; a model run needs an operator-supplied allowlisting proxy, and that configuration is outside this profile.
- It does not make Claude Code's built-in sandbox work inside an unprivileged container. Do not add `--sandbox` there unless you have tested it.
- It was not built or run on the machine where this page was written: Docker is not installed there. The files are a profile, verified by review and static checks, not by a live container run.

## Credentials and network

- The harness policy denies `.env` reads and asks/denies sensitive paths; the protected-file snapshot also fails a run that changes `.git`, `.claude`, `.mcp.json`, shell startup files and similar controls.
- The Claude sandbox denies `~/.ssh` and `~/.aws` to sandboxed shell commands only. It does not deny them to Read, Grep or Glob; the harness path rules do that separately.
- The default container receives no model key. If you add one to its environment, the agent process can read it; a proxy that holds the key and injects authentication is stronger. No layer mounts `~/.ssh`, `~/.aws`, `~/.claude` or the Docker socket, unless you choose a workspace that contains them (see above).
- No layer sends secrets anywhere. The model provider receives the prompt and the files the agent reads, as it does in any Claude Code run; read the provider's data terms before using it on private material.
- The container defaults to no network. The Claude sandbox defaults to no allowed domains when the policy is `network: none`. A policy with `network: allowlist` is an explicit list, not a general internet permission.

## Tested here and not tested here

Tested: the settings object, policy validation, allowlist validation, the native-Windows refusal, the adapter's no-fallback message, and the `--sandbox` wiring. The runtime suite covers these without a live model call.

Not tested here: a live Claude Code shell command against `~/.ssh` (the adapter does not offer Bash, and that would need an authenticated live session), and the container build/run (no Docker on this host). The vendor's sandbox and the container are documented boundaries, not independently verified isolation guarantees.

## Residual risks

- Time-of-check/time-of-use races remain; the protected-file snapshot narrows them but is not atomic.
- Hard links are not resolved by the realpath layer.
- A process started outside the hook (a hook helper, an MCP server, a process spawned by an allowed tool) is outside the hook's decisions.
- The container shares the host kernel and trusts the image and Docker.
- A model provider is outside all three layers: whatever the agent sends to it leaves the machine.
