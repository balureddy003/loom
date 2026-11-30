// Protected files an agent must not change during a run: git hooks/config, agent settings, shell startup files,
// interpreter paths in the workspace and VS Code tasks. The engine snapshots them before the run and diffs after it.
// No process is spawned and no file is written here; this module only reads metadata and content for fingerprints.
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync, readlinkSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/** The small default list. Every entry is a repo-relative file or folder; `.git` paths are relative to the project root. */
const DEFAULT_PROTECTED_PATHS_BASE = Object.freeze([
  ".git/hooks",
  ".git/config",
  ".claude",
  ".mcp.json",
  ".vscode/tasks.json",
  ".bashrc",
  ".bash_profile",
  ".bash_login",
  ".profile",
  ".zshrc",
  ".zprofile",
  ".zshenv",
  ".zlogin",
  ".config/fish/config.fish",
  "node",
  "nodejs",
  "python",
  "python3",
  "sh",
  "bash",
  "zsh",
  "deno",
  "bun",
  ".venv/bin",
  "venv/bin",
]);

/** Gate-owned files: definitions, fixtures, verifier code and the gate test. An agent may not edit these during a run. */
export const GATE_PROTECTED_PATHS = Object.freeze([
  "factories/loom-core/policy/gates.yaml",
  "runtime/bin/lib/gate-hardening.mjs",
  "runtime/bin/lib/gate-hardening.d.mts",
  "runtime/bin/lib/gate-hardening-cli.mjs",
  "runtime/bin/lib/engine/gates.mjs",
  "runtime/test/fixtures/gates",
  "runtime/test/gate-hardening.test.ts",
]);

export const DEFAULT_PROTECTED_PATHS = Object.freeze([
  ...DEFAULT_PROTECTED_PATHS_BASE,
  ...GATE_PROTECTED_PATHS,
]);

/** A repo-relative path with no absolute prefix, drive letter, empty segment or `..`; null when the entry is unusable. */
function cleanRelative(raw) {
  const p = String(raw ?? "").trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  if (!p || p.startsWith("/") || /^[A-Za-z]:/.test(p)) return null;
  const parts = p.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return null;
  return p;
}

/** Normalise a configured list, dropping duplicates and unusable entries. */
export function protectedPathList(extra = []) {
  const out = [];
  for (const raw of extra) {
    const p = cleanRelative(raw);
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

/** Comma or newline separated environment value -> list. An empty value means an empty list, not the defaults. */
export function parseProtectedPaths(value) {
  return String(value ?? "").split(/[,\n]/).map((p) => p.trim()).filter(Boolean);
}

/** The project folder the agent works in. A Loom workspace is `<project>/.loom`; the protected files sit beside it. */
export function protectedRootFor(root) {
  const abs = resolve(root);
  return basename(abs) === ".loom" ? dirname(abs) : abs;
}

function digest(abs) {
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

function walk(abs, rel, out) {
  let st;
  try { st = lstatSync(abs); } catch (e) {
    out.set(rel, e && e.code === "ENOENT" ? "missing" : `unreadable:${e?.code ?? "error"}`);
    return;
  }
  if (st.isSymbolicLink()) { out.set(rel, `link:${readlinkSync(abs)}`); return; }
  if (!st.isDirectory()) {
    try { out.set(rel, `file:${st.mode & 0o777}:${st.size}:${digest(abs)}`); } catch (e) { out.set(rel, `unreadable:${e?.code ?? "error"}`); }
    return;
  }
  let entries;
  try { entries = readdirSync(abs, { withFileTypes: true }); } catch (e) { out.set(rel, `unreadable:${e?.code ?? "error"}`); return; }
  out.set(rel, `dir:${st.mode & 0o777}`);
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) walk(join(abs, e.name), `${rel}/${e.name}`, out);
}

/** Map of repo-relative path -> fingerprint, including every file under a protected folder. Missing paths are recorded too. */
export function snapshotProtected(root, paths) {
  const absRoot = resolve(root);
  const out = new Map();
  for (const rel of protectedPathList(paths)) walk(resolve(absRoot, rel), rel, out);
  return out;
}

/** Paths whose fingerprint differs between two snapshots, sorted. Adding, removing or editing a file all count. */
export function diffProtected(before, after) {
  const changed = [];
  for (const key of new Set([...before.keys(), ...after.keys()])) if (before.get(key) !== after.get(key)) changed.push(key);
  return changed.sort();
}
