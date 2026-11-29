// `loom audit verify`: walk audit records and report the first broken link (order ord_000020).
// Exit codes: 0 every chain/snapshot is valid (legacy warnings allowed), 1 a link is broken, 2 no such path.
import { resolve } from "node:path";
import { AuditLogError, verifyAudit } from "./audit-log.mjs";

export function auditVerifyCmd(path, out = process.stdout, err = process.stderr) {
  const target = resolve(path ?? "./.loom");
  try {
    const report = verifyAudit(target);
    for (const r of report.files) {
      for (const w of r.warnings ?? []) err.write(`warning: ${w}\n`);
      if (r.ok) out.write(`OK   ${r.file} (${r.lines} record${r.lines === 1 ? "" : "s"}${r.legacy ? `, ${r.legacy} legacy` : ""})\n`);
      else out.write(`${r.file}:${r.line}: ${r.reason}\n`);
    }
    if (!report.ok) {
      err.write(`loom audit verify: broken link at ${report.error.file}:${report.error.line}; the first failure is named above.\n`);
      return 1;
    }
    out.write(`audit verify: ${report.files.length} file${report.files.length === 1 ? "" : "s"} OK. Tail truncation is not detectable without a signed checkpoint.\n`);
    return 0;
  } catch (e) {
    if (e instanceof AuditLogError) {
      err.write(`loom: ${e.message}\n`);
      return e.code === "missing" ? 2 : 1;
    }
    err.write(`loom: audit verify failed: ${e?.message ?? e}\n`);
    return 1;
  }
}
