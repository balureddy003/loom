# Loom container profile

This is a **profile**, not an enforcement product. It wraps the whole Loom CLI (not only the agent) in one container so an unattended or CI run has a smaller blast radius than a run on the host. The host kernel, Docker, the image build and the operator's mount choices remain trusted.

It is the outer layer described in [docs/sandboxing.md](../../docs/sandboxing.md). Use it when Claude Code's own Bash sandbox is unavailable (native Windows, some Linux hosts) or when you want the whole harness, including file tools and hooks, inside one boundary.

## What it does
- Runs as the non-root `loom` user (UID 1000 by default; override with `LOOM_UID`/`LOOM_GID`).
- Mounts only the project workspace at `/workspace`. It does not mount `~/.ssh`, `~/.aws`, `~/.claude`, `~/.config/gh`, the Docker socket, or the rest of the home directory.
- Defaults to **no egress** (`network_mode: none`). A run that needs the model API cannot reach it until you add an allowlisting path (see below).
- Drops all Linux capabilities, sets `no-new-privileges`, makes the root filesystem read-only, and gives only `/tmp` and `/home/loom` a writable tmpfs.
- Passes no model key and no host credential by default. The image and the default environment carry none; the proxy extension below is where model auth belongs. Anything in the mounted workspace is still visible.

## What it does not do
- It does not stop a process inside the container from reading the mounted workspace, including any `.env` or key you placed there. Keep secrets out of the workspace.
- If you add a model key to the container environment yourself, the agent process can read it. A proxy that holds the key and injects auth is stronger.
- It does not protect against a host kernel or container-runtime escape, a malicious image, or a compromised Docker daemon.
- It does not enforce a domain allowlist by itself. `network_mode: none` is a hard default, not a proxy.
- It does not make Claude Code's own sandbox work inside an unprivileged container. Do not pass `--sandbox` here unless you have tested it in your environment; the container is the layer.
- It has not been built or run on this machine: Docker is not installed in the development environment where this profile was written.

## Build and run
From the repository root:

```bash
cd runtime/sandbox
export LOOM_WORKSPACE=/absolute/path/to/your/project
docker compose build
docker compose run --rm loom validate .loom
docker compose run --rm loom run ord_000001 --executor claude-code
```

`LOOM_UID` and `LOOM_GID` default to 1000. On a host whose user is not 1000, set them to `id -u` and `id -g` so the mounted workspace stays writable.

Do not set `LOOM_WORKSPACE` to your home directory or to a folder containing `.ssh`, `.aws`, `.claude` or `.env`. Docker cannot exclude a nested path from a bind mount; choosing a workspace without credentials is part of using this profile.

The image installs `@anthropic-ai/claude-code` at `CLAUDE_CODE_VERSION` (default 2.1.332). The vendor's licence and its `@anthropic-ai/sandbox-runtime` dependency apply; Loom does not vendor either.

## Model access with default-deny egress
The profile starts with no network and no model key. For a real agent run you need a controlled path to the model API. The supported pattern is an operator-supplied forward proxy that allowlists the exact hosts the run needs and holds the model auth, on an explicit Docker network:

1. Run the proxy outside this compose project, with its own allowlist (for example `api.anthropic.com` and any telemetry host you have chosen).
2. Add an override file that puts `loom` on that network and sets `HTTPS_PROXY` to the proxy. Do not use `network_mode: none` and a network at the same time.
3. Keep the proxy's credentials and configuration outside the workspace mount.

No proxy is included here on purpose: a permissive or untested proxy would be a false guarantee. The default is deny.

## Related
- [Claude Code sandbox profile](../README.md) for the opt-in `--sandbox` flag.
- [docs/sandboxing.md](../../docs/sandboxing.md) for the layer comparison and per-OS limits.
