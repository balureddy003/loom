// Tests for `loom audit verify` (order ord_000020).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { appendAuditRecord, sealRecord } from "../bin/lib/audit-log.mjs";
import { auditVerifyCmd } from "../bin/lib/audit-cli.mjs";

const scratch = mkdtempSync(join(tmpdir(), "loom-audit-cli-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const sink = () => {
  let text = "";
  return { write: (chunk: string) => { text += chunk; return true; }, text: () => text };
};
const run = (path: string) => {
  const out = sink();
  const err = sink();
  const code = auditVerifyCmd(path, out as unknown as NodeJS.WritableStream, err as unknown as NodeJS.WritableStream);
  return { code, out: out.text(), err: err.text() };
};

describe("loom audit verify", () => {
  it("reports every valid file and exits 0", () => {
    const root = join(scratch, `ws-${n++}`);
    const dir = join(root, "factories", "f", "audit");
    mkdirSync(join(dir, "runs"), { recursive: true });
    appendAuditRecord(join(dir, "writes.ndjson"), { action: "one" });
    writeFileSync(join(dir, "runs", "r.json"), JSON.stringify(sealRecord({ outcome: "gates-passed" })));
    const result = run(root);
    expect(result.code).toBe(0);
    expect(result.out).toContain("writes.ndjson");
    expect(result.out).toContain("runs/r.json");
    expect(result.out).toContain("2 files OK");
  });

  it("exits 1 and names the first broken line", () => {
    const root = join(scratch, `ws-${n++}`);
    const dir = join(root, "factories", "f", "audit");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "writes.ndjson");
    appendAuditRecord(file, { action: "one" });
    appendAuditRecord(file, { action: "two" });
    const rows = readFileSync(file, "utf8").trimEnd().split("\n");
    rows[1] = rows[1]!.replace('"action":"two"', '"action":"edited"');
    writeFileSync(file, `${rows.join("\n")}\n`);
    const result = run(root);
    expect(result.code).toBe(1);
    expect(result.out).toContain(`${file}:2`);
    expect(result.out).toContain("hash mismatch");
    expect(result.err).toContain("broken link");
  });

  it("accepts a legacy file with a warning, but a missing path is exit 2 and empty is exit 1", () => {
    const root = join(scratch, `ws-${n++}`);
    const dir = join(root, "factories", "f", "audit");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "writes.ndjson"), `${JSON.stringify({ action: "old" })}\n`);
    const legacy = run(root);
    expect(legacy.code).toBe(0);
    expect(legacy.err).toContain("legacy record");
    expect(run(join(scratch, "missing", String(n++))).code).toBe(2);
    const empty = join(scratch, `empty-${n++}`);
    mkdirSync(empty, { recursive: true });
    expect(run(empty).code).toBe(1);
    expect(run(empty).err).toContain("no .ndjson or .json audit files");
  });

  it("verifies a single file and a bare audit folder", () => {
    const root = join(scratch, `ws-${n++}`);
    const dir = join(root, "audit");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "writes.ndjson");
    appendAuditRecord(file, { action: "one" });
    expect(run(file).code).toBe(0);
    expect(run(dir).code).toBe(0);
  });
});
