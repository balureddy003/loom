# RFC-5: Deferred approvals for headless runs

- **Status:** Draft for maintainer approval. No implementation.
- **Date:** 2026-11-30
- **Order:** ord_000024 (RFC); a separate implementation order follows only after approval.
- **Approval:** pending. This is item 7 step 1, not approval of the design.
- **Depends on:** item 0 (native defer confirmed, with a probe still required); item 1 (fail-closed Cedar hook, PR #40); item 6 (journaled steps and resume, PR #49).
- **Spec edit:** proposed new `Approval` object. **No `spec/` edit has been made.**

## 1. Problem

A headless Claude Code run cannot ask a human a question. Today a Cedar `ask` becomes a `needs-human` stop: the tool call never runs, no structured request exists, and a later rerun starts a fresh phase. That can repeat work, lose the exact call that was blocked, and give a human nothing more useful than a run record and a blocked-tool line.

Claude Code now has a native `defer` decision for exactly this case: in non-interactive `-p` mode, when the turn makes one tool call, the hook can end the turn with that call preserved; `claude -p --resume` can run it later. The native mechanism removes the need for a custom pause-and-queue engine. It does **not** provide the part a factory needs: an approval bound to the exact tool input, an expiry, a different human decider and a file-backed record.

Item 0 verified the native decision from the official docs. It could not verify the deferred JSON output shape, session-id plumbing or hook re-entry on resume. This RFC therefore treats a live probe as implementation gate 0, not as an assumption.

## 2. What is already known, and what is not

**Known (item 0, read 2026-11-29):**

- `PreToolUse` accepts `permissionDecision: "defer"`, only in non-interactive `-p` mode and only when the turn makes a single tool call. The turn ends with the call preserved. This is a real constraint, not a detail: a turn with two tool calls cannot rely on native defer.
- The official changelog documents `claude -p --resume` and `--continue` running a tool call that a hook deferred. `CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME` can turn that off.
- A command hook has `timeout` and `onFailure: "block"`; item 1 already uses both.
- The current adapter (`runtime/bin/adapters/claude-code.mjs`) passes `--no-session-persistence`. Item 0 identified this as incompatible with a resumable session. The adapter also ignores `session_id` in the JSON output.

**Not verified:**

- The exact JSON returned when a turn defers, including whether `session_id` is present and what the wrapper must store.
- Whether the hook fires again on `--resume` with the same `tool_input` and tool call id.
- Where Claude Code writes the persisted session, and whether `CLAUDE_CONFIG_DIR` can redirect it safely.
- Whether `--resume` works when the prompt is not a new user turn. The probe must establish the exact invocation.

**Gate 0 (before any implementation):** run one scripted `claude -p` turn with a hook that returns `defer` for one `Write` call **and no second tool call in that turn**, capture stdout/stderr, `session_id` and the transcript path, then `claude -p --resume <session_id>` and prove that the same call runs once and the hook sees it again. If this cannot be made to work without a fork or an undocumented flag, stop and report; do not substitute a silent custom queue. This probe is a manual gate because it needs the real CLI and login; CI may skip it and say so.

## 3. Goals and non-goals

**Goals**

1. On a Cedar `ask`, write one pending approval file and end the run cleanly with exit 3 and the order stopped. No other tool call runs.
2. Bind the approval to the exact tool call: order, factory, run, session, tool name, action, normalized target and a hash of the exact tool input.
3. Let a named human approve or deny with `loom approvals`. Refuse self-approval, expiry, replay and a changed input.
4. Resume the deferred Claude Code session with `claude -p --resume`, not by re-running the phase, and run exactly the approved call.
5. Keep the policy boundary: an approval can turn an `ask` into an `allow` for that one call. It can never turn a `deny` into an `allow` or widen the tool allowlist.
6. Keep the journal/resume model from item 6: a known defer is not an intent with no result and must not be reported as `resume-unsafe`.
7. Add no dependency, no hosted service and no cross-process daemon.

**Non-goals**

- A general identity system, SSO, or cryptographic signatures on approvals (item 10 and later identity work).
- Approving arbitrary future calls, bulk approvals, or an approval that survives changing the tool input.
- A custom pause-and-queue engine. Native defer is the pause mechanism.
- Gate hardening (item 8), signed receipts (item 10), or a web approvals UI.
- Changing the meaning of `deny` or the existing tool allowlist.

## 4. Options

### Option A — native defer plus a Loom approval object (recommended)

The hook writes the pending approval and returns `defer`; the adapter records the deferred result and session id; a human decides; `loom resume` calls Claude's own `--resume` with a one-call approval env.

**Pros:** uses the vendor's supported pause/resume; no custom process supervision; the exact call is preserved by Claude; the approval layer is small and testable; no new dependency.
**Cons:** depends on an unverified output shape and on session persistence; writes transcripts to disk; the approval object becomes a new spec object; native `defer` is Claude-specific, so another adapter needs its own pause capability later.

### Option B — custom pause-and-queue

The hook denies the call, writes a queue entry, the engine stops, and a later run recreates the tool call from the queue.

**Pros:** adapter-independent; no dependency on Claude session persistence.
**Cons:** recreating a tool call exactly is hard, especially for `Edit`/`Write` inputs; it duplicates the native mechanism item 0 found; it needs its own process/session protocol and is more code than item 7 can justify. Rejected after item 0.

### Option C — deny and rerun the whole phase

The hook denies, the run stops, a human edits policy or performs the action, and the phase runs again.

**Pros:** simplest; no new approval state.
**Cons:** repeats completed tool calls and can duplicate side effects; does not run exactly the blocked call; the acceptance test cannot pass. Rejected.

### Option D — external approval service

**Pros:** could provide real identity and notifications.
**Cons:** violates local-first, adds a service and a trust boundary, and is outside item 7. Rejected for this order.

## 5. Recommended design (Option A)

### 5.1 Flow

```text
agent tool call
  -> Cedar check
       deny  -> deny, run stops as today
       allow -> allow, run proceeds
       ask   -> hook writes approvals/pending/<id>.yaml
                hook returns permissionDecision: defer
                Claude ends the turn with the call preserved
  -> adapter records sessionId + approvalId, returns deferred
  -> engine writes x-StepDeferred at this step, stops with stopped-approval, exit 3
  -> human: loom approvals approve <id> --by <name>
  -> loom resume <order> --session <sessionId>
  -> same hook, now with LOOM_APPROVAL_FILE
       policy deny -> deny (approval never overrides deny)
       policy ask + exact valid approval -> allow this one call
       changed/expired/used/denied -> no allow
  -> the tool runs; Claude continues; normal journal/result path resumes
```

### 5.2 Approval object

A pending approval is a YAML file at:

```text
factories/<factory>/approvals/pending/<approval-id>.yaml
factories/<factory>/approvals/decided/<approval-id>.yaml
```

`approvals/` is deliberately **outside `orders/`**. The current loom-core harness policy allows agent writes under `factories/loom-core/orders/**`; putting approvals there would let the agent write its own permission. `approvals/` is default-deny for agent writes and is written only by the hook/CLI, which run outside the agent's tool allowlist. This is a security requirement, not a layout preference.

The object (draft schema in `docs/rfcs/approval.schema.draft.json`):

| Field | Meaning |
|---|---|
| `kind` | `Approval` |
| `specVersion` | `0.1.0` |
| `id` | `apr_<uuid>`, unique and never reused |
| `order`, `factory`, `runId` | Bind the approval to one order and one run |
| `sessionId` | The Claude Code session to resume; taken from the hook payload and confirmed by the adapter |
| `phase`, `iteration` | Optional context for the human |
| `tool`, `action` | Claude tool name and normalized harness action |
| `target` | Normalized harness target; display and additional binding |
| `inputHash` | SHA-256 of canonical JSON of the exact `tool_input` |
| `inputPreview` | Optional redacted, bounded preview for review; never a secret |
| `requestedAt`, `expiresAt` | UTC timestamps; expiry checked at decision and resume |
| `requestedBy` | The principal that ran the order (the run principal) |
| `decision` | `pending`, `approved` or `denied` |
| `decider` | Human name/id when decided; `null` while pending |
| `decidedAt` | When the decision was recorded |
| `reason` | Optional human note, especially for deny |
| `hash` | Self-hash of the object without `hash`; tamper-evident, not a signature |

`inputHash` is computed with the existing `digestValue({ ...tool_input })` canonical JSON from item 4, producing 64 lowercase hex characters. The hash is of the **raw tool input** as the hook received it, not of the target or the preview. `tool`, `action`, `target`, `order`, `runId` and `sessionId` are checked separately, so two tools with the same input cannot share an approval.

`target` is the normalized harness target from `toHarnessAction`, not a second source of truth. A changed symlink or file still goes through the path guard at execution; the approval is not a path capability.

### 5.3 Decision file and audit

- The pending file is immutable after creation.
- `loom approvals approve|deny` writes a new decided file with the same id and all request fields, then removes the pending file. If a crash leaves both, `list` treats the decided file as authoritative and warns about the duplicate.
- The decision also appends an `x-ApprovalDecided` record to `factories/<factory>/audit/approvals.ndjson` with the request hash, decision, decider, timestamp and reason. The file is hash-chained by item 4 and checked by `loom audit verify`.
- A one-shot use marker is created at `factories/<factory>/approvals/used/<id>.json` with `open(..., "wx")` **before** the hook returns `allow`. If the process dies after the marker and before the tool runs, the approval is burned; a new approval is required. This is deliberately fail-closed.
- The `used/` marker is runtime state, not part of the `Approval` spec object. `approvals/` is local runtime state and should be ignored by git; it is not the spec.

### 5.4 Hook behaviour

The existing fail-closed hook stays the decision point. It evaluates Cedar first and only handles `ask` when the policy actually returned `ask`.

| Cedar + approval state | Hook result |
|---|---|
| `deny` | `deny`; an approval file is ignored |
| `allow` | `allow` as today; no approval needed |
| `ask`, no `LOOM_APPROVAL_FILE` | write pending, return `defer` |
| `ask`, approval matches tool/action/target/order/run/session/inputHash, approved, unexpired, unused | create used marker, return `allow` for this call |
| `ask`, input changed | do **not** use the old approval; write a new pending request and return `defer` |
| `ask`, approval expired/denied/used | `deny` with a reason; no new request is created automatically |
| `ask`, approval malformed or hash mismatch | `deny`; never fall back to allow |
| hook error/timeout | exit 2 / `onFailure: block`, as item 1 |

The hook receives `LOOM_APPROVAL_FILE` only from the resume adapter path, not from an ordinary run. A stale approval in the folder is never picked up by filename scanning.

### 5.5 Expiry and one-shot rules

- Default lifetime: **24 hours** from `requestedAt`. The request sets the default; a human may shorten it, not extend it beyond **7 days**.
- `expiresAt` is checked when the decision is written and again when the hook is about to allow. An expired approval is refused, not silently renewed.
- An approval is one-shot per request. A second identical tool call needs a second approval; this avoids a long-lived capability.
- Clock source is the runtime clock; tests inject a fixed clock. Clock skew on a local machine is a documented limit, not a security boundary.

### 5.6 Separation of duties

- `requestedBy` is the **run principal**: the local identity that started the run (`git config user.name` or the OS user, recorded in the run record). It is not the agent's model name.
- `decider` is supplied by `loom approvals approve|deny --by <name>`; if omitted, the CLI uses the local git/OS identity.
- The CLI refuses a decision when `normalize(decider) === normalize(requestedBy)`, including case and surrounding whitespace.
- This is a local, self-declared check. It prevents accidental self-approval in the normal workflow; it does **not** authenticate a human. A local operator can edit files. Strong identity and signed approvals are explicitly later work.

### 5.7 Session persistence and privacy

Native resume requires a persisted session. The adapter must stop passing `--no-session-persistence` on the deferred path and capture `session_id` from the JSON result. The recommended setup is a dedicated, `0700` directory under the factory's audit area, passed as `CLAUDE_CONFIG_DIR`, with the session id recorded in the approval and the journal.

This writes the conversation transcript to disk. It can contain repository content, tool output and prompt text. The RFC asks the maintainer to approve:

- the directory and its retention (delete after the order is accepted, or keep for audit);
- whether the transcript may be committed (recommended: no; local runtime state only);
- whether a run that does not use approval should keep `--no-session-persistence`.

If the probe shows that `CLAUDE_CONFIG_DIR` cannot safely redirect the transcript, the implementation must stop and report rather than silently writing to the user's home directory.

### 5.8 Journal and state

Item 6's journal is extended with one runtime record kind, not a spec change:

```yaml
kind: x-StepDeferred
order: ord_000024
iteration: 1
step: act
idempotencyKey: <same key as the intent>
approvalId: apr_...
sessionId: ...
at: ...
hash: ...
prevHash: ...
```

- The existing `x-StepIntent` is written before the adapter call, as item 6 requires.
- On a decision to defer, the adapter returns `{ deferred: true, approvalId, sessionId }`; the engine appends `x-StepDeferred` and no `x-StepResult` because the tool did not run.
- `pendingFor`/`resultFor` in the journal interface must treat a position with `x-StepDeferred` as **known deferred**, not as "intent with no result" and not as completed. This avoids a false `resume-unsafe`.
- The run stops `stopped-approval`, records `needsHuman: true`, `approvalId`, `sessionId` and the pending path in the run record, leaves the order `stopped` and exits 3.
- After approval, `loom resume` must accept a `stopped` order only when a valid approved `x-StepDeferred` exists, move it to `in-progress`, and use the recorded session. Ordinary item 6 resume still requires `in-progress`.
- On the resumed call, item 5's cost plugin reserves again before the adapter and settles after it. The deferred attempt settled zero or released its hold; it did not spend.
- A deferred call that is resumed and then crashes is an intent/result crash window again; item 6's `resume-unsafe` is correct there.

### 5.9 CLI

```text
loom approvals list [--order <id>] [--state pending|approved|denied|expired|used]
loom approvals show <approval-id>
loom approvals approve <approval-id> --by <name> [--note <text>]
loom approvals deny <approval-id> --by <name> --reason <text>
loom resume <order> --session <session-id> [--approval <approval-id>]
```

`list` and `show` never print a raw secret; `show` prints the normalized target, tool, action, hash and the redacted input preview, and marks every redacted field. `approve` and `deny` refuse an expired, already decided or self-approved request. `resume` refuses a missing, denied, expired, used or mismatched approval before starting any adapter.

The prompt's `--resume <session_id>` is represented here as `--session <session_id>` on the existing `loom resume` command, because `--resume` would collide with the command name. This is approval question 7; the implementation must not guess.

## 6. Draft JSON Schema

[`docs/rfcs/approval.schema.draft.json`](approval.schema.draft.json) is a JSON Schema 2020-12 draft. It is intentionally outside `spec/`; no validator in `spec/` loads it. It models the object above, including conditional rules:

- `pending`: `decider` is null and `decidedAt` is absent.
- `approved` / `denied`: `decider` is a non-empty string and `decidedAt` is required.
- `hash` and `inputHash` are 64 lowercase hex characters.
- `expiresAt` must be later than `requestedAt`; the writer enforces this because JSON Schema cannot compare two timestamps.

The draft deliberately does **not** put `usedAt` in the object; one-shot use is a separate marker so a decided approval stays immutable.

## 7. Threat analysis

| Threat | Control | Residual risk |
|---|---|---|
| Approval reused for a different tool input | `inputHash` over canonical `tool_input`; tool, action, target, order, run and session checked separately; changed input gets a new pending request | A hash collision is assumed infeasible; a human could approve a preview that hides a malicious field, so the CLI must show every field and mark redactions |
| Approval replayed | Decided file plus `used/` marker created with `wx` before allow; one-shot; session id bound | If the process dies after the marker but before the call, the approval is burned and a human must approve again |
| Approval used on another order/run | `order`, `factory`, `runId` and `sessionId` required and compared | A copied file with edited fields is detected by the self-hash; there is no signature |
| Approval overrides a policy deny | Hook evaluates Cedar first; only `ask` is eligible; `deny` always wins | A bug in the hook could still allow; tests must include deny-plus-approval |
| Self-approval | `requestedBy` vs `decider` comparison; CLI refuses equal normalized names | Names are self-declared; a local operator can edit files. No real authentication in item 7 |
| Expired approval | `expiresAt` checked at decision and at allow; default 24h, max 7d | Clock skew; a tool that starts just before expiry may finish after it. Expiry is a decision-time gate, not a lease |
| Symlink/path change after approval | Target is normalized; harness re-resolves the real path and evaluates at execution; approval never bypasses path guard | Classic TOCTOU remains for a mutable filesystem; approval is not a filesystem capability |
| Approval file tampering | `hash` self-check plus item 4 audit line; `approvals/` is outside the agent's write scope | A local writer can rewrite both file and audit chain; signed approvals are item 10 |
| Agent writes its own approval | Path under `factories/<factory>/approvals/`, which the current policy does not allow agents to write; no `orders/**` path | A future policy change could widen this; a policy test must assert it stays protected |
| Transcript leakage | Dedicated `0700` session directory; documented retention; no commit; no raw secret in approval | Claude may write more than expected; the probe and a review of the directory contents are required |
| Prompt injection in the tool input | Human sees the exact target and a structured preview before deciding; approval is per call | A human can still rubber-stamp; approval is not a content judge |
| Turn makes two tool calls, so native defer is unavailable | The engine prompts for one call at a time; gate 0 proves the single-call case; if Claude emits a multi-call turn, fail closed and report, do not guess a queue | A prompt can be ignored; a future adapter may need an explicit tool-call budget. This is the main scope risk |
| Two resumes race | `used/` marker is atomic; one wins; the other refuses | Item 6 still has no cross-process resume lock; a loser should fail closed |

## 8. Compatibility and migration

- Existing `ask` behaviour stays until the new path is enabled. The implementation should make native defer opt-in (`--defer-approvals` or a documented env) for one release, then decide whether to make it the default. Existing tests that expect `stopped-needs-human` must keep passing in the default mode.
- Existing approvals do not exist, so there is no migration. The draft schema is versioned `0.1.0` and lives outside `spec/` until approved.
- The journal gains `x-StepDeferred`; old journals without it are unaffected. `loom resume` keeps its item 6 rules for normal runs.
- `--no-session-persistence` changes only on the deferred path; a run without approval can keep it. This is a per-run privacy choice, not a global default.
- No new dependency, no new service, no change to `deny`, no change to the harness tool allowlist.

## 9. Acceptance-test mapping

| Item 7 acceptance condition | Planned test |
|---|---|
| An `ask` produces a pending file and a clean stop | Fake hook + fake adapter: assert one pending YAML, order `stopped`, outcome `stopped-approval`, exit 3, zero tool calls, run record names the file |
| Approving then resuming runs exactly that call and no other | Fake Claude session: assert one resumed invocation with `--resume`, one tool call, no other tool calls, normal result follows |
| A changed input is not covered by an earlier approval | Approve input A, run resume with input B; assert hash mismatch, no allow, a new pending request (or deny) and no call |
| An expired approval is refused | Approve with `expiresAt` in the past; assert CLI/hook refuse before adapter, no call |
| Denied approval never resumes | Deny, then resume; assert refusal, no adapter call, order stays stopped |
| Self-approval is refused | Approve with `--by` equal to `requestedBy`; assert non-zero, no decided file |
| Policy deny cannot be approved | Cedar deny plus valid approval; assert deny and no call |
| Deferred step is not `resume-unsafe` | Seed `x-StepIntent` + `x-StepDeferred`; `loom resume` recognizes the defer; no false unsafe stop |
| Session id and transcript handling | Probe captures `session_id`; adapter records it; session directory is `0700`; no `--no-session-persistence` on the deferred path |
| Journal and audit integrity | `loom audit verify` over `approvals.ndjson` and the journal; tampered approval hash rejected; one used marker |
| Existing checks | full runtime suite, typecheck, lint, root tests, spec validate, links, `git diff --check` |

## 10. Approval questions

1. **Scope:** approve the shrunken native-defer design and drop the custom pause-and-queue engine. This relies on single-tool-call turns; gate 0 must prove it. If the probe fails, stop and report; do not silently fall back. **Recommended: yes.**
2. **New spec object:** approve `Approval` as a new spec object and the draft schema fields/path in this RFC. The implementation will edit `spec/` only after this approval. **Recommended: yes.**
3. **Input review:** approve storing `inputHash` plus a **redacted, bounded `inputPreview`**, with `loom approvals show` printing every field and marking redactions. The alternative is hash-only, which is safer to store but not reviewable. **Recommended: redacted preview.**
4. **Session persistence:** approve removing `--no-session-persistence` on the deferred path and using a dedicated `0700` session directory. Confirm the retention policy (delete after acceptance or keep for audit) and that transcripts are never committed. **Recommended: local, `0700`, delete on acceptance, never commit.**
5. **Expiry and one-shot:** approve a default 24-hour expiry, a maximum 7 days and one-shot use. **Recommended: yes.**
6. **Separation of duties:** approve `requestedBy` = run principal, `decider` from `--by`, equal names refused, with the explicit limit that this is self-declared and not authenticated. **Recommended: yes.**
7. **CLI and resume syntax:** approve `loom resume <order> --session <session_id> --approval <id>` (instead of a literal `--resume` flag, which collides with the command). **Recommended: yes.**
8. **Stop and evidence:** approve `stopped-approval` as a designed stop (exit 3, `needsHuman: true`) and `x-StepDeferred` in the journal. Should this expected wait also write an exception card? **Recommended: no card; the pending approval plus run record is the artifact.**

Until these are answered, implementation is blocked. A `proceed` that only accepts the scope shrink is not approval of the schema, session policy or identity limits.

## 11. Implementation sequence (after approval, one order)

1. **Gate 0 probe:** real Claude Code defer/resume; record the stdout shape, session id and transcript path. Stop if it does not work.
2. **Spec change:** add the approved `Approval` schema and a valid/invalid fixture; update the schema index/docs. This is the only `spec/` edit and it is gated by question 2.
3. **Approval store:** pending/decided/used files, self-hash, atomic write, audit line, list/show/approve/deny and SoD/expiry checks.
4. **Hook:** defer on ask; exact-match allow on resume; deny/expired/used paths; no policy-deny override; policy test proving the agent cannot write approvals.
5. **Adapter:** capture `session_id`, persist the session in the approved directory, invoke `--resume`, and return the deferred result. Keep the no-approval path unchanged.
6. **Engine/journal:** `x-StepDeferred`, `stopped-approval`, resume from `stopped` with an approved defer, one-shot use, no false `resume-unsafe`.
7. **Docs and inspection:** approvals, threat limits, retention, CLI; run the full checks and a manual real-CLI probe; record cost.

## 12. Decision record

Pending. This draft is not approved. The maintainer's "proceed" selected the native-defer scope; it did not approve the Approval schema, session persistence, identity model or expiry values.
