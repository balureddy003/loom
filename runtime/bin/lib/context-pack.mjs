// Read Context Packs and the short ContextIndex from plain files. No network, no write and no schema dependency beyond YAML.
// A pack is a Markdown file with YAML frontmatter. The index is a small list; bodies stay by reference.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { parse as parseYaml } from "yaml";

export const PACK_ID = /^[a-z][a-z0-9-]{1,62}$/;
export const VERSION = /^\d+\.\d+\.\d+$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const INDEX_PATH = "context/[a-z][a-z0-9-]{1,62}\.md";

export class ContextError extends Error {
  constructor(problems, code = "invalid") {
    super(problems.join("; "));
    this.name = "ContextError";
    this.code = code;
    this.problems = problems;
  }
}

/** Split a Markdown file into its YAML frontmatter object and body. Throws when the frontmatter is absent or unparseable. */
export function parsePackText(text, label = "context pack") {
  const m = FRONTMATTER.exec(text);
  if (!m) throw new ContextError([`${label}: no YAML frontmatter (expected --- ... --- at the top)`]);
  let data;
  try { data = parseYaml(m[1]); }
  catch (error) { throw new ContextError([`${label}: frontmatter is not valid YAML (${error.message.split("\n")[0]})`]); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ContextError([`${label}: frontmatter must be an object`]);
  return { data, body: text.slice(m[0].length), frontmatter: m[0] };
}

export function readPackFile(file) {
  if (!existsSync(file)) throw new ContextError([`context pack not found: ${file}`], "missing");
  const parsed = parsePackText(readFileSync(file, "utf8"), file);
  return { file, ...parsed };
}

/** The absolute pack path for an index entry. `path` is factory-relative (`context/<id>.md`). */
export function entryPath(contextRoot, entry) {
  const rel = String(entry?.path ?? "");
  if (!new RegExp(`^${INDEX_PATH}$`).test(rel)) throw new ContextError([`context index entry ${entry?.id ?? "?"}: path must look like ${INDEX_PATH}`]);
  if (entry?.id && rel !== `context/${entry.id}.md`) throw new ContextError([`context index entry ${entry.id}: path must be context/${entry.id}.md`]);
  const factoryDir = dirname(resolve(contextRoot));
  const file = resolve(factoryDir, rel);
  const root = resolve(contextRoot);
  if (file !== root && !file.startsWith(`${root}${sep}`)) throw new ContextError([`context index entry ${entry.id}: path escapes ${contextRoot}`]);
  return file;
}

/** Load `context/index.yaml`. A missing index is returned as `exists: false`, not thrown, so a caller can warn or require it. */
export function readContextIndex(contextRoot, { require = false } = {}) {
  const file = join(contextRoot, "index.yaml");
  if (!existsSync(file)) {
    if (require) throw new ContextError([`context index not found: ${file}`], "missing");
    return { exists: false, file, data: null, entries: [] };
  }
  let data;
  try { data = parseYaml(readFileSync(file, "utf8")); }
  catch (error) { throw new ContextError([`${file}: not valid YAML (${error.message.split("\n")[0]})`]); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ContextError([`${file}: the index must be an object`]);
  if (data.kind !== "ContextIndex") throw new ContextError([`${file}: kind must be ContextIndex`]);
  if (!Array.isArray(data.packs)) throw new ContextError([`${file}: packs must be a list`]);
  const entries = data.packs.map((entry, index) => {
    const where = `${file}: packs[${index}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new ContextError([`${where} must be an object`]);
    if (typeof entry.id !== "string" || !PACK_ID.test(entry.id)) throw new ContextError([`${where}.id is not a valid pack id`]);
    if (typeof entry.version !== "string" || !VERSION.test(entry.version)) throw new ContextError([`${where}.version must look like 0.1.0`]);
    if (typeof entry.path !== "string") throw new ContextError([`${where}.path must be a string`]);
    if (typeof entry.summary !== "string" || entry.summary.length < 1 || entry.summary.length > 240 || /\r|\n/.test(entry.summary)) throw new ContextError([`${where}.summary must be one line of 1-240 characters`]);
    return { ...entry, file: entryPath(contextRoot, entry) };
  });
  return { exists: true, file, data, entries };
}

/** A stable, compact view used by check --json and the ablation report. */
export function packSummary(pack, entry = null) {
  return {
    id: pack.data.id,
    version: pack.data.version,
    owner: typeof pack.data.owner === "string" ? pack.data.owner : null,
    file: pack.file,
    reviewBy: pack.data.reviewBy ?? entry?.reviewBy ?? null,
    expiresAt: pack.data.expiresAt ?? entry?.expiresAt ?? null,
    sources: Array.isArray(pack.data.sources) ? pack.data.sources.length : 0,
    bodyLines: pack.body.split(/\r?\n/).length,
  };
}