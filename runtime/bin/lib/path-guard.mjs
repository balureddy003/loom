// Canonical filesystem paths for the harness. The policy must judge the file a call will actually touch, not the name used to reach it:
// `docs/link` can be a symbolic link to `.env`, to the policy, or outside the repository. Every link on the way is followed, including a
// dangling one (a write would create its target), and anything that lands outside the real repository is refused.
import { lstatSync, readlinkSync } from "node:fs";
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from "node:path";

/**
 * The real location of a path: every symbolic link on the way is followed, INCLUDING a dangling one, and the part that does not exist is
 * appended as written. `..` is applied after the links to its left, as the kernel does, so a link cannot hide an escape. Throws on a link loop.
 */
export function realResolve(p, depth = 0) {
  if (depth > 40) throw new Error("too many symbolic links");
  // Do NOT normalise the whole path first: `link/../x` must follow the link before applying `..`, or a link can hide an escape.
  const abs = isAbsolute(p) ? p : process.cwd() + sep + p;
  const root = parse(abs).root;
  const parts = abs.slice(root.length).split(sep).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === "" || part === ".") continue;
    if (part === "..") { cur = dirname(cur); continue; }
    const next = join(cur, part);
    let st;
    try { st = lstatSync(next); } catch {
      // Does not exist: the rest is new. Keep `..` as written (join would collapse it); the OS will not create this path anyway.
      return parts.slice(i).reduce((acc, rest) => (acc.endsWith(sep) ? acc + rest : acc + sep + rest), cur);
    }
    if (st.isSymbolicLink()) {
      const target = readlinkSync(next);
      const targetAbs = isAbsolute(target) ? target : cur + sep + target;
      const rest = parts.slice(i + 1);
      return realResolve(rest.length ? targetAbs + sep + rest.join(sep) : targetAbs, depth + 1);
    }
    cur = next;
  }
  return cur;
}

const outside = (rel) => rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);

/**
 * The repo-relative target a filesystem action will really touch, or null when it cannot be proven to stay inside the repository.
 * Non-filesystem actions are returned unchanged. Backslashes are treated as separators because Claude Code reports Windows paths that way.
 * NUL bytes and link loops fail closed.
 */
export function cleanTarget(action, target, repoRoot) {
  if (action !== "fs.read" && action !== "fs.write") return String(target);
  const raw = String(target);
  if (raw.includes("\0")) return null;
  let real;
  let realRoot;
  try {
    const base = isAbsolute(repoRoot) ? repoRoot : resolve(repoRoot);
    const cleanRaw = raw.replace(/\\/g, "/");
    // Do not collapse `..` before following links: `docs/link/../x` follows the link first, as the kernel will.
    const target = isAbsolute(cleanRaw) ? cleanRaw : base + (base.endsWith(sep) ? "" : sep) + cleanRaw;
    real = realResolve(target);
    realRoot = realResolve(base);
  } catch {
    return null; // a link loop, or a path the OS refuses: do not guess
  }
  const rel = relative(realRoot, real);
  if (outside(rel)) return null;
  const clean = rel.split(sep).join("/");
  return clean === "" ? "." : clean;
}

function argsOf(s) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(s))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

/**
 * A literal `ln -s` in a shell command that would create a link outside the repository. Returns null when the command does not create a
 * symbolic link, when the target cannot be proven to stay inside, or when it stays inside. The caller denies a non-null result.
 * This reads the command as text; a dynamic target ($HOME, a backtick, ~) is treated as outside rather than guessed.
 */
export function symlinkOutside(command, repoRoot) {
  // Scan every `ln` in a compound command, not only the first: `ln -s safe a; ln -s /etc b` must still be refused.
  const re = /(?:^|[;&|]+\s*)(?:sudo\s+)?ln\s+((?:--?[A-Za-z]+\s+)*)([^;&|]+)/g;
  const text = String(command);
  let m;
  while ((m = re.exec(text))) {
    const symbolic = m[1].split(/\s+/).some((f) => f === "--symbolic" || /^-[A-Za-z]*s[A-Za-z]*$/.test(f));
    if (!symbolic) continue;
    const args = argsOf(m[2]);
    if (!args.length || args.length > 2) continue; // not a form this check can read; the policy still decides
    const targetRaw = args[0];
    let linkRaw = args[1] ?? basename(targetRaw.replace(/\/+$/, ""));
    if (linkRaw.endsWith("/")) linkRaw = join(linkRaw, basename(targetRaw.replace(/\/+$/, "")));
    if (/[$`~]/.test(targetRaw) || /[$`]/.test(linkRaw)) return { link: linkRaw, target: targetRaw, reason: "a dynamic symlink target cannot be proven to stay inside the workspace" };
    const relLink = cleanTarget("fs.write", linkRaw, repoRoot);
    if (relLink === null) return { link: linkRaw, target: targetRaw, reason: "the symlink itself is outside the workspace" };
    const linkAbs = resolve(repoRoot, relLink);
    let realTarget;
    let realRoot;
    try {
      realTarget = realResolve(isAbsolute(targetRaw) ? targetRaw : dirname(linkAbs) + sep + targetRaw);
      realRoot = realResolve(repoRoot);
    } catch {
      return { link: linkRaw, target: targetRaw, reason: "the symlink target cannot be resolved" };
    }
    if (outside(relative(realRoot, realTarget))) return { link: linkRaw, target: targetRaw, reason: "a symbolic link must not point outside the workspace" };
  }
  return null;
}

/** Repo-relative paths an agent may never write, from where the harness policy sits: the factory's policy, orders, audit, loops and definition files. */
export function protectedPaths(policyFile, repoRoot) {
  // Real locations on both sides, so a repository reached through a link (or a policy given by its real path) still yields the right paths.
  const root = realResolve(repoRoot);
  const policyDir = dirname(realResolve(policyFile));
  const factoryDir = dirname(policyDir);
  return [policyDir, ...["orders", "audit", "loops", "trust", "operations.yaml", "factory.yaml"].map((n) => join(factoryDir, n))]
    .map((p) => relative(root, p).split(sep).join("/"))
    .filter((p) => p && p !== "." && p !== ".." && !p.startsWith("../"));
}
