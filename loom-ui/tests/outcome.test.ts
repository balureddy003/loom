import assert from "node:assert/strict";
import test from "node:test";
import { makeOutcome, OUTCOME_TEMPLATES, totalUnits, transition, type Outcome, type OutcomeAction, type OutcomeRole } from "../lib/outcome";

const at = "2026-12-13T10:00:00Z";
const initial = () => makeOutcome("1", { ...OUTCOME_TEMPLATES.onboarding, template: "onboarding", criteria: [...OUTCOME_TEMPLATES.onboarding.criteria] }, at);
const apply = (order: Outcome, action: OutcomeAction, role: OutcomeRole) => transition(order, action, role, at).order;

test("order preserves a rejected submission and includes it in the accepted cost", () => {
  let order = apply(initial(), { kind: "assign", executor: "human" }, "coordinator");
  order = apply(order, { kind: "submit", evidence: "Packet with no training material." }, "executor");
  order = apply(order, { kind: "review", revision: 1, checked: [0], note: "Add training material.", accept: false }, "reviewer");
  order = apply(order, { kind: "assign", executor: "human" }, "coordinator");
  assert.equal(order.status, "stopped");
  assert.equal(totalUnits(order), 500);
  order = apply(order, { kind: "assign", executor: "agent" }, "coordinator");
  order = apply(order, { kind: "submit", evidence: "Revised packet." }, "executor");
  order = apply(order, { kind: "review", revision: 2, checked: [0, 1], note: "", accept: true }, "reviewer");
  assert.equal(order.attempts[0].evidence, "Packet with no training material.");
  assert.equal(order.attempts[0].decision?.note, "Add training material.");
  assert.equal(order.receipt?.revision, 2);
  assert.equal(order.receipt?.total, 700);
});

test("review rejects the executor, an outdated revision, and unchecked criteria", () => {
  let order = apply(initial(), { kind: "assign", executor: "vendor" }, "coordinator");
  order = apply(order, { kind: "submit", evidence: "Handoff packet." }, "executor");
  const accept = { kind: "review", revision: 1, checked: [0, 1], note: "", accept: true } as const;
  assert.equal(apply(order, { ...accept, checked: [0, 1] }, "executor"), order);
  assert.equal(apply(order, { ...accept, revision: 0, checked: [0, 1] }, "reviewer"), order);
  assert.equal(apply(order, { ...accept, checked: [0] }, "reviewer"), order);
});

test("review and receipt identify the packet submitted with the current revision", () => {
  const packet = { name: "handoff.md", text: "Training checklist", sha256: "a".repeat(64) };
  let order = apply(initial(), { kind: "assign", executor: "human" }, "coordinator");
  order = apply(order, { kind: "submit", evidence: "Handoff packet", packet }, "executor");
  const decision = { kind: "review", revision: 1, checked: [0, 1], note: "", accept: true } as const;
  assert.equal(apply(order, { ...decision, checked: [0, 1], packetDigest: "b".repeat(64) }, "reviewer"), order);
  order = apply(order, { ...decision, checked: [0, 1], packetDigest: packet.sha256 }, "reviewer");
  assert.equal(order.attempts[0].packet?.text, packet.text);
  assert.equal(order.receipt?.packetDigest, packet.sha256);
});
