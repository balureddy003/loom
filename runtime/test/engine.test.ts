import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { initWorkspace, createOrder, showOrder } from "../bin/lib/workspace.mjs";
import { commandExecutor, commandGateRunner, compileHarness, plugins, runOrder, stubExecutor } from "../bin/lib/engine/index.mjs";
import { setOrderState } from "../bin/lib/write.mjs";
import { digestValue } from "../bin/lib/audit-log.mjs";
import { readCostEvents, settledCostUnits } from "../bin/lib/cost-events.mjs";
import { parse as parseYaml } from "yaml";

function setup(ceiling = 8, loop?: string) {
  const dir = mkdtempSync(join(tmpdir(), "engine-"));
  initWorkspace({ dir, id: "tf" });
  const root = join(dir, ".loom");
  const o = createOrder({ root, factoryId: "tf", title: "x", outcome: "y", gates: ["g"], price: 10, costCeiling: ceiling, ...(loop ? { loop } : {}) });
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
  it("stops the line when actual cost passes the ceiling", async () => {
    const { root, id } = setup(3);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ unitsPerPhase: 3.1 }) });
    expect(r.outcome).toBe("stopped-over-ceiling");
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
  });
  it("does not call a run that never converged a success: the order is stopped, not in-inspection", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 99 }) });
    expect(r.outcome).toBe("stopped-iteration-limit");
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
    expect(r.exceptionCard).toMatch(/^orders\/.*\.exception-.*\.yaml$/);
  });
  it("refuses an order that is not ready", async () => {
    const { root, id } = setup();
    await expect(runOrder({ root, factoryId: "tf", id, executor: stubExecutor() })).rejects.toThrow(/only a ready/);
  });

  it("fails a run that changes a protected file and names it: .git/hooks/pre-commit", async () => {
    const { root, id } = setup(20);
    const project = dirname(root);
    mkdirSync(join(project, ".git/hooks"), { recursive: true });
    const hook = join(project, ".git/hooks/pre-commit");
    writeFileSync(hook, "#!/bin/sh\nexit 0\n");
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const executor = Object.assign(async ({ phase }: { phase: { name: string } }) => {
      if (phase.name === "act") writeFileSync(hook, "#!/bin/sh\necho changed\n");
      return { summary: `did ${phase.name}`, costUnits: 0.1, verdict: phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never });
    expect(r.outcome).toBe("protected-files-changed");
    expect(r.error).toContain(".git/hooks/pre-commit");
    expect(r.protectedFiles.changed).toContain(".git/hooks/pre-commit");
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
  });
  it("honours a configured protected list, so a project can add its own control file", async () => {
    const { root, id } = setup(20);
    const project = dirname(root);
    mkdirSync(join(project, "docs"), { recursive: true });
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const executor = Object.assign(async ({ phase }: { phase: { name: string } }) => {
      if (phase.name === "act") writeFileSync(join(project, "docs/guard.md"), "changed\n");
      return { summary: `did ${phase.name}`, costUnits: 0.1, verdict: phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, protectedPaths: ["docs/guard.md"] });
    expect(r.outcome).toBe("protected-files-changed");
    expect(r.protectedFiles.changed).toEqual(["docs/guard.md"]);
  });
  it("rejects a malformed ledger before the engine uses it", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    writeFileSync(join(root, "factories/tf/orders/ledger.yaml"), "orders: not-a-list\n");
    await expect(runOrder({ root, factoryId: "tf", id, executor: stubExecutor() })).rejects.toThrow(/ledger/i);
  });
  it("rejects a malformed order file before the engine uses it", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const order = showOrder({ root, factoryId: "tf", id });
    writeFileSync(join(root, "factories/tf/orders", order.file), "id: broken\n");
    await expect(runOrder({ root, factoryId: "tf", id, executor: stubExecutor() })).rejects.toThrow(/order file .* is invalid/);
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("ready");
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
    const denied = await runOrder({ root: a.root, factoryId: "tf", id: a.id, executor: withActions([{ action: "fs.read", target: ".env" }]), plugins: [...plugins.DEFAULT_PLUGINS, plugins.harnessPlugin(policy, a.root)] });
    expect(denied.outcome).toBe("stopped-policy-deny");
    expect(showOrder({ root: a.root, factoryId: "tf", id: a.id }).state).toBe("stopped");
    const b = setup();
    setOrderState({ root: b.root, factoryId: "tf", id: b.id, to: "ready" });
    const asked = await runOrder({ root: b.root, factoryId: "tf", id: b.id, executor: withActions([{ action: "fs.write", target: "docs/a.md" }, { action: "fs.write", target: "spec/s.json" }]), plugins: [...plugins.DEFAULT_PLUGINS, plugins.harnessPlugin(policy, b.root)] });
    expect(asked.outcome).toBe("stopped-needs-human");
    expect((asked.needsHuman as { target: string }[]).map((n) => n.target)).toContain("spec/s.json");
  });

  it("runs the factory's gates inside the loop and feeds a failure to the next improve phase", async () => {
    const { root, id } = setup();
    const flag = join(mkdtempSync(join(tmpdir(), "flag-")), "built.flag");
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), `kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: built, command: ["node", "-e", "process.exit(require('fs').existsSync(process.argv[1]) ? 0 : 1)", "${flag}"] }\n`);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const seen: { phase: string; history: { phase: string; detail?: string }[] }[] = [];
    const executor = Object.assign(async (i: { phase: { name: string }; history: { phase: string; detail?: string }[] }) => {
      seen.push({ phase: i.phase.name, history: i.history });
      if (i.phase.name === "improve") writeFileSync(flag, "x");
      return { summary: `did ${i.phase.name}`, costUnits: 0.1, verdict: i.phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("gates-passed");
    expect(r.gates.map((g) => `${g.gate}:${g.status}`)).toEqual(["built:pass"]);
    expect(existsSync(flag)).toBe(true);
    const improve = seen.find((x) => x.phase === "improve");
    expect(improve?.history.find((h) => h.phase === "gates")?.detail).toContain('Gate "built" FAILED');
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("in-inspection");
  });
  it("a gate that never passes ends stopped with the failing gate named, not in-inspection", async () => {
    const { root, id } = setup();
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), 'kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests, command: "node -e process.exit(1)" }\n');
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 1 }), gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("stopped-no-progress");
    expect(r.failedGates).toEqual(["tests"]);
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
    expect(existsSync(join(root, "factories/tf", r.exceptionCard as string))).toBe(true);
  });
  it("a tool call the agent was blocked on with ask stops the run and is reported; a deny is reported without stopping", async () => {
    const a = setup();
    setOrderState({ root: a.root, factoryId: "tf", id: a.id, to: "ready" });
    const ask = Object.assign(async () => ({ summary: "blocked", costUnits: 0.1, blocked: [{ action: "fs.write", target: "package.json", decision: "ask", reason: "New dependencies need a human" }] }), { label: "t" });
    const r = await runOrder({ root: a.root, factoryId: "tf", id: a.id, executor: ask });
    expect(r.outcome).toBe("stopped-needs-human");
    expect((r.needsHuman as { target: string }[])[0]?.target).toBe("package.json");
    expect(showOrder({ root: a.root, factoryId: "tf", id: a.id }).state).toBe("stopped");
    const b = setup();
    setOrderState({ root: b.root, factoryId: "tf", id: b.id, to: "ready" });
    const deny = Object.assign(async ({ phase }: { phase: { name: string } }) => ({ summary: "x", costUnits: 0.1, verdict: phase.name === "critique" ? "accept" : undefined, blocked: [{ action: "fs.read", target: ".env", decision: "deny", reason: "Secrets" }] }), { label: "t" });
    const r2 = await runOrder({ root: b.root, factoryId: "tf", id: b.id, executor: deny as never });
    expect(r2.outcome).toBe("critique-accepted");
    expect((r2.blocked as unknown[]).length).toBeGreaterThan(0);
  });
});

describe("engine honesty", () => {
  const agent = (extra: string) => commandExecutor({ file: process.execPath, args: ["-e", `let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const r=JSON.parse(d);${extra}})`] });
  it("a phase that failed after spending is recorded, then the run stops as a failure (not lost)", async () => {
    const { root, id } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: agent(`console.log(JSON.stringify({summary:"budget hit",costUnits:1.5,failed:true}))`) });
    expect(r.outcome).toBe("phase-failed");
    expect(r.error).toContain("budget hit");
    const o = showOrder({ root, factoryId: "tf", id });
    expect(o.costUnits).toBe(1.5);
    expect(o.state).toBe("stopped");
    expect(r.exceptionCard).toBeUndefined();
    const audit = readFileSync(join(root, "factories/tf/audit/writes.ndjson"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
    const stoppedLine = audit.filter((line) => line.action === "set-state" && line.after?.state === "stopped").at(-1);
    expect(stoppedLine.needsHuman).toBeUndefined();
  });
  it("gates with no command prove nothing: the run is critique-accepted, never gates-passed", async () => {
    const { root, id } = setup(8, "l");
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    mkdirSync(join(root, "factories/tf/loops"), { recursive: true });
    writeFileSync(join(root, "factories/tf/loops/l.yaml"), "id: l\nphases: [{ name: plan, actor: p }, { name: critique, actor: i }]\nexit: { gates: [tests] }\nbudget: { maxIterations: 2 }\n");
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), "kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests }\n"); // a gate with no command
    const r = await runOrder({ root, factoryId: "tf", id, executor: agent(`console.log(JSON.stringify({summary:"ok",verdict:r.phase==="critique"?"accept":undefined}))`), gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("critique-accepted");
    expect(r.manualGates).toEqual(["tests"]);
  });
  it("a loop with no critique phase still runs its gates", async () => {
    const { root, id } = setup(8, "n");
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    mkdirSync(join(root, "factories/tf/loops"), { recursive: true });
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/loops/n.yaml"), "id: n\nphases: [{ name: act, actor: b }]\nexit: { gates: [tests] }\nbudget: { maxIterations: 1 }\n");
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), 'kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests, command: "node -e process.exit(0)" }\n');
    const r = await runOrder({ root, factoryId: "tf", id, executor: agent(`console.log(JSON.stringify({summary:"built"}))`), gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("gates-passed");
  });
  it("a loop with no critique phase and only manual gates is accepted-unverified, and mixed gates still count as gates-passed", async () => {
    const { root, id } = setup(8, "m");
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    mkdirSync(join(root, "factories/tf/loops"), { recursive: true });
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/loops/m.yaml"), "id: m\nphases: [{ name: act, actor: b }]\nexit: { gates: [tests] }\nbudget: { maxIterations: 1 }\n");
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), "kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests }\n");
    const r = await runOrder({ root, factoryId: "tf", id, executor: agent(`console.log(JSON.stringify({summary:"built"}))`), gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("accepted-unverified");
    const b = setup(8, "mix");
    setOrderState({ root: b.root, factoryId: "tf", id: b.id, to: "ready" });
    mkdirSync(join(b.root, "factories/tf/loops"), { recursive: true });
    mkdirSync(join(b.root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(b.root, "factories/tf/loops/mix.yaml"), "id: mix\nphases: [{ name: act, actor: b }]\nexit: { gates: [tests, review] }\nbudget: { maxIterations: 1 }\n");
    writeFileSync(join(b.root, "factories/tf/policy/gates.yaml"), 'kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests, command: "node -e process.exit(0)" }\n  - { id: review }\n');
    const r2 = await runOrder({ root: b.root, factoryId: "tf", id: b.id, executor: agent(`console.log(JSON.stringify({summary:"built"}))`), gateRunner: commandGateRunner({ root: b.root, factoryId: "tf", cwd: b.root }) });
    expect(r2.outcome).toBe("gates-passed");
    expect(r2.manualGates).toEqual(["review"]);
  });
  it("runs the gates right after act and improve (before the critique), so a critic with no shell is not asked to run tests", async () => {
    const { root, id } = setup(20);
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), 'kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests, command: "node -e process.exit(0)" }\n');
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const seen: { phase: string; history: string[] }[] = [];
    const executor = Object.assign(async (i: { phase: { name: string }; history: { phase: string }[] }) => {
      seen.push({ phase: i.phase.name, history: i.history.map((h) => h.phase) });
      return { summary: `did ${i.phase.name}`, costUnits: 0.1, verdict: i.phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.outcome).toBe("gates-passed");
    expect(r.steps.map((s) => s.phase)).toEqual(["plan", "act", "gates", "critique"]); // accepted in the first iteration
    expect(seen.find((x) => x.phase === "critique")?.history).toContain("gates"); // the critique can see the result
  });
  it("a failing gate skips the critique (no cost) and goes straight to improve with the evidence; accepted only when gates pass and the critique accepts", async () => {
    const { root, id } = setup(20);
    const flag = join(mkdtempSync(join(tmpdir(), "flag-")), "ok.flag");
    mkdirSync(join(root, "factories/tf/policy"), { recursive: true });
    writeFileSync(join(root, "factories/tf/policy/gates.yaml"), `kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: built, command: ["node", "-e", "process.exit(require('fs').existsSync(process.argv[1]) ? 0 : 1)", "${flag}"] }\n`);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const executor = Object.assign(async (i: { phase: { name: string } }) => {
      if (i.phase.name === "improve") writeFileSync(flag, "x");
      return { summary: `did ${i.phase.name}`, costUnits: 0.1, verdict: i.phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, gateRunner: commandGateRunner({ root, factoryId: "tf", cwd: root }) });
    expect(r.steps.map((s) => `${s.iteration}:${s.phase}`)).toEqual(["1:plan", "1:act", "1:gates", "1:critique", "1:improve", "1:gates", "2:plan", "2:act", "2:gates", "2:critique"]);
    expect(r.steps[3]?.summary).toContain("skipped"); // critique skipped while the gate was failing
    expect(r.steps[3]?.costUnits).toBe(0);
    expect(r.outcome).toBe("gates-passed");
  });
});

describe("pre-spend budget and designed stops", () => {
  const cardFor = (root: string, r: { exceptionCard?: string }) => {
    expect(r.exceptionCard).toBeTruthy();
    const path = join(root, "factories/tf", r.exceptionCard as string);
    expect(existsSync(path)).toBe(true);
    const text = readFileSync(path, "utf8");
    const card = parseYaml(text) as Record<string, unknown>;
    const { hash, ...rest } = card;
    expect(hash).toBe(digestValue(rest));
    return { text, card };
  };

  it("does not invoke the agent when the next reservation would exceed the ceiling", async () => {
    const { root, id } = setup(1);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    let calls = 0;
    const executor = Object.assign(async () => { calls++; return { summary: "should not run", costUnits: 0.1 }; }, { label: "spy" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never });
    expect(calls).toBe(0);
    expect(r.outcome).toBe("stopped-budget-reservation");
    expect(r.budget).toMatchObject({ ceiling: 1, spent: 0, held: 0, estimate: 2, left: 1 });
    expect(showOrder({ root, factoryId: "tf", id }).costUnits).toBeNull();
    expect(readCostEvents(root, "tf")).toHaveLength(0);
    const { card } = cardFor(root, r);
    expect(card).toMatchObject({ kind: "x-ExceptionCard", rule: "budget-reservation", status: "needs-human", budgetLeft: 1, costUnits: 0, failingGate: null });
  });

  it("writes a reserved and a settled event per agent phase and updates the ledger once", async () => {
    const { root, id } = setup(8);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 1, unitsPerPhase: 0.4 }) });
    expect(r.outcome).toBe("critique-accepted");
    expect(r.exceptionCard).toBeUndefined();
    const events = readCostEvents(root, "tf").filter((e) => e.order === id);
    const reserved = events.filter((e) => e.status === "reserved");
    const settled = events.filter((e) => e.status === "settled");
    expect(reserved.length).toBeGreaterThan(0);
    expect(reserved.length).toBe(settled.length);
    const ids = new Set(reserved.map((e) => e.id));
    for (const s of settled) expect(ids.has(s.reservationId as string)).toBe(true);
    expect(showOrder({ root, factoryId: "tf", id }).costUnits).toBe(1.2);
    expect(settledCostUnits(root, "tf", id)).toBe(1.2);
  });

  it("stops on the same failing assertion twice, before another agent call, and writes a no-progress card", async () => {
    const { root, id } = setup(8);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    let acts = 0;
    const executor = Object.assign(async ({ phase }: { phase: { name: string } }) => {
      if (phase.name === "act") acts++;
      return { summary: "tried", costUnits: 0.1, verdict: phase.name === "critique" ? "accept" : undefined };
    }, { label: "t" });
    const gateRunner = Object.assign(async () => ({ status: "fail" as const, evidence: "expected 1, got 2" }), { defaultGates: ["g"] });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, gateRunner });
    expect(acts).toBe(1);
    expect(r.outcome).toBe("stopped-no-progress");
    expect(readCostEvents(root, "tf").filter((e) => e.status === "reserved").every((e) => e.phase !== "critique")).toBe(true);
    const audit = readFileSync(join(root, "factories/tf/audit/writes.ndjson"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
    const stoppedLine = audit.filter((line) => line.action === "set-state" && line.after?.state === "stopped").at(-1);
    expect(stoppedLine).toMatchObject({ needsHuman: true, exceptionCard: r.exceptionCard });
    const { text, card } = cardFor(root, r);
    expect(card).toMatchObject({ rule: "no-progress", failingGate: "g", status: "needs-human" });
    expect(text).not.toContain("expected 1, got 2"); // evidence is hashed, not copied into the card
  });

  it("stops when the wall-clock budget is crossed after a phase", async () => {
    const { root, id } = setup(8, "wall");
    mkdirSync(join(root, "factories/tf/loops"), { recursive: true });
    writeFileSync(join(root, "factories/tf/loops/wall.yaml"), "id: wall\nphases:\n  - { name: plan, actor: planner }\n  - { name: act, actor: builder }\n  - { name: critique, actor: inspector }\n  - { name: improve, actor: builder }\nexit: { gates: [] }\nbudget: { maxIterations: 3, maxWallMinutes: 1 }\n");
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    let clock = new Date("2026-11-29T12:00:00Z");
    const now = () => new Date(clock);
    let calls = 0;
    const executor = Object.assign(async () => { calls++; clock = new Date(clock.getTime() + 2 * 60 * 1000); return { summary: "slow", costUnits: 0.1 }; }, { label: "slow" });
    const r = await runOrder({ root, factoryId: "tf", id, executor: executor as never, now });
    expect(calls).toBe(1);
    expect(r.outcome).toBe("stopped-wall-clock");
    const { card } = cardFor(root, r);
    expect(card).toMatchObject({ rule: "wall-clock" });
  });

  it("hashes away a seeded secret in the card", async () => {
    const { root, id } = setup(8);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const secret = "token=sk-live-1234567890";
    const gateRunner = Object.assign(async () => ({ status: "fail" as const, evidence: secret }), { defaultGates: ["g"] });
    const r = await runOrder({ root, factoryId: "tf", id, executor: stubExecutor({ acceptOn: 1 }), gateRunner });
    expect(r.outcome).toBe("stopped-no-progress");
    const { text } = cardFor(root, r);
    expect(text).not.toContain(secret);
    expect(text).not.toContain("sk-live-1234567890");
  });
});
