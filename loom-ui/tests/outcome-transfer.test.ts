import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { makeOutcome, OUTCOME_TEMPLATES, totalUnits, transition, type Outcome } from "../lib/outcome";
import { canReplaceHandoff, readHandoff, serializeHandoff } from "../lib/outcome-transfer";

test("handoff round trip preserves packet, decision and incurred cost and refuses stale or tampered history", async () => {
  const at = "2026-12-13T10:00:00.000Z";
  const draft = { ...OUTCOME_TEMPLATES.onboarding, template: "onboarding" as const, criteria: [...OUTCOME_TEMPLATES.onboarding.criteria] };
  const initial: Outcome = { ...makeOutcome("0046", draft, at), transfer: { key: crypto.randomUUID(), at, draft, steps: [] } };
  const assigned = transition(initial, { kind: "assign", executor: "human" }, "coordinator", at).order;
  const text = "Approved workspace and training.";
  const sha256 = createHash("sha256").update(text).digest("hex");
  const submitted = transition(assigned, { kind: "submit", evidence: "Ready", packet: { name: "handoff.txt", text, sha256 }, incurred: 4.5, costSource: "Time log" }, "executor", at).order;
  const exported = (order: Outcome) => serializeHandoff(order.transfer!);
  assert.equal(JSON.parse(exported(submitted)).authentication, "unsigned");
  assert.ok((await readHandoff(JSON.stringify({ version: 1, ...submitted.transfer }))).transfer);
  await assert.rejects(() => readHandoff(exported(submitted).replace('"unsigned"', '"signed"')), /not a valid Loom handoff/);
  const imported = await readHandoff(exported(submitted));
  const accepted = transition(imported, { kind: "review", revision: 1, checked: [0, 1], accept: true, note: "", packetDigest: sha256 }, "reviewer", at).order;
  const returned = await readHandoff(exported(accepted));
  assert.equal(totalUnits(returned), 450);
  assert.equal(returned.receipt?.packetDigest, sha256);
  assert.ok(canReplaceHandoff(submitted, returned));
  assert.ok(!canReplaceHandoff(returned, submitted));
  await assert.rejects(() => readHandoff(exported(accepted).replace(text, "Altered packet.")), /packet checksum does not match/);
  // An internally consistent unsigned edit can still load as an imported demo.
  const edit = "Altered packet.";
  const recomputed = createHash("sha256").update(edit).digest("hex");
  const modified = await readHandoff(exported(accepted).replace(text, edit).replaceAll(sha256, recomputed));
  assert.equal(modified.attempts[0].packet?.text, edit);
  assert.ok(!canReplaceHandoff(returned, modified));
});

test("copy validation refuses conflicting decisions, malformed timestamps and invented criterion indices", async () => {
  const at = "2026-12-13T10:00:00.000Z";
  const draft = { ...OUTCOME_TEMPLATES.onboarding, template: "onboarding" as const, criteria: [...OUTCOME_TEMPLATES.onboarding.criteria] };
  const initial: Outcome = { ...makeOutcome("0046", draft, at), transfer: { key: crypto.randomUUID(), at, draft, steps: [] } };
  const assigned = transition(initial, { kind: "assign", executor: "human" }, "coordinator", at).order;
  const ready = transition(assigned, { kind: "submit", evidence: "Ready", incurred: 4, costSource: "Time log" }, "executor", at).order;
  const accepted = transition(ready, { kind: "review", revision: 1, checked: [0, 1], note: "", accept: true, costReviewed: true }, "reviewer", at).order;
  const returned = transition(ready, { kind: "review", revision: 1, checked: [0], note: "Add training.", accept: false }, "reviewer", at).order;
  assert.equal((await readHandoff(JSON.stringify({ version: 1, ...accepted.transfer }))).attempts[0].decision?.costReviewed, true);
  assert.ok(!canReplaceHandoff(accepted, returned));
  await assert.rejects(() => readHandoff(JSON.stringify({ version: 1, ...assigned.transfer, at: "2026-02-30T10:00:00.000Z" })));
  const invalid = { ...accepted.transfer, steps: [...ready.transfer!.steps, {
    role: "reviewer", at, action: { kind: "review", revision: 1, checked: [0, 1, 99], note: "", accept: true },
  }] };
  await assert.rejects(() => readHandoff(JSON.stringify({ version: 1, ...invalid })));
});

test("an incurred overrun survives rework and blocks additional commitments", () => {
  const at = "2026-12-13T10:00:00.000Z";
  const draft = { ...OUTCOME_TEMPLATES.onboarding, template: "onboarding" as const, criteria: [...OUTCOME_TEMPLATES.onboarding.criteria] };
  const assigned = transition(makeOutcome("0046", draft, at), { kind: "assign", executor: "human" }, "coordinator", at).order;
  const submission = transition(assigned, { kind: "submit", evidence: "Ready", incurred: 10, costSource: "Time log" }, "executor", at);
  assert.match(submission.message, /exceeded the ceiling/);
  const returned = transition(submission.order, { kind: "review", revision: 1, checked: [0], note: "Add training.", accept: false }, "reviewer", at).order;
  const stopped = transition(returned, { kind: "assign", executor: "agent" }, "coordinator", at).order;
  assert.equal(stopped.status, "stopped");
  assert.equal(stopped.attempts.length, 1);
  assert.equal(totalUnits(stopped), 1000);
});
