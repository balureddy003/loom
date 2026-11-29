import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { initWorkspace, createOrder, showOrder } from "../bin/lib/workspace.mjs";
import { commandExecutor, compileHarness, plugins, runOrder, stubExecutor } from "../bin/lib/engine/index.mjs";
import { setOrderState } from "../bin/lib/write.mjs";

function setup(ceiling = 8) {
  const dir = mkdtempSync(join(tmpdir(), "engine-"));
  initWorkspace({ dir, id: "tf" });
  const root = join(dir, ".loom");
  const o = createOrder({ root, factoryId: "tf", title: "x", outcome: "y", gates: ["g"], price: 10, costCeiling: ceiling });
  return { root, id: o.id as string };
}

describe("engine skeleton", () => {
  it("runs ready -> in-inspection, loops until critique accepts, records cost and a run file", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 2 }) });
    expect(r.outcome).toBe("critique-accepted");
    expect(r.steps.length).toBe(7); // 4 phases, then plan/act/critique accepted; improve skipped
    expect(r.totalCostUnits).toBe(3.5);
    const o = showOrder({ root, factoryId: "tf", id });
    expect(o.state).toBe("in-inspection");
    expect(o.costUnits).toBe(3.5);
    expect(readdirSync(join(root, "factories/tf/audit/runs")).length).toBe(1);
    expect(JSON.parse(readFileSync(r.recordPath as string, "utf8")).gates).toEqual([]);
  });
  it("stops the line when cost passes the ceiling", async () => {
    const { root, id } = setup(1);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ unitsPerPhase: 0.6 }) });
    expect(r.outcome).toBe("stopped-over-ceiling");
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
  });
  it("hands over to inspection after max iterations without accepting", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 99 }) });
    expect(r.outcome).toBe("max-iterations");
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("in-inspection");
  });
  it("refuses an order that is not ready", async () => {
    const { root, id } = setup();
    await expect(runOrder({ root, factoryId: "tf", id, executor: stubExecutor() })).rejects.toThrow(/only a ready/);
  });
  it("runs any command-line agent through the generic command executor (JSON in, JSON out)", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const script = `let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const r=JSON.parse(d);console.log(JSON.stringify({summary:"ran "+r.phase,costUnits:0.2,verdict:r.phase==="critique"?"accept":undefined}))})`;
    const r = await runOrder({ root, factoryId: "tf", id, executor: commandExecutor({ file: process.execPath, args: ["-e", script] }) });
    expect(r.outcome).toBe("critique-accepted");
    expect(r.steps.map((s) => s.summary)).toEqual(["ran plan", "ran act", "ran critique"]);
    expect(showOrder({ root, factoryId: "tf", id }).costUnits).toBe(0.6);
  });
  it("lets a plugin add behaviour without touching the engine", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const seen: string[] = [];
    const spy = (hooks: import("hookable").Hookable) => hooks.hook("phase:after", (e: { phase: { name: string } }) => { seen.push(e.phase.name); });
    await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 1 }), plugins: [...plugins.DEFAULT_PLUGINS, spy] });
    expect(seen).toEqual(["plan", "act", "critique"]);
  });
  it("harness plugin: a reported denied action stops the line; an ask is recorded for a human", async () => {
    const policy = compileHarness({ kind: "HarnessPolicy", rules: [
      { effect: "allow", action: "fs.write", match: "docs/**" },
      { effect: "ask", action: "fs.write", match: "spec/**", reason: "needs approval" },
      { effect: "deny", action: "fs.read", match: "**/.env*", reason: "Secrets" },
    ] });
    const withActions = (actions: { action: string; target: string }[]) => Object.assign(async () => ({ summary: "x", costUnits: 0.1, actions }), { label: "t" });
    const a = setup();
    setOrderState({ root: a.root, factoryId: "tf", id: a.id, to: "ready" });
    const denied = await runOrder({ root: a.root, factoryId: "tf", id: a.id, executor: withActions([{ action: "fs.read", target: ".env" }]), plugins: [...plugins.DEFAULT_PLUGINS, plugins.harnessPlugin(policy, "/repo")] });
    expect(denied.outcome).toBe("stopped-policy-deny");
    expect(showOrder({ root: a.root, factoryId: "tf", id: a.id }).state).toBe("stopped");
    const b = setup();
    setOrderState({ root: b.root, factoryId: "tf", id: b.id, to: "ready" });
    const asked = await runOrder({ root: b.root, factoryId: "tf", id: b.id, executor: withActions([{ action: "fs.write", target: "docs/a.md" }, { action: "fs.write", target: "spec/s.json" }]), plugins: [...plugins.DEFAULT_PLUGINS, plugins.harnessPlugin(policy, "/repo")] });
    expect(asked.outcome).not.toMatch(/^stopped/);
    expect((asked.needsHuman as { target: string }[]).map((n) => n.target)).toContain("spec/s.json");
  });
});
