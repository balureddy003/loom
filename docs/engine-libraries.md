# Library choices: what to adopt instead of writing (research, 2026-11-29)

Method: I listed the custom code in `runtime/` (about 1,500 lines in `bin/`), mapped each piece to a maintained open-source library, and checked each package's licence and last publish date with `npm view` on 2026-11-29. Download counts and security history were NOT checked (the sandbox blocked outbound fetches), so "widely used" below is from general knowledge, not measured. Approved so far by the founder: `xstate`, `hookable`, `execa`.

## Adopt now (replaces custom code, low risk)

| Custom code today | Library (licence, version, last publish) | Why |
|---|---|---|
| Write-API guards: our own rate limit (`write-api.mjs`) | `@fastify/rate-limit` (MIT, 11.3.0, 2026-11-20) | Same Fastify plugin family we already use; replaces the hand-rolled counter. |
| Write-API: CSRF and Origin logic, security headers (the CSP we set by hand) | `@fastify/helmet` (MIT, 13.2.0, 2026-10-18), `@fastify/csrf-protection` (MIT, 8.0.2, 2026-10-18) | Headers and CSRF tokens from the maintained plugin. Keep our Host allowlist and exact Origin check: they are loopback-specific and no plugin does exactly that. |
| Hand-rolled audit NDJSON appender | `pino` (MIT, 10.4.0, 2026-10-02) | Fastify's own logger; one JSON line per event, file transport. Keep our rule: never log tokens or headers (pino `redact`). |
| Our `parse()` flag parser and USAGE strings in `loom.mjs`, `workspace-cli.mjs`, `engine-cli.mjs` | `commander` (MIT, 15.1.0, 2026-11-09) | Proven CLI framework: subcommands, help, validation. Removes about 150 lines and gives `--help` per command. `citty` (MIT, 0.2.2) is a lighter alternative, but is pre-1.0. |
| Atomic ledger rewrite (temp file plus rename) | `write-file-atomic` (ISC, 8.0.0, 2026-09-09) | One call instead of our temp-and-rename code. ISC is a permissive open-source licence. |
| Template substitution in `template.mjs` (our own `{{ name }}` engine) | `eta` (MIT, 4.6.0, 2026-04-25) or `mustache` (MIT, 4.2.0, last publish 2024-10, stable but quiet) | The 009a decision was plain `{{ name }}` substitution of declared params only. Mustache does exactly that and is logic-less; adopt it only if we keep that rule. |
| Git steps the factory does by hand (branch, commit, push) | `simple-git` (MIT, 4.1.0, 2026-11-16) | For the future adapters; wraps the git binary. |
| Cost estimate when an agent reports no cost | `gpt-tokenizer` (MIT, 4.1.2, 2026-11-10) | Counts tokens locally with no network. It uses OpenAI-style tokenizers, so for Claude it is an approximation: label it an estimate, as we already do. |

## Adopt when the order arrives

| Need | Library | Notes |
|---|---|---|
| Read-only MCP server (order 008) | `@modelcontextprotocol/sdk` (MIT, 1.32.2, 2026-10-23) | The reference SDK. Do not hand-write the protocol. |
| Order lifecycle as a machine (our `TRANSITIONS` table in `write.mjs`) | `xstate` (already approved) | Move the state table into a machine so the loop and the lifecycle share one tool. Medium change; do it with the next write-path order. |
| Traces and cost spans | `@opentelemetry/api` (Apache-2.0, 1.10.0, 2026-10-20) | Add as a hooks plugin; follows the GenAI semantic conventions. API package only; exporters are optional. |
| Schedule and queue (several orders, WIP-limited) | `p-queue` (MIT, 10.0.0) and `croner` (MIT, 11.0.1) | In-process only. Fine for local-first. |
| Watch files so the floor UI updates sooner than the 5 s poll | `chokidar` (MIT, 6.0.0) | Optional. |
| Terminal prompts for `loom init` | `@clack/prompts` (MIT, 1.9.0) | Optional polish. |

## Do NOT adopt (and why)

- `@anthropic-ai/claude-agent-sdk` (0.3.332, 2026-11-25): its licence field reads "SEE LICENSE IN README.md", i.e. it is not an OSI open-source licence I could confirm. It also ties the engine to one vendor. Keep the engine agent-agnostic through the `command` executor; a Claude adapter can be a small separate script or plugin the user installs, and runs with the user's own Claude Code login.
- `proper-lockfile` (MIT, 4.1.2, last publish 2022-06): works but has not been updated for four years. Our lock file is about 25 lines and has tests (stale lock, contention). Keep ours, or revisit if it grows.
- Temporal, Inngest, Airflow, LangGraph: servers or a second language; they break the local-first rule.
- `zod`: we already validate with JSON Schema through `ajv`, which is what the spec is written in. A second schema language would drift.
- `giget` (templates from git): our template framework already covers local templates; revisit for remote template catalogues.

## Honest notes

- I did not read each library's source or issue tracker. Versions, licences and dates are from the npm registry; everything else is judgement.
- Replacing the write-API guards changes security-sensitive code that passed 19 live probes. Swap them one at a time, and re-run the probe list after each.
- Each swap is a refactor, so each is its own order. Suggested order of work, smallest risk first: `commander`, `write-file-atomic`, `pino`, `@fastify/rate-limit`, `@fastify/helmet` and csrf (with probes), then the xstate lifecycle.
