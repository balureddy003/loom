// Crash-safe journal for a loop run. One file is an append-only, hash-chained intent/result log; the other is the xstate snapshot.
// The engine depends only on the JournalStore interface, so a durable backend can replace the local files later.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import writeFileAtomic from "write-file-atomic";
import { appendAuditRecord, digestValue, sealRecord, verifyAuditText } from "./audit-log.mjs";

export class JournalError extends Error {
  constructor(problems) {
    const list = Array.isArray(problems) ? problems : [String(problems)];
    super(list.join("; "));
    this.name = "JournalError";
    this.problems = list;
  }
}

const positionOf = (record) => `${record.order}\u0000${record.iteration}\u0000${record.step}`;

/** Local file journal: audit/journal/<order>/steps.jsonl and snapshot.json. */
export function fileJournalStore({ root, factoryId, orderId }) {
  const dir = join(resolve(root), "factories", factoryId, "audit", "journal", orderId);
  const stepsPath = join(dir, "steps.jsonl");
  const snapshotPath = join(dir, "snapshot.json");

  const readSteps = () => {
    if (!existsSync(stepsPath)) return [];
    const text = String(readFileSync(stepsPath, "utf8"));
    const check = verifyAuditText(text, stepsPath);
    if (!check.ok) throw new JournalError([`${stepsPath}: line ${check.line} is broken (${check.reason})`]);
    return text.split("\n").filter((line) => line.trim()).map((line, i) => {
      try { return JSON.parse(line); } catch (e) { throw new JournalError([`${stepsPath}:${i + 1}: not valid JSON (${e.message})`]); }
    });
  };

  const readSnapshot = () => {
    if (!existsSync(snapshotPath)) return null;
    let record;
    try { record = JSON.parse(readFileSync(snapshotPath, "utf8")); } catch (e) { throw new JournalError([`${snapshotPath}: not valid JSON (${e.message})`]); }
    if (!record || typeof record !== "object" || Array.isArray(record)) throw new JournalError([`${snapshotPath}: snapshot must be an object`]);
    const { hash, ...rest } = record;
    if (typeof hash !== "string" || digestValue(rest) !== hash) throw new JournalError([`${snapshotPath}: snapshot hash does not match its contents`]);
    return record;
  };

  return {
    dir,
    stepsPath,
    snapshotPath,
    readSnapshot,
    writeSnapshot(record) {
      if (!record || typeof record !== "object" || Array.isArray(record)) throw new JournalError(["a snapshot must be an object"]);
      mkdirSync(dirname(snapshotPath), { recursive: true });
      writeFileAtomic.sync(snapshotPath, `${JSON.stringify(record, null, 2)}\n`);
    },
    append(record) {
      if (!record || typeof record !== "object" || Array.isArray(record)) throw new JournalError(["a journal record must be an object"]);
      mkdirSync(dirname(stepsPath), { recursive: true });
      return appendAuditRecord(stepsPath, record);
    },
    readSteps,
    resultFor(idempotencyKey) {
      return readSteps().find((record) => record?.kind === "x-StepResult" && record.idempotencyKey === idempotencyKey) ?? null;
    },
    pendingFor(position) {
      const rows = readSteps();
      const done = new Set(rows.filter((record) => record?.kind === "x-StepResult").map(positionOf));
      return rows.find((record) => record?.kind === "x-StepIntent" && positionOf(record) === positionOf(position) && !done.has(positionOf(record))) ?? null;
    },
    recordFor(position) {
      return readSteps().filter((record) => record?.kind && positionOf(record) === positionOf(position)).at(-1) ?? null;
    },
  };
}

/** Seal a snapshot record. The engine supplies the persisted xstate state and metadata. */
export function sealSnapshot(record) {
  return sealRecord(record);
}
