import assert from "node:assert/strict";
import test from "node:test";
import { getComponent, registerComponent } from "../lib/wb/registry";

test("view registry requires a known basis and a source explanation", () => {
  const component = () => null;
  assert.throws(() => {
    // @ts-expect-error The type contract rejects a missing basis, even though JavaScript can pass one.
    registerComponent("test.missing", { component });
  }, /evidence basis/);
  assert.throws(() => registerComponent("test.blank", { component, basis: "enforced", detail: " " }), /explanation/);
  assert.equal(getComponent("test.missing"), undefined);
  assert.equal(getComponent("test.unknown"), undefined);
  registerComponent("test.valid", { component, basis: "estimate", detail: "Sample task forecast." });
  assert.equal(getComponent("test.valid")?.basis, "estimate");
  assert.throws(() => registerComponent("test.valid", { component, basis: "scripted", detail: "Example value." }), /already registered/);
});
