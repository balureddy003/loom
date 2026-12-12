import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, ROLES } from "../lib/wb/policy";
import { reduce } from "../lib/wb/lifecycle-rules";
import { initialLc, type Ctx } from "../lib/wb/lifecycle-data";
import { nextStep } from "../lib/wb/next-step";

const ctx = (over: Partial<Ctx> = {}): Ctx => ({
  at: "t", by: "tester", role: "owner", ev: () => true, evAll: true, delivered: true, planTasks: 3,
  docTypes: [], docStates: {}, devOpen: true, fallback: false, docsPublished: true, runbookPublished: true, knowledgeIngested: true,
  repoGranted: true, approved: [], gates: { development: null, staging: "closed in test", production: "closed in test" }, ...over,
} as Ctx);

test("roles: a QA engineer cannot approve delivery; the CTO can", () => {
  assert.equal(decide("qa", "delivery.approve").allow, false);
  assert.equal(decide("cto", "delivery.approve").allow, true);
});

test("roles: every role may ask and explore", () => {
  for (const r of Object.keys(ROLES) as (keyof typeof ROLES)[]) { assert.ok(decide(r, "ask").allow); assert.ok(decide(r, "explore").allow); }
});

test("release: a closed factory gate blocks approval", () => {
  const out = reduce(initialLc(), "rel.approve", { env: "staging" }, ctx());
  assert.match(out.notice?.text ?? "", /gate is closed/);
  assert.equal(out.s.rel.approved.length, 0);
});

test("release: deploying to staging needs an approval first, and the gate is checked before that", () => {
  const open = ctx({ gates: { development: null, staging: null, production: "closed in test" } });
  const s = { ...initialLc(), rel: { ...initialLc().rel, build: "build-1", deployed: ["development" as const] } };
  const out = reduce(s, "rel.deploy", { env: "staging" }, open);
  assert.match(out.notice?.text ?? "", /explicit approval/);
});

test("release: production cannot be deployed without a staging deployment, even when the gate override is on", () => {
  const s = { ...initialLc(), rel: { ...initialLc().rel, build: "build-1", gateSim: true, impact: true, notes: "approved" as const, rollback: true, deployed: ["development" as const] } };
  const out = reduce(s, "rel.approve", { env: "production" }, ctx());
  assert.match(out.notice?.text ?? "", /staging/);
});

test("next step: an unassessed factory starts with the assessment", () => {
  const ns = nextStep({ fac: { assessedWith: null, blueprints: [] } as never, dom: { stage: "empty", evidence: [], delivery: "none" } as never, rt: { pending: null } as never, kn: { ingested: false }, gateStale: false, level: 0, stagesRun: 0 });
  assert.equal(ns?.view, "f-discover");
});

test("next step: a pending agent approval outranks the work stage", () => {
  const fac = { assessedWith: "x", blueprints: [1], acceptance: true } as never;
  const ns = nextStep({ fac, dom: { stage: "executing", evidence: [], delivery: "none" } as never, rt: { pending: { id: "a" } } as never, kn: { ingested: true }, gateStale: false, level: 12, stagesRun: 6 });
  assert.equal(ns?.view, "execution");
});

test("next step: failed evidence sends the user to Verify", () => {
  const fac = { assessedWith: "x", blueprints: [1], acceptance: true } as never;
  const ns = nextStep({ fac, dom: { stage: "verifying", evidence: [{ state: "failed" }], delivery: "none" } as never, rt: { pending: null } as never, kn: { ingested: true }, gateStale: false, level: 12, stagesRun: 6 });
  assert.equal(ns?.view, "verify");
});
