import { join } from "node:path";
import { readFrontmatter } from "./fs-util.js";
import type { PackRecord, Warning } from "./types.js";
import { isRec, num, str } from "./util.js";
import { validators } from "./validate.js";

export function loadPacks(factoryDir: string, ids: string[], warnings: Warning[]): PackRecord[] {
  return ids.map((id) => {
    const rel = `context/${id}.md`;
    const empty: PackRecord = { id, file: rel, fileStatus: "missing", title: null, owner: null, version: null, qualityScore: null, qualityEvaluatedAt: null, reviewedAt: null, maxAgeDays: null, fileAsOf: null };
    const r = readFrontmatter(join(factoryDir, rel));
    if (!r.ok) {
      warnings.push({ file: rel, code: r.reason === "missing" ? "pack-missing" : "pack-unreadable", message: r.message });
      return { ...empty, fileStatus: r.reason === "missing" ? "missing" : "invalid" };
    }
    if (!isRec(r.value)) {
      warnings.push({ file: rel, code: "pack-invalid", message: "frontmatter is not a mapping" });
      return { ...empty, fileStatus: "invalid", fileAsOf: r.asOf };
    }
    const errs = validators().contextPack(r.value);
    for (const m of errs) warnings.push({ file: rel, code: "pack-schema", message: m });
    const q = isRec(r.value.quality) ? r.value.quality : {};
    const fr = isRec(r.value.freshness) ? r.value.freshness : {};
    // The packs use score 0.0 to mean "not yet scored" (see their comments), so 0 is returned as unknown.
    const score = num(q.score);
    return {
      id, file: rel, fileStatus: errs.length ? "invalid" : "ok", title: str(r.value.title), owner: str(r.value.owner), version: str(r.value.version),
      qualityScore: score === null || score === 0 ? null : score, qualityEvaluatedAt: str(q.evaluatedAt), reviewedAt: str(fr.reviewedAt),
      maxAgeDays: num(fr.maxAgeDays), fileAsOf: r.asOf,
    };
  });
}
