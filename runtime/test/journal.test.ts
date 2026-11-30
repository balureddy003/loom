import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifyAuditFile } from "../bin/lib/audit-log.mjs";
import { fileJournalStore, JournalError, sealSnapshot } from "../bin/lib/journal.mjs";

function setup() {
  const root = mkdtempSync(join(tmpdir(), "journal-"));
  const journal = fileJournalStore({ root, factoryId: "tf", orderId: "ord_000001" });
  return { root, journal };
}

const position = (iteration: number, step: string) => ({ order: "ord_000001", iteration, step });
const intent = (iteration: number, step: string) => ({ kind: "x-StepIntent", ...position(iteration, step), idempotencyKey: `k-${iteration}-${step}`, inputDigest: "d", at: "2026-11-30T00:00:00.000Z" });
const result = (iteration: number, step: string) => ({ kind: "x-StepResult", ...position(iteration, step), idempotencyKey: `k-${iteration}-${step}`, inputDigest: "d", at: "2026-11-30T00:00:01.000Z", resultStep: { iteration, phase: step, summary: "done" }, stop: null });

describe("file journal", () => {
  it("appends a hash-chained intent and result, and finds them by key and position", () => {
    const { journal } = setup();
    journal.append(intent(1, "plan"));
    journal.append(result(1, "plan"));
    journal.append(intent(1, "act"));
    expect(journal.readSteps()).toHaveLength(3);
    expect(verifyAuditFile(journal.stepsPath).ok).toBe(true);
    expect(journal.resultFor("k-1-plan")?.kind).toBe("x-StepResult");
    expect(journal.pendingFor(position(1, "act"))?.kind).toBe("x-StepIntent");
    expect(journal.pendingFor(position(1, "plan"))).toBeNull();
    expect(journal.recordFor(position(1, "act"))?.kind).toBe("x-StepIntent");
  });

  it("seals a snapshot and refuses a changed one", () => {
    const { journal } = setup();
    const snap = sealSnapshot({ kind: "x-LoopSnapshot", order: "ord_000001", factory: "tf", state: { value: "running" } });
    journal.writeSnapshot(snap);
    expect(journal.readSnapshot()?.hash).toBe(snap.hash);
    const changed = { ...snap, state: { value: "accepted" } };
    writeFileSync(journal.snapshotPath, JSON.stringify(changed));
    expect(() => journal.readSnapshot()).toThrow(JournalError);
  });

  it("refuses to read a broken chain or a malformed step", () => {
    const { journal } = setup();
    journal.append(intent(1, "plan"));
    writeFileSync(journal.stepsPath, `${JSON.stringify({ ...intent(1, "plan"), hash: "0".repeat(64) })}\n`);
    expect(() => journal.readSteps()).toThrow(/broken/);
  });

  it("keeps orders apart", () => {
    const { root, journal } = setup();
    const other = fileJournalStore({ root, factoryId: "tf", orderId: "ord_000002" });
    journal.append(intent(1, "plan"));
    expect(other.readSteps()).toEqual([]);
    expect(other.pendingFor(position(1, "plan"))).toBeNull();
  });
});
