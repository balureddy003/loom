# RFC-8: Extensions and the plugin contract

- **Status:** Draft, awaiting maintainer approval. Nothing here is built.
- **Date:** 2026-12-01
- **Order:** ord_000032 (RFC only; gaps 16 and 20 of [the gap register](../gap-register.md))
- **Depends on:** ord_000017 (fail-closed hook), ord_000019 (sandbox profiles), ord_000025 (gate hardening); [architecture.md section 7](../architecture.md#7-adapter-interface) and ADR-5 and ADR-7 there.
- **Spec edit:** proposed optional `extensions` on core objects and a new PluginManifest schema. **No `spec/` edit has been made.** Drafts: [extensions](extensions.schema.draft.json), [plugin manifest](plugin-manifest.schema.draft.json).

## 1. Problem

Two things are claimed and only half true.

- **Neutrality.** ADR-7 says Loom is vendor-neutral. The spec has `additionalProperties: false` on every core object, so a vendor or a team cannot attach data to an order, template or policy without forking the schema. `spec/README.md` proposes an `x-` prefix; it is not in any schema.
- **Policy for non-Claude agents.** The harness is enforced for `--executor claude-code` through a hook (ord_000017) and `--sandbox` (ord_000019), which is **refused for every other executor**. A generic command executor reports its own `actions`, and the harness checks that list after the fact (`runtime/bin/lib/engine/plugins.mjs`). An agent that does not report an action is not stopped from taking it.

[architecture.md section 7](../architecture.md#7-adapter-interface) describes an adapter host with a manifest and JSON-RPC. That is a proposal. What exists is `commandExecutor`: a command line given the phase as JSON on stdin that prints one JSON object. There is no top-level `adapters/` directory; the one adapter lives at `runtime/bin/adapters/claude-code.mjs`. CLAUDE.md's repo map names `adapters/`, which is out of date.

## 2. Goals and non-goals

Goals: a place for extension data that Loom core ignores and never trusts; a manifest that states what a plugin asks for; an honest rule for what happens when the host cannot enforce what a manifest declares; a conformance test that proves two executors are interchangeable.

Non-goals: a marketplace, signing, a registry or lockfile (architecture section 9, later); JSON-RPC; scm, tracker or meeting capabilities; letting an extension change a gate, a policy decision, a price or a cost ceiling; any claim that a declared permission is enforced.

## 3. Evidence: Ajv custom keywords and `unevaluatedProperties`

The question was whether a plugin or extension could be expressed with custom JSON Schema keywords. I tested Ajv 8.20.0 (the validator in `spec/validate.mjs`, which runs with `strict: false`). Probe: [ajv-extensions-probe.mjs](evidence/ajv-extensions-probe.mjs); output: [ajv-extensions-probe.out.txt](evidence/ajv-extensions-probe.out.txt).

| Test | Result |
|---|---|
| `additionalProperties:false` with an undeclared `x-foo` key | rejected |
| `patternProperties: {"^x-": {}}` beside `additionalProperties:false` | `x-` keys accepted |
| A declared `extensions` map with `propertyNames` and `additionalProperties:{type:object}`, under `strict:false` (3) and `strict:true` (3b) | vendor key accepted; bad key rejected; stray top-level key still rejected; compiles under both |
| `allOf` layer adding a property under base `additionalProperties:false` | **rejected** (layering is impossible) |
| Same layer under base `unevaluatedProperties:false` | accepted |
| Unknown keyword `x-loomPermission` with `strict:false` / `strict:true` | ignored / **throws** "unknown keyword" |
| Same keyword registered with `addKeyword` (annotation only), `strict:true` | accepted |
| Custom `validate` keyword that reads property `b`, with `unevaluatedProperties:false` | `b` is **not** counted as evaluated (rejected) |
| `macro` keyword that expands to `properties:{b}`, with `unevaluatedProperties:false` | `b` is **not** counted as evaluated (rejected) |
| `patternProperties` plus `$ref` to a registered vendor schema; unknown vendor | registered schema enforced; unknown vendor stays opaque |

What this means:

- A custom keyword does not tell `unevaluatedProperties` that it handled a property, so mixing them rejects data the keyword already validated.
- `strict: true` validators reject unknown keywords, so a spec that depends on custom keywords breaks every consumer that does not register them.
- Custom keywords are Ajv-specific. I did not test any other validator (Python `jsonschema`, Rust, Go). An open spec should not rely on them, and I did not check how other validators treat them.
- Plain `properties` plus `propertyNames` plus `additionalProperties` does everything needed and compiles and behaves the same under `strict:true` (row 3b).

Limits of the test: one validator, one version; `unevaluatedProperties` was tested only in the cases above.

## 4. Options

| | Extension data | Verdict |
|---|---|---|
| A | `x-`-prefixed keys via `patternProperties` on each object | Works (test 2), but spreads extension keys through the core key space and has no namespace, so two vendors collide on `x-tracker`. |
| B | One declared `extensions` map keyed by reverse-DNS namespace | **Recommended.** One place, namespaced, plain keywords, easy to strip or hash. |
| C | Custom keywords or `unevaluatedProperties` layering | Rejected on the evidence above. |
| D | Fork the schema per vendor | Rejected: defeats a shared spec. |

## 5. Recommended design

### 5.1 The `extensions` map

An optional `extensions` property on OutcomeOrder, FactoryTemplate, HarnessPolicy, LoopContract, MeetingTemplate and ContextPack (not CostEvent or receipts, which are evidence). Keys match `^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$`, at most 16 keys; each value is an object. Core `additionalProperties: false` stays.

Rules:
1. Loom core never reads an extension to decide anything. An extension cannot change a gate result, a policy decision, a price, a ceiling or an acceptance test.
2. An unknown namespace is preserved byte for byte and never interpreted. A namespace with a registered schema is validated; its failure fails validation of that object, not the whole factory.
3. Extensions are part of the document, so they are inside any digest or receipt of it.
4. No secret values; the existing rule applies.

### 5.2 PluginManifest

A new schema, kind `PluginManifest`: `id`, `version`, `specRange`, `protocol` (`loom.exec/v0` only), `capabilities` (`agent.run` only), `command` (argv, no shell), optional `digest`, and `permissions`: `fs.read` and `fs.write` globs, `net` hostnames, `env` names passed through, `spawn`. Unknown keys are rejected; its own `extensions` use the same map.

`loom.exec/v0` is the contract `commandExecutor` already implements, written down once: the request (`phase`, `actor`, `iteration`, `order`, `packs`, `history`) and the result (`summary`, `costUnits`, `verdict`, `actions`, `blocked`). Promoting it to a schema with fixtures is the first implementation step. JSON-RPC (architecture section 7) is not proposed for build; it waits for a capability that needs more than one request per phase.

### 5.3 Declared is not enforced

Each permission is one of three states for a given host and executor, recorded in the receipt:

- **enforced**: the host makes the plugin unable to exceed it (container profile with network `none`, for example).
- **reported**: the plugin tells Loom what it did and Loom checks that after the fact; this is today's behaviour for every non-Claude executor.
- **declared**: only the manifest says so.

Rules: a plugin with no manifest is `reported` at best and may not be used where the harness policy requires `enforced`; a host must refuse to start a plugin if the policy requires a stronger state than the host can give; `declared`-only is allowed only with an explicit flag and the receipt says so. Loom does not claim a plugin was confined unless the state is `enforced`, and today only the Claude Code adapter can reach that, partly (see [sandboxing.md](../sandboxing.md)).

This turns gap 20 from an unstated hole into a stated one. It does not close it: extending enforcement to other agents means extending the container profile, which is separate work.

### 5.4 Conformance

A fixture plugin set (the stub, a small script, and one invalid plugin) and a test that runs one order through two executors and checks both reach the same gate results and both produce valid `loom.exec/v0` output. A broken plugin must fail the phase, not the run.

## 6. Compatibility and migration

`extensions` and PluginManifest are additive; existing documents validate unchanged. The `x-` proposal in `spec/README.md` is replaced by the map. `x-` sidecar kinds (`x-OrderLedger`, `x-FactoryOperations`) are unaffected: they are sidecar files, not keys inside core objects.

## 7. Threat analysis

- **An extension smuggles behaviour.** Core never acts on it (rule 1); a test loads a document with a hostile extension and checks nothing changes.
- **A manifest overstates itself.** Declaration is not enforcement (5.3); the receipt records the state.
- **A plugin binary is swapped.** The optional `digest` is checked when present. Signing and a lockfile are not proposed here.
- **Env leakage.** Only names in `permissions.env` are passed to the plugin.
- **Large or deep extension payloads.** The 16-key bound is in the draft; a size limit on the whole map is an open question.

## 8. Acceptance map for the implementation order

| Check | Test |
|---|---|
| Schemas accept valid and reject invalid `extensions` and manifests | schema examples, two valid and two invalid each |
| A hostile extension changes no decision | runtime test |
| A manifest-less plugin is `reported`, not `enforced` | receipt test |
| A policy requiring `enforced` refuses a `reported` plugin | harness test |
| Two executors produce the same gate results | conformance test |
| A broken plugin fails its phase only | engine test |

## 9. Approval questions

1. Approve option B, a single `extensions` map, and reject custom keywords?
2. Which core objects carry `extensions` (proposed: the six in 5.1)?
3. Approve PluginManifest with `loom.exec/v0` and `agent.run` only, and defer JSON-RPC?
4. Approve the three enforcement states and the rule that a policy may require `enforced`?
5. Is the 16-key bound enough, and do you want a total size limit?
6. Should this RFC's spec change be one implementation order or two (extensions first, manifest second)? I recommend two.

## 10. What this RFC does not claim

It does not claim Loom is vendor-neutral beyond what `loom.exec/v0` already allows, that any non-Claude agent is confined, or that the Ajv results hold for other validators. It adds no dependency.
