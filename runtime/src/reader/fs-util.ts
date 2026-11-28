// The only module in runtime/src that imports node:fs, and it only reads.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { parse as parseYaml } from "yaml";

export type ReadResult<T> = { ok: true; value: T; asOf: string } | { ok: false; reason: "missing" | "unreadable"; message: string };

export const exists = (path: string): boolean => existsSync(path);

export function listFiles(dir: string, suffix: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(suffix))
    .sort();
}

export function listDirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

export function readText(path: string): ReadResult<string> {
  if (!existsSync(path)) return { ok: false, reason: "missing", message: "file not found" };
  try {
    return { ok: true, value: readFileSync(path, "utf8"), asOf: statSync(path).mtime.toISOString() };
  } catch (e) {
    return { ok: false, reason: "unreadable", message: (e as Error).message };
  }
}

export function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function parseYamlText(text: string): ReadResult<unknown> {
  try {
    return { ok: true, value: parseYaml(text) as unknown, asOf: "" };
  } catch (e) {
    return { ok: false, reason: "unreadable", message: (e as Error).message.split("\n")[0] ?? "parse error" };
  }
}

export function readYaml(path: string): ReadResult<unknown> {
  const t = readText(path);
  if (!t.ok) return t;
  const y = parseYamlText(t.value);
  return y.ok ? { ok: true, value: y.value, asOf: t.asOf } : y;
}

/** Markdown frontmatter as YAML, or null when the file has none. */
export function readFrontmatter(path: string): ReadResult<unknown> {
  const t = readText(path);
  if (!t.ok) return t;
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(t.value);
  if (!m) return { ok: false, reason: "unreadable", message: "no frontmatter" };
  const y = parseYamlText(m[1] ?? "");
  return y.ok ? { ok: true, value: y.value, asOf: t.asOf } : y;
}
