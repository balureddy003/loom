import assert from "node:assert/strict";
import { createHash, verify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pilotRepository, PilotError } from "../lib/pilot-server";
import { verifyPilotReceipt } from "../lib/receipt-verifier";
import { templateOptionLabel, type PilotIntent } from "../lib/pilot-contract";

test("shared pilot isolates roles, reconciles every attempt, and persists a verifiable receipt", async t => {
  const directory = mkdtempSync(join(tmpdir(), "loom-pilot-test-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const repository = pilotRepository(directory);
  const { invitations, view } = repository.create({ coordinator: "Morgan", executor: "Alex", reviewer: "Sam" });
  const id = view.order.id;
  const read = () => repository.read(id, invitations.coordinator);
  const send = (role: keyof typeof invitations, intent: PilotIntent, version = read().version) =>
    repository.command(id, invitations[role]!, { version, intent });
  const order = (action: Extract<PilotIntent, { kind: "order" }>["action"]) => ({ kind: "order" as const, action });
  const submit = (content: string, incurred: number, label: string) => {
    const sha256 = createHash("sha256").update(content).digest("hex");
    return { sha256, intent: order({ kind: "submit", evidence: "Packet submitted", incurred, costSource: label, packet: { name: "handoff.txt", text: content, sha256 } }) };
  };
  const is = (status: number) => (error: unknown) => error instanceof PilotError && error.status === status;

  assert.throws(() => repository.read(id, "invalid"), is(401));
  await assert.rejects(send("reviewer", order({ kind: "assign", executor: "human" })), is(409));
  await send("coordinator", order({ kind: "assign", executor: "human" }));
  await assert.rejects(send("coordinator", order({ kind: "assign", executor: "human" }), 0), is(409));
  const v1 = submit("Access matrix verified.", 4.5, "TIME-001");
  await send("executor", v1.intent);
  await send("reviewer", order({ kind: "review", revision: 1, packetDigest: v1.sha256, checked: [0], accept: false, note: "Add training instructions." }));
  await send("coordinator", { kind: "ledger", revision: 1, amount: 4.5, source: "TIME-001" });
  const stopped = await send("coordinator", order({ kind: "assign", executor: "human" }));
  assert.equal(stopped.view.order.status, "stopped");
  await send("coordinator", order({ kind: "amend", ceiling: 10, reason: "Second attempt approved" }));
  await send("coordinator", order({ kind: "assign", executor: "human" }));
  const v2 = submit("Access matrix verified. Training instructions included.", 5, "TIME-002");
  await send("executor", v2.intent);
  const accept = order({ kind: "review", revision: 2, packetDigest: v2.sha256, checked: [0, 1], accept: true, note: "", costReviewed: true });
  await assert.rejects(send("executor", accept), is(403));
  await assert.rejects(send("reviewer", accept), is(409));
  await assert.rejects(send("reviewer", { kind: "ledger", revision: 2, amount: 5, source: "TIME-002" }), is(403));
  await send("coordinator", { kind: "ledger", revision: 2, amount: 4, source: "TIME-002" });
  await assert.rejects(send("reviewer", accept), is(409));
  await send("coordinator", { kind: "ledger", revision: 2, amount: 5, source: "TIME-002" });
  await send("reviewer", accept);

  const reloaded = pilotRepository(directory).read(id, invitations.executor);
  assert.equal(reloaded.order.receipt?.reviewer, "Sam");
  assert.equal(reloaded.order.receipt?.total, 950);
  assert.equal(reloaded.order.receipt?.packetDigest, v2.sha256);
  assert.equal(reloaded.order.attempts[0].decision?.note, "Add training instructions.");
  const signed = reloaded.signedReceipt!;
  const signature = Buffer.from(signed.signature, "base64");
  assert.ok(verify(null, Buffer.from(signed.payload), signed.publicKey, signature));
  assert.ok(!verify(null, Buffer.from(signed.payload.replace("TIME-002", "ALTERED")), signed.publicKey, signature));
  assert.ok(!JSON.stringify(reloaded).includes(invitations.coordinator));
  const bytes = new TextEncoder().encode("Access matrix verified. Training instructions included.").buffer;
  assert.equal((await verifyPilotReceipt(JSON.stringify(signed), reloaded.signerFingerprint, bytes)).packetChecked, true);
  await assert.rejects(verifyPilotReceipt(JSON.stringify(signed), "0".repeat(64)), /does not match the supplied fingerprint/);
  await assert.rejects(verifyPilotReceipt(JSON.stringify(signed), reloaded.signerFingerprint, new ArrayBuffer(0)), /does not match the accepted revision/);
});


test("continuity requires an approved recovery baseline for every assignment", async t => {
  const directory = mkdtempSync(join(tmpdir(), "loom-continuity-test-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const repository = pilotRepository(directory);
  const { invitations, view } = repository.create({ template: "continuity", coordinator: "Morgan", executor: "Alex", reviewer: "Sam" });
  const id = view.order.id;
  const send = (role: keyof typeof invitations, intent: PilotIntent) =>
    repository.command(id, invitations[role]!, { intent, version: repository.read(id, invitations[role]!).version });
  const assign = { kind: "order", action: { kind: "assign", executor: "human" } } as const;
  await assert.rejects(send("coordinator", assign), /Approve a recovery baseline/);
  await assert.rejects(send("executor", { kind: "baseline", reference: "runbook-v2" }), /Only the coordinator/);
  await send("coordinator", { kind: "baseline", reference: "runbook-v2" });
  await send("coordinator", assign);
  const text = "Ownership is known. Recovery steps need evidence.";
  const sha256 = createHash("sha256").update(text).digest("hex");
  await send("executor", { kind: "order", action: { kind: "submit", evidence: text, incurred: 4, costSource: "TIME-1",
    packet: { name: "handover.txt", text, sha256 } } });
  await send("reviewer", { kind: "order", action: { kind: "review", revision: 1, packetDigest: sha256,
    checked: [0], accept: false, note: "Show recovery." } });
  await assert.rejects(send("coordinator", assign), /Approve a recovery baseline for this revision/);
  await send("coordinator", { kind: "baseline", reference: "runbook-v3" });
  const next = await send("coordinator", assign);
  assert.equal(next.view.order.status, "assigned");
  assert.deepEqual(next.view.baselines.map(b => b.reference), ["runbook-v2", "runbook-v3"]);
});

test("published revisions pin customer sign-off and route rejections back to configuration", async t => {
  const directory = mkdtempSync(join(tmpdir(), "loom-template-test-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const repository = pilotRepository(directory);
  const people = { coordinator: "Morgan", executor: "Alex", reviewer: "Sam", customer: "Customer" };
  const owner = repository.create(people);
  const publish = (input: unknown) => repository.publish(owner.view.order.id, owner.invitations.coordinator, input);
  const draft = { base: "onboarding", label: "Customer handoff", station: "Configure customer workspace",
    criteria: ["Roles are correct", "Training is complete"], ceiling: 12, customerSignOff: true };
  assert.throws(() => repository.publish(owner.view.order.id, owner.invitations.executor, draft), /Only the coordinator/);
  const first = publish(draft);
  assert.throws(() => publish({ ...draft, label: "  customer   HANDOFF " }), /name is already in use/);
  assert.throws(() => publish({ ...draft, label: "Customer onboarding" }), /name is already in use/);
  const legacyDuplicate = { ...first, id: "11111111-1111-1111-1111-111111111111" };
  assert.match(templateOptionLabel(first, [first, legacyDuplicate]), new RegExp(first.id.slice(0, 8)));
  assert.match(templateOptionLabel(legacyDuplicate, [first, legacyDuplicate]), /11111111/);
  const start = (version: number) => repository.create({ ...people, templateId: first.id, templateVersion: version });
  const order = start(first.version);
  const second = publish({ ...draft, id: first.id, version: first.version, customerSignOff: false, criteria: ["New check"] });
  assert.throws(() => publish({ ...draft, id: first.id, version: 1 }), /newer revision/);
  assert.equal(repository.listTemplates().find(template => template.id === first.id)?.version, 2);
  assert.throws(() => start(first.version), /newer template revision/);
  assert.equal(start(second.version).invitations.customer, undefined);
  const id = order.view.order.id;
  const read = () => repository.read(id, order.invitations.coordinator);
  const send = (role: keyof typeof order.invitations, intent: PilotIntent) =>
    repository.command(id, order.invitations[role]!, { intent, version: read().version });
  const assign = { kind: "order", action: { kind: "assign", executor: "human" } } as const;
  const packet = { name: "handoff.txt", text: "Workspace configured", sha256: createHash("sha256").update("Workspace configured").digest("hex") };
  const submit = () => send("executor", { kind: "order", action: { kind: "submit", packet, evidence: "Workspace configured", incurred: 4, costSource: "TIME" } });
  assert.deepEqual(read().order.criteria, draft.criteria);
  assert.equal(read().template?.version, 1);
  await send("coordinator", assign);
  await submit();
  const signOff = { kind: "customer", revision: 1, packetDigest: packet.sha256, approved: false, note: "Fix training." } as const;
  await assert.rejects(send("reviewer", signOff), /Only the customer/);
  await assert.rejects(send("reviewer", { kind: "order", action: { kind: "review", revision: 1, packetDigest: packet.sha256,
    checked: [], note: "Return", accept: false } }), /Customer sign-off is required/);
  const returned = await send("customer", signOff);
  assert.match(returned.message, /returned revision 1 to Configure customer workspace/);
  assert.equal(returned.view.order.status, "returned");
  assert.equal(returned.view.order.attempts[0].decision?.reviewer, "Customer");
  await send("coordinator", assign);
  await submit();
  await assert.rejects(send("customer", { ...signOff, approved: true }), /current revision/);
  await send("customer", { ...signOff, revision: 2, approved: true, note: "" });
  for (const revision of [1, 2]) await send("coordinator", { kind: "ledger", revision, amount: 4, source: "TIME" });
  const accepted = await send("reviewer", { kind: "order", action: { kind: "review", revision: 2, packetDigest: packet.sha256,
    checked: [0, 1], note: "", costReviewed: true, accept: true } });
  assert.equal(accepted.view.order.receipt?.total, 800);
  const proof = JSON.parse(accepted.view.signedReceipt!.payload);
  assert.equal(proof.template.version, 1);
  assert.deepEqual(proof.customerDecisions.map((decision: { approved: boolean }) => decision.approved), [false, true]);
});
