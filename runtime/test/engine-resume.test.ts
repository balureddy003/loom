import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createOrder, initWorkspace, showOrder } from "../bin/lib/workspace.mjs";
import { digestValue } from "../bin/lib/audit-log.mjs";
import { plugins, resumeOrder, runOrder } from "../bin/lib/engine/index.mjs";
import { fileJournalStore, sealSnapshot } from "../bin/lib/journal.mjs";
import { setOrderState } from "../bin/lib/write.mjs";

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "resume-"));
  initWorkspace({ dir, id: "tf" });
  const root = join(dir, ".loom");
  const o = createOrder({ root, factoryId: "tf", title: "x", outcome: "y", gates: ["g"], price: 10, costCeiling: 8 });
  const id = o.id as string;
  setOrderState({ root, factoryId: "tf", id, to: "ready" });
  setOrderState({ root, factoryId: "tf", id, to: "in-progress" });
  return { root, id, journal: fileJournalStore({ root, factoryId: "tf", orderId: id }) };
}

const phase = (name: string, actor: string) => ({ name, actor });
const packs = { read: [], missing: [] };
const planStep = { iteration: 1, phase: "plan", actor: "planner", summary: "recorded plan", detail: "", costUnits: 0, verdict: undefined, gates: undefined, packs, policy: [] };
const keyFor = (id: string, iteration: number, step: string, p: object) => {
  const inputDigest = digestValue({ order: id, iteration, step, phase: p, packs });
  return { inputDigest, idempotencyKey: digestValue({ order: id, iteration, step, inputDigest }) };
};
const seedSnapshot = (journal: ReturnType<typeof fileJournalStore>, id: string) => {
  journal.writeSnapshot(sealSnapshot({ kind: "x-LoopSnapshot", specVersion: "0.1.0", order: id, factory: "tf", runId: `${id}-seed`, loop: "default", executor: "seed", startedAt: "2026-11-30T00:00:00.000Z", protectedBefore: [], updatedAt: "2026-11-30T00:00:00.000Z", state: { value: "running", context: {} } }));
};

describe("engine resume", () => {
  it("writes one intent and one result per agent call and a valid snapshot on a normal run", async () => {
    const { root, id, journal } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const executor = Object.assign(async ({ phase: p }: { phase: { name: string } }) => ({ summary: `did ${p.name}`, costUnits: 0.1, verdict: p.name === "critique" ? "accept" as const : undefined }), { label: "normal" });
    const r = await runOrder({ root, factoryId: "tf", id, executor, protectedPaths: [] });
    expect(r.outcome).toBe("critique-accepted");
    const rows = journal.readSteps();
    expect(rows.filter((x) => x.kind === "x-StepIntent").map((x) => x.step)).toEqual(["plan", "act", "critique"]);
    expect(rows.filter((x) => x.kind === "x-StepResult").map((x) => x.step)).toEqual(["plan", "act", "critique"]);
    for (const row of rows.filter((x) => x.kind === "x-StepIntent")) expect(rows.some((x) => x.kind === "x-StepResult" && x.idempotencyKey === row.idempotencyKey)).toBe(true);
    expect(journal.readSnapshot()?.state).toMatchObject({ value: "accepted" });
  });

  it("replays a completed step without calling the executor for it, then continues", async () => {
    const { root, id, journal } = setup();
    const k = keyFor(id, 1, "plan", phase("plan", "planner"));
    journal.append({ kind: "x-StepIntent", order: id, factory: "tf", runId: `${id}-seed`, iteration: 1, step: "plan", ...k, at: "2026-11-30T00:00:00.000Z" });
    journal.append({ kind: "x-StepResult", order: id, factory: "tf", runId: `${id}-seed`, iteration: 1, step: "plan", ...k, at: "2026-11-30T00:00:01.000Z", result: { summary: "recorded plan" }, stop: null, verdict: undefined, resultStep: planStep });
    seedSnapshot(journal, id);
    const calls: string[] = [];
    const executor = Object.assign(async ({ phase: p, iteration }: { phase: { name: string }; iteration: number }) => {
      calls.push(`${p.name}:${iteration}`);
      return { summary: `live ${p.name}`, costUnits: 0, verdict: p.name === "critique" ? "accept" as const : undefined };
    }, { label: "resume" });
    const r = await resumeOrder({ root, factoryId: "tf", id, executor, plugins: [], journal, protectedPaths: [] });
    expect(r.outcome).toBe("critique-accepted");
    expect(calls).toEqual(["act:1", "critique:1"]);
    expect(r.steps.map((s) => s.summary)).toEqual(["recorded plan", "live act", "live critique"]);
  });

  it("surfaces an intent with no result as resume-unsafe, writes a card, and never calls the executor", async () => {
    const { root, id, journal } = setup();
    const planKey = keyFor(id, 1, "plan", phase("plan", "planner"));
    journal.append({ kind: "x-StepIntent", order: id, factory: "tf", runId: `${id}-seed`, iteration: 1, step: "plan", ...planKey, at: "2026-11-30T00:00:00.000Z" });
    journal.append({ kind: "x-StepResult", order: id, factory: "tf", runId: `${id}-seed`, iteration: 1, step: "plan", ...planKey, at: "2026-11-30T00:00:01.000Z", result: { summary: "recorded plan" }, stop: null, verdict: undefined, resultStep: planStep });
    const actKey = keyFor(id, 1, "act", phase("act", "builder"));
    journal.append({ kind: "x-StepIntent", order: id, factory: "tf", runId: `${id}-seed`, iteration: 1, step: "act", ...actKey, at: "2026-11-30T00:00:02.000Z" });
    seedSnapshot(journal, id);
    let called = 0;
    const executor = Object.assign(async () => { called += 1; return { summary: "should not run", costUnits: 1 }; }, { label: "resume" });
    const r = await resumeOrder({ root, factoryId: "tf", id, executor, plugins: plugins.DEFAULT_PLUGINS, journal, protectedPaths: [] });
    expect(called).toBe(0);
    expect(r.outcome).toBe("stopped-resume-unsafe");
    expect(r.exceptionCard).toMatch(/^orders\/.*\.exception-.*\.yaml$/);
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("stopped");
    expect(journal.resultFor(actKey.idempotencyKey)).toBeNull();
    expect(journal.pendingFor({ order: id, iteration: 1, step: "act" })).not.toBeNull();
  });

  it("survives a killed process: the completed step is replayed, the open intent is flagged, and the step is not re-run", async () => {
    const { root, id, journal } = setup();
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    const marker = join(root, "act-started");
    const engine = fileURLToPath(new URL("../bin/lib/engine/index.mjs", import.meta.url));
    const helper = join(root, "killer.mjs");
    writeFileSync(helper, `import { writeFileSync } from "node:fs";\nimport { runOrder } from ${JSON.stringify(engine)};\nconst executor = Object.assign(async ({ phase }) => {\n  if (phase.name === "act") { writeFileSync(${JSON.stringify(marker)}, "act"); process.kill(process.pid, "SIGKILL"); }\n  return { summary: "did " + phase.name, costUnits: 0, verdict: phase.name === "critique" ? "accept" : undefined };\n}, { label: "killer" });\nawait runOrder({ root: ${JSON.stringify(root)}, factoryId: "tf", id: ${JSON.stringify(id)}, executor, protectedPaths: [] });\n`);
    const child = spawn(process.execPath, [helper], { stdio: "ignore" });
    const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => child.on("exit", (code, signal) => resolve({ code, signal })));
    expect(exit.signal).toBe("SIGKILL");
    expect(existsSync(marker)).toBe(true);
    expect(showOrder({ root, factoryId: "tf", id }).state).toBe("in-progress");
    expect(journal.pendingFor({ order: id, iteration: 1, step: "act" })).not.toBeNull();
    expect(journal.readSnapshot()?.state).toMatchObject({ value: "running" });
    const calls: string[] = [];
    const executor = Object.assign(async ({ phase: p }: { phase: { name: string } }) => {
      calls.push(p.name);
      return { summary: `live ${p.name}`, costUnits: 0, verdict: p.name === "critique" ? "accept" as const : undefined };
    }, { label: "resume" });
    const r = await resumeOrder({ root, factoryId: "tf", id, executor, plugins: plugins.DEFAULT_PLUGINS, journal, protectedPaths: [] });
    expect(r.outcome).toBe("stopped-resume-unsafe");
    expect(calls).toEqual([]);
    expect(r.exceptionCard).toMatch(/^orders\/.*\.exception-.*\.yaml$/);
    expect(journal.pendingFor({ order: id, iteration: 1, step: "act" })).not.toBeNull();
  });

  it("refuses to resume an order that is not in-progress or has no snapshot", async () => {
    const { root, id, journal } = setup();
    const executor = Object.assign(async () => ({ summary: "x", costUnits: 0 }), { label: "resume" });
    await expect(resumeOrder({ root, factoryId: "tf", id, executor, plugins: [], journal })).rejects.toThrow(/no journal snapshot/);
    setOrderState({ root, factoryId: "tf", id, to: "ready" });
    await expect(resumeOrder({ root, factoryId: "tf", id, executor, plugins: [], journal })).rejects.toThrow(/in-progress/);
  });
});
