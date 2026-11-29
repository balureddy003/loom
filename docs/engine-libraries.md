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

---

# Part 2: connectors, skills, harness, context management

Same method and limits as above: licences, versions and dates from `npm view` (2026-11-29); standards from web search results (I did not open the spec pages, so field-level details are unchecked). Download counts and security history not checked.

## Connectors (how Loom talks to GitHub, trackers, chat, cloud)

Decision: **MCP is the connector standard; do not write a Loom connector framework.** MCP is a Linux Foundation project (Agentic AI Foundation, announced 2025-12-09). Loom becomes an MCP server (order 008) and an MCP client for outside tools.

| Need | Adopt | Notes |
|---|---|---|
| Server and client protocol | `@modelcontextprotocol/sdk` (MIT, 1.32.2) | Reference SDK, both sides. |
| Find existing connectors | Official MCP Registry (registry.modelcontextprotocol.io) | In preview; its terms warn of breaking changes and data resets. Sources disagree on its licence (MIT vs "Other"); read the repo's LICENSE before depending on it. |
| GitHub adapter (order 005 spike) | `@octokit/app` (MIT, 16.1.4, 2026-08-02) and `octokit` (MIT, 5.0.5) | App installation tokens and REST calls. The spike's open question (can the App create repos in a personal account) is a GitHub question, not a library one. |
| Editor and agent-to-agent protocols | `@agentclientprotocol/sdk` (Apache-2.0, 2.12.0), `@a2a-js/sdk` (Apache-2.0, 1.3.0) | Not needed yet; noted so we do not invent a protocol. |
| Hosted connector platforms | `@composio/core` (ISC, 0.32.0) is permissive, but I did not check whether it needs their hosted service; verify before use. | |
| Avoid | `nango` / `@nangohq/node`: licence is Elastic-2.0, which is source-available, not open source. `@activepieces/pieces-framework`: npm shows no licence field; check the repo. | Conflicts with "free forever open source". |

## Skills (reusable instructions an agent loads on demand)

Decision: **adopt the Agent Skills format (a folder with `SKILL.md`: YAML frontmatter plus markdown, optional scripts and references) instead of a Loom-only skill format.** Anthropic published it in December 2025 and donated it to the Agentic AI Foundation; the spec lives at agentskills.io and in github.com/agentskills/agentskills (Apache-2.0 code, CC-BY-4.0 docs, per search results). Search results say 70+ agent platforms read it, which I did not verify one by one.

- Loom's `.claude/commands` and `/plan-order`-style files are close to this already; moving factory skills to `SKILL.md` folders makes a Factory Template's skills usable by any compliant agent.
- Parse frontmatter with the `yaml` package we already have (the `gray-matter` package works but was last published 2023-07, so no new dependency for it).
- Also write an `AGENTS.md` (Linux Foundation project, OpenAI-contributed) in each factory so non-Claude agents get the same project rules. CLAUDE.md stays as the Claude entry.
- Open item: check the spec's required frontmatter fields and whether a reference validator exists before writing our own.

## Harness (limits and permissions on what an agent may do)

Today `policy/harness.yaml` is a file nothing enforces. Do not build a policy language.

| Need | Adopt | Notes |
|---|---|---|
| Who may do what to which resource (allow and deny rules) | `@cedar-policy/cedar-wasm` (Apache-2.0, 4.15.0, 2026-11-16) | Cedar is a purpose-built authorization language; WASM runs in-process, offline. Best fit for "builder may edit `runtime/`, never `spec/`". |
| Alternatives | `casbin` (Apache-2.0, 5.51.1), `@open-policy-agent/opa-wasm` (Apache-2.0, 1.10.0, last publish 2024-11) | Casbin is simpler but less expressive; OPA needs Rego and its WASM package looks quiet. |
| Run an agent process with file and network limits | `@anthropic-ai/sandbox-runtime` (Apache-2.0, 0.0.83, 2026-11-13) | Pre-1.0 and Anthropic-specific in origin, but Apache-2.0 and agent-agnostic as a process wrapper. Verify OS support (macOS and Linux) before relying on it. |
| Simple rule expressions in YAML (budgets, conditions) | `jsonata` (MIT, 2.3.0, 2026-11-27) or `@marcbachmann/cel-js` (MIT, 8.0.0) | Only if Cedar is more than needed. |
| Avoid | `isolated-vm`, `ses`, `secure-exec`: these sandbox JavaScript code, not agent processes. | Wrong layer. |

Honest note: a sandbox and a policy engine are security controls. Each swap needs its own order and its own live-probe pass; do not trust a library's defaults without testing them here.

## Context management (Context Packs, retrieval, scoring)

Loom's Context Pack has a schema, sensitivity and a manual quality rubric. Keep that; adopt libraries for the plumbing.

| Need | Adopt | Notes |
|---|---|---|
| Pack a repository or folder into one LLM-ready file | `repomix` (MIT, 1.19.0, 2026-11-08) | Run it as a CLI step in an adapter; no need to write a packer. |
| Search packs (keyword, BM25) | `minisearch` (MIT, 7.2.0) or `@orama/orama` (Apache-2.0, 3.1.18, 2026-07) | In-memory, no server. Orama also does vectors. Start with MiniSearch. |
| Semantic search, only if keyword search is not enough | `better-sqlite3` (MIT, 13.2.0) with `sqlite-vec` (MIT OR Apache, 0.1.9), or `@lancedb/lancedb` (Apache-2.0, 0.41.0) | Local files, no server. Embeddings from `@huggingface/transformers` (Apache-2.0, 4.3.2) or `ollama` (MIT, 0.6.4) so nothing leaves the machine. Not needed for v0. |
| Markdown structure and lint (replaces our Python docs-lint idea) | `unified` + `remark` (MIT, last publish 2024) | Stable and the de facto markdown toolchain. |
| Code-aware chunking | `web-tree-sitter` (MIT, 0.27.2) | Only when packs include source code. |
| Score context quality and gate outputs | `promptfoo` (MIT, 0.126.0, 2026-11-18) | Test-case and rubric evals from YAML, runs locally; can back the automated half of `/context-score` and the `cost` and `acceptance` gates. The human rubric stays. I have not checked how it handles telemetry; read its docs and disable any telemetry first. |

## What this means for the roadmap (suggested, each its own order)

1. Adopt Agent Skills and AGENTS.md as the file formats (docs and templates only, no code).
2. MCP server on the official SDK (order 008) with the Octokit adapter next to it (order 005 spike).
3. Cedar-backed harness check inside the engine's `phase:before` hook, with a sandboxed command executor.
4. MiniSearch over Context Packs, then promptfoo for scoring.

---

# Implementation log (spike branch)

Done, each in its own commit with the full suite green (240 tests):

| Library | Result |
|---|---|
| `commander` | Replaced the hand-written flag parser; the CLI is now one commander program in `loom.mjs`. Same commands and exit codes. One behaviour change: a repeated scalar flag takes the last value instead of erroring. |
| `write-file-atomic` | Replaced the temp-and-rename ledger code. |
| `@modelcontextprotocol/sdk` | New `loom mcp`: read-only server on stdio with `list_orders`, `show_order`, `cost_summary`. Low-level `Server` so inputs are plain JSON Schema. Tested in memory and by a real stdio exchange. |
| `@cedar-policy/cedar-wasm` | `harness.mjs` compiles the real `policy/harness.yaml` (allow, deny, ask rules) to Cedar and asks Cedar. `loom harness check <action> <target>` exits 0 allow, 1 deny, 3 ask. Engine option `loom run --harness` checks the actions an agent reports and stops the line on a deny. Bug found by the tests and fixed: `**/.env*` did not match a top-level `.env`. |
| Agent Skills and AGENTS.md | `manual-lite` now ships `AGENTS.md` and `skills/plan-order/SKILL.md` (only `name` and `description` in the frontmatter; I did not verify the spec's other fields). |

Looked at and deliberately NOT swapped (the research said "adopt"; the code said otherwise):

- `@fastify/rate-limit`: ours counts a request only after the token check passes, so an attacker without the token cannot use up the quota, and it takes an injected clock so the sliding window is tested. The plugin is a fixed window on the real clock. About 8 lines saved; guard behaviour lost.
- `@fastify/helmet`: the response headers are 4 lines, set on purpose and covered by tests. A plugin adds a dependency for no gain. `@fastify/csrf-protection` assumes cookies or form tokens; our guard is a header token plus exact Origin, which it does not replace.
- `pino` for the audit log: the append opens with `O_NOFOLLOW` so a symbolic link in the way is refused. A logger would drop that guarantee.

Not started yet: MiniSearch over Context Packs, promptfoo scoring, Octokit adapter, OpenTelemetry plugin, the xstate order lifecycle.

Cedar harness, honest limits: it ANSWERS, it does not enforce. `loom run --harness` checks what the agent reports doing, so a dishonest or buggy agent is not stopped. Real enforcement means the agent calls `loom harness check` before each action (for example from a Claude Code PreToolUse hook, not wired here) or runs in a sandbox (`@anthropic-ai/sandbox-runtime`, not wired). Only the `fs.*`, `shell.exec`, `git.push`, `net.request`, `tool.call` and `spend` actions in `harness.yaml` are checked; `sandbox`, `budgets`, `secrets` and `observability` in that file are still ignored. Loom globs become Cedar `like` patterns where `*` and `**` both match across `/`, so a rule written for one path level can match deeper paths (more cautious for deny rules, looser for allow rules). Per-role scopes in the YAML comments are not rules and are not applied.

---

## Verified facts for the roadmap

Item 0 of the architecture-map roadmap. Read from primary sources on **2026-11-29**. Versions and publish dates are what the npm registry served that day. "Confirmed" means the source says it; it does not mean Loom tested it. No code, spec, policy or CI changed in this order.

### 1. Claude Code hooks: defer, onFailure and timeout — confirmed

**Read:** 2026-11-29.

- `PreToolUse` accepts a fourth `permissionDecision`, `"defer"`, only in non-interactive `-p` mode and only when the turn makes a single tool call. It ends the turn with the call preserved; the calling wrapper collects input and resumes. Interactive sessions ignore it, and several tool calls in one turn make it fall through to the normal permission flow. ([hooks guide](https://code.claude.com/docs/en/hooks-guide), [hooks reference](https://code.claude.com/docs/en/hooks.md))
- Resume is real in the CLI, not just an SDK feature: the official changelog says `claude -p --resume` and `--continue` run a tool call that a hook deferred, and `CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME` can turn that off. ([changelog, 2.1.328](https://code.claude.com/docs/en/changelog))
- A command hook has a `timeout` field in seconds; the default is 600 for command, HTTP and MCP-tool hooks. `onFailure` accepts `"continue"` or `"block"`; `"block"` makes a crash, timeout, invalid output or failure to start block the action, and it requires Claude Code v2.1.295 or later. A timed-out `PreToolUse` hook otherwise does **not** block the call. ([hooks reference: common fields](https://code.claude.com/docs/en/hooks.md#common-fields), [block the action when a hook fails](https://code.claude.com/docs/en/hooks.md#block-the-action-when-a-hook-fails))
- The local CLI is 2.1.332, so both fields are available here. (`claude --version`, 2026-11-29.)

**Verdict:** confirmed. The official hooks reference documents the wrapper/resume requirement; the official changelog documents the CLI resume path. **Could not verify:** the exact JSON output and session-id handling without a live deferred run; the docs do not show a complete example. Item 7 must probe it before relying on the output shape.

**Roadmap effect:** item 7 can lose the custom pause-and-queue mechanism; it still has to save the deferred session id and the approval record. It does **not** remove item 7: `defer` pauses and re-asks the hook on resume, but it does not bind an approval to the exact tool input, enforce an expiry, or prove that the approving human differs from the run's principal. The native decision replaces the pause/resume part, not the approval policy. One conflict to fix first: the current adapter passes `--no-session-persistence`, which the CLI reference says makes a session unresumable (see question 5). Item 7 must drop that flag or choose a resumable session, and say what is then written to disk. Per item 7's own prompt, **stop after this PR and ask whether to shrink it**.

### 2. Licences: sandbox-runtime and promptfoo — confirmed

**Read:** 2026-11-29.

- `@anthropic-ai/sandbox-runtime` 0.0.83 is **Apache-2.0**; its LICENSE is the Apache License 2.0 text. Compatible with Loom's Apache-2.0 use as a dependency. It requires Node >=22.12.0. ([LICENSE](https://raw.githubusercontent.com/anthropics/sandbox-runtime/main/LICENSE), [npm package](https://www.npmjs.com/package/@anthropic-ai/sandbox-runtime))
- `promptfoo` 0.126.0 is **MIT**; its LICENSE is the MIT text. Compatible with Apache-2.0. It requires Node >=22.22.0, which is above Loom's declared runtime floor of >=22.12.0, so adopting it would raise the floor or need an older release. ([LICENSE](https://raw.githubusercontent.com/promptfoo/promptfoo/main/LICENSE), [npm package](https://www.npmjs.com/package/promptfoo))
- No dependency is added by this order.

**Verdict:** confirmed. Both are permissive and compatible. promptfoo's Node floor is the only adoption cost found here.

**Roadmap effect:** item 3 may use sandbox-runtime if it needs the wrapper, with the pre-1.0 caveat already in this document. Item 9's "promptfoo optional" stays optional; if adopted, the Node floor is a separate decision. Neither licence blocks the roadmap.

### 3. sigstore-js: DSSE, bring-your-own key, offline and Rekor v2 — partly confirmed

**Read:** 2026-11-29.

- Current release is **5.0.1**, Apache-2.0. It requires Node `^22.22.2 || ^24.15.0 || >=26.0.0`, above Loom's >=22.12.0. ([README](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/client/README.md), [package.json](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/client/package.json))
- **DSSE attest: yes.** `sigstore.attest(payload, payloadType)` builds a DSSE envelope and returns a Sigstore bundle. ([sigstore.ts](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/client/src/sigstore.ts#L43-L52))
- **Bring-your-own key: verification only, not signing.** `verify` accepts a `keySelector` for a caller-supplied public key, but `sign`/attest use Fulcio and an OIDC identity; there is no signing-key option. ([config.ts](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/client/src/config.ts#L40-L73))
- **Offline verification: partial.** Verification always resolves a trusted root through TUF. It can use a pre-populated cache with `tufCachePath` and `tufForceCache`, and the bundle itself carries the log and certificate material, so no Rekor lookup is needed per verification. **Could not verify:** a fully offline end-to-end path (pre-populated TUF cache plus no network); I found no documented workflow for one. ([sigstore.ts](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/client/src/sigstore.ts#L84-L99), [tuf client](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/tuf/src/client.ts#L160-L180))
- **Rekor v2: yes in 5.x.** The verifier branches on v1 and v2 log entries, including DSSE `hashedrekord` v2 entries; the signing client has a RekorV2 client selected from the signing configuration. ([verifier tlog](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/verify/src/tlog/index.ts#L60-L95), [sign tlog client](https://github.com/sigstore/sigstore-js/blob/07582dd219d3df3410a661f90d272d778dcff2f7/packages/sign/src/witness/tlog/client.ts#L99-L127))

**Verdict:** DSSE attest and Rekor v2 are confirmed; BYO-key **signing** is contradicted (verification can take a key); offline is partial and not verified end to end. Node floor is above Loom's.

**Roadmap effect:** item 10's choice of `node:crypto` with an Ed25519 key stands. Adding sigstore-js would not provide BYO-key signing and would raise the runtime's Node floor, so it is not a short cut for that item. Sigstore keyless remains out of scope there.

### 4. cedar-wasm: version, advisory and policy analysis — confirmed

**Read:** 2026-11-29.

- `runtime/package.json` declares `^4.15.0`, a caret range, not an exact pin; `package-lock.json` resolves **4.15.0**, published 2026-11-16, Apache-2.0. ([package.json](https://github.com/balureddy003/loom/blob/2ba7d478fa545138b6a7c6ea97d4f61e6421d7b8/runtime/package.json#L24), [npm package](https://www.npmjs.com/package/@cedar-policy/cedar-wasm))
- Advisory **GHSA-c33x-vcv4-vg3g** affects `>= 4.0.1, < 4.11.1` and `>= 3.2.0, < 3.4.3`, and is fixed in 4.11.1 and 3.4.3. It concerns JSON policy templates with an `is in` scope condition and a malformed slot id. 4.15.0 is outside the affected ranges. ([advisory](https://github.com/cedar-policy/cedar/security/advisories/GHSA-c33x-vcv4-vg3g))
- **Policy analysis: no.** cedar-wasm exposes parse, validate, `isAuthorized`, partial authorization and request-environment enumeration (`getValidRequestEnvsPolicy`, `getValidRequestEnvsTemplate`). It does not expose equivalence, satisfiability or counterexample analysis. The Cedar Rust workspace has `cedar-policy-symcc` for symbolic verification, but it is not part of the wasm package. ([type declarations](https://cdn.jsdelivr.net/npm/@cedar-policy/cedar-wasm@4.15.0/esm/cedar_wasm.d.ts), [Cedar repository](https://github.com/cedar-policy/cedar))

**Verdict:** confirmed. 4.15.0 is not affected. If item 1 wants a literal pin rather than the current range, use `4.15.0`.

**Roadmap effect:** item 1 may pin 4.15.0 exactly. Do not design a policy-analysis feature on cedar-wasm; it can validate and authorize, not prove or compare policies. That would need a separate tool or the Rust symcc crate, which is out of scope here.

### 5. The current Claude invocation and hook registration — confirmed

**Read:** 2026-11-29 from the repository at `2ba7d47`.

- `runtime/bin/adapters/claude-code.mjs` invokes `claude -p` with `--output-format json`, `--no-session-persistence`, `--max-budget-usd`, `--allowedTools`, `--disallowedTools` and `--settings`. It does **not** pass `--bare`. ([permalink, line 41](https://github.com/balureddy003/loom/blob/2ba7d478fa545138b6a7c6ea97d4f61e6421d7b8/runtime/bin/adapters/claude-code.mjs#L41))
- `--no-session-persistence` disables session persistence, so the session cannot be resumed; this conflicts with a deferred tool call that has to be resumed later. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- The `PreToolUse` registration is matcher `*` with one command hook. It sets **no `timeout`** and **no `onFailure`**, so today a crashed or timed-out hook is not fail-closed by the registration. ([permalink, line 40](https://github.com/balureddy003/loom/blob/2ba7d478fa545138b6a7c6ea97d4f61e6421d7b8/runtime/bin/adapters/claude-code.mjs#L40))

**Verdict:** confirmed. The premise in item 1 is correct: the run does not use `--bare`, and the hook registration lacks both fail-closed settings. It also cannot resume as invoked, because session persistence is off.

**Roadmap effect:** item 1 should add `"onFailure": "block"` and an explicit timeout at registration, and keep `--bare` out. Item 7 must remove or work around `--no-session-persistence` before a deferred call can be resumed; that is a separate, visible change to what is saved on disk.

### What this changes, and what it does not

- **Item 1:** build as written; use `onFailure: "block"` and a timeout. Confirmed, not changed.
- **Item 3:** sandbox-runtime is licence-compatible; use it only if the wrapper is needed. No blocker.
- **Item 7:** may shrink. Native `defer` plus `claude -p --resume` can cover pause/resume, but the adapter must stop using `--no-session-persistence`; keep the approval record for input binding, expiry and a different decider. **Per item 7's prompt, stop after this PR and ask the founder before starting it.**
- **Item 9:** promptfoo is licence-compatible but has a higher Node floor; prefer no dependency unless the golden-set runner needs it.
- **Item 10:** keep `node:crypto`; sigstore-js does not provide BYO-key signing.

No roadmap file was edited in this order. If the founder accepts these effects, `docs/architecture-map.html` section 8 and the item prompts should be updated in a separate docs change before item 7 starts.
