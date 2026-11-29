// Tests for the hash chain and redaction (order ord_000020).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { appendAuditRecord, AuditLogError, canonicalJson, digestValue, findAuditFiles, redactSecrets, sealRecord, verifyAuditJson, verifyAuditText } from "../bin/lib/audit-log.mjs";

const scratch = mkdtempSync(join(tmpdir(), "loom-audit-log-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const fresh = (name = "writes.ndjson") => join(scratch, `${n++}-${name}`);
const lines = (path: string) => readFileSync(path, "utf8").trimEnd().split("\n");

describe("canonical bytes", () => {
  it("is independent of key order and omits undefined object properties", () => {
    expect(canonicalJson({ b: 1, a: "x", c: undefined })).toBe(canonicalJson({ a: "x", b: 1 }));
    expect(canonicalJson({ a: [2, 1] })).not.toBe(canonicalJson({ a: [1, 2] }));
  });
});

describe("hash-chained NDJSON", () => {
  it("adds prevHash and hash without losing existing fields, and verifies", () => {
    const path = fresh();
    const first = appendAuditRecord(path, { at: "t1", action: "one", custom: true });
    const second = appendAuditRecord(path, { at: "t2", action: "two" });
    expect(first.prevHash).toBeNull();
    expect(first.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(second.prevHash).toBe(first.hash);
    expect(second.custom).toBeUndefined();
    expect(JSON.parse(lines(path)[0]!)).toMatchObject({ action: "one", custom: true });
    expect(verifyAuditText(readFileSync(path, "utf8"), path)).toMatchObject({ ok: true, lines: 2, legacy: 0 });
  });

  it("names the edited middle line and does not accept a changed record", () => {
    const path = fresh();
    appendAuditRecord(path, { action: "one" });
    appendAuditRecord(path, { action: "two" });
    appendAuditRecord(path, { action: "three" });
    const rows = lines(path);
    rows[1] = rows[1]!.replace('"action":"two"', '"action":"hacked"');
    writeFileSync(path, `${rows.join("\n")}\n`);
    const result = verifyAuditText(readFileSync(path, "utf8"), path);
    expect(result.ok).toBe(false);
    expect(result.line).toBe(2);
    expect(result.reason).toMatch(/hash mismatch/);
  });

  it("keeps legacy lines loadable and commits the first new line to the last legacy line", () => {
    const path = fresh();
    writeFileSync(path, [JSON.stringify({ action: "old-one" }), JSON.stringify({ action: "old-two" })].join("\n"));
    const next = appendAuditRecord(path, { action: "new" });
    expect(next.prevHash).toBe(digestValue({ action: "old-two" }));
    const result = verifyAuditText(readFileSync(path, "utf8"), path);
    expect(result.ok).toBe(true);
    expect(result.legacy).toBe(2);
    expect(result.warnings).toHaveLength(2);
  });

  it("detects an edited last legacy line once a later chained line commits to it", () => {
    const path = fresh();
    writeFileSync(path, [JSON.stringify({ action: "old-one" }), JSON.stringify({ action: "old-two" })].join("\n"));
    appendAuditRecord(path, { action: "new" });
    const rows = lines(path);
    rows[1] = rows[1]!.replace("old-two", "edited");
    writeFileSync(path, `${rows.join("\n")}\n`);
    const result = verifyAuditText(readFileSync(path, "utf8"), path);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/prevHash does not match/);
  });

  it("documents tail truncation: removing the last line still verifies", () => {
    const path = fresh();
    appendAuditRecord(path, { action: "one" });
    appendAuditRecord(path, { action: "two" });
    const rows = lines(path);
    writeFileSync(path, `${rows.slice(0, -1).join("\n")}\n`);
    expect(verifyAuditText(readFileSync(path, "utf8"), path).ok).toBe(true);
  });

  it("refuses to append to malformed or broken tail records", () => {
    const malformed = fresh();
    writeFileSync(malformed, "not-json\n");
    expect(() => appendAuditRecord(malformed, { action: "x" })).toThrow(/last line is not valid JSON/);
    const broken = fresh();
    appendAuditRecord(broken, { action: "one" });
    const rows = lines(broken);
    rows[0] = rows[0]!.replace('"action":"one"', '"action":"changed"');
    writeFileSync(broken, `${rows.join("\n")}\n`);
    expect(() => appendAuditRecord(broken, { action: "two" })).toThrow(/fails its hash check/);
    const middle = fresh();
    appendAuditRecord(middle, { action: "one" });
    appendAuditRecord(middle, { action: "two" });
    appendAuditRecord(middle, { action: "three" });
    const middleRows = lines(middle);
    middleRows[1] = middleRows[1]!.replace('"action":"two"', '"action":"edited"');
    writeFileSync(middle, `${middleRows.join("\n")}\n`);
    expect(() => appendAuditRecord(middle, { action: "four" })).toThrow(/line 2 is broken/);
    expect(() => appendAuditRecord(broken, [] as unknown as Record<string, unknown>)).toThrow(AuditLogError);
  });
});

describe("redaction", () => {
  it("replaces sensitive field values and raw tool content with hashes and short refs", () => {
    const source = {
      token: "sk-ant-api03-abcdefghijklmnopqrstuvwxyz",
      apiKey: "ghp_abcdefghijklmnopqrstuvwxyz",
      authorization: "Bearer abcdefghijklmnop",
      nested: { password: "correct-horse-battery" },
      args: { file: "/tmp/x" },
      detail: "raw output sk-ant-api03-abcdefghijklmnopqrstuvwxyz",
      content: "raw content",
      note: "password=supersecret123 and AKIAABCDEFGHIJKLMNOP TOKEN=abc123 Authorization: Basic dXNlcjpwYXNz",
    };
    const safe = redactSecrets(source) as {
      token: { redacted: boolean; kind: string; ref: string };
      args: { kind: string };
      detail: { kind: string };
      note: string;
    };
    const text = JSON.stringify(safe);
    expect(text).not.toContain("sk-ant-api03");
    expect(text).not.toContain("ghp_");
    expect(text).not.toContain("Bearer abcdef");
    expect(text).not.toContain("correct-horse");
    expect(text).not.toContain("raw output");
    expect(text).not.toContain("raw content");
    expect(text).not.toContain("supersecret123");
    expect(text).not.toContain("AKIAABCDEFGHIJKLMNOP");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("dXNlcjpwYXNz");
    expect(safe.token).toMatchObject({ redacted: true, kind: "secret" });
    expect(safe.token.ref).toMatch(/^sha256:[a-f0-9]{12}$/);
    expect(safe.args.kind).toBe("tool-argument-or-output");
    expect(safe.detail.kind).toBe("tool-argument-or-output");
    expect(safe.note).toContain("[redacted:sha256:");
    expect(redactSecrets(safe)).toEqual(safe);
  });

  it("redacts before appending, so a seeded secret is absent from the file", () => {
    const path = fresh();
    const secret = "sk-ant-api03-seeded-secret-value-123456";
    appendAuditRecord(path, { at: "t", action: "x", token: secret, detail: secret, note: `token=${secret}` });
    const text = readFileSync(path, "utf8");
    expect(text).not.toContain(secret);
    expect(verifyAuditText(text, path).ok).toBe(true);
  });

  it("seals a run snapshot without turning shared arrays into a cycle marker", () => {
    const gates = [{ gate: "tests", status: "pass" }];
    const secret = "sk-ant-api03-snapshot-secret-123456";
    const sealed = sealRecord({ orderId: "ord_000001", gates, steps: [{ phase: "gates", gates, detail: `raw output ${secret}` }] });
    expect(JSON.stringify(sealed)).not.toContain(secret);
    expect(sealed.gates).toEqual(gates);
    const step = sealed.steps[0] as unknown as { gates: unknown; detail: { kind?: string } };
    expect(step.gates).toEqual(gates);
    expect(step.detail.kind).toBe("tool-argument-or-output");
    expect(verifyAuditJson(JSON.stringify(sealed), "run.json")).toMatchObject({ ok: true, legacy: 0 });
    const changed = JSON.stringify({ ...sealed, orderId: "ord_000002" });
    expect(verifyAuditJson(changed, "run.json").ok).toBe(false);
    expect(verifyAuditJson(JSON.stringify({ outcome: "old" }), "old.json")).toMatchObject({ ok: true, legacy: 1 });
  });
});

describe("file discovery", () => {
  it("finds a workspace, factory, audit folder and one file", () => {
    const root = fresh("workspace");
    mkdirSync(join(root, "factories", "f", "audit", "runs"), { recursive: true });
    const write = join(root, "factories", "f", "audit", "writes.ndjson");
    appendAuditRecord(write, { action: "one" });
    writeFileSync(join(root, "factories", "f", "audit", "runs", "r.json"), JSON.stringify(sealRecord({ outcome: "gates-passed" })));
    expect(findAuditFiles(root)).toHaveLength(2);
    expect(findAuditFiles(join(root, "factories", "f"))).toHaveLength(2);
    expect(findAuditFiles(join(root, "factories", "f", "audit"))).toHaveLength(2);
    expect(findAuditFiles(write)).toEqual([write]);
  });
});
