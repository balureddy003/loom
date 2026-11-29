// Harness check backed by Cedar (policy language and evaluator by AWS, Apache-2.0, run in-process as WASM, no network).
// Loom's HarnessPolicy YAML (rules with effect allow/deny/ask, an action and a glob) is compiled to Cedar policies and evaluated by Cedar.
//   allow -> permit,  deny -> forbid,  ask -> permit tagged "ask".   Cedar gives: forbid beats permit, and no match is a deny.
//   Loom adds one rule on top: if any matching permit is an "ask" rule, the answer is "ask" (a human decides), never "allow".
// Cedar is not given paths it can be fooled with: file targets are normalised first and anything outside the repository is denied.
// This function only ANSWERS. It enforces nothing by itself: whoever runs an agent must call it (a Claude Code hook, the engine) and obey.
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { dirname, isAbsolute, join, parse, posix, relative, resolve, sep } from "node:path";
import cedar from "@cedar-policy/cedar-wasm/nodejs";
import { parse as parseYaml } from "yaml";

const EFFECTS = ["allow", "deny", "ask"];
const ACTIONS = ["fs.read", "fs.write", "shell.exec", "git.push", "net.request", "tool.call", "spend"];

export class HarnessError extends Error {
  constructor(problems) {
    super(problems.join("; "));
    this.problems = problems;
  }
}

/** One Loom glob (with `|` alternatives and one level of {a,b}) to Cedar `like` patterns. `*` and `**` both match anything, `/` included. */
function patterns(match, fold = false) {
  const out = [];
  for (const alt of (fold ? String(match).toLowerCase() : String(match)).split("|")) {
    let list = [alt.trim()];
    for (let i = 0; i < 4; i++) {
      list = list.flatMap((p) => {
        const m = /\{([^{}]*)\}/.exec(p);
        return m ? m[1].split(",").map((o) => p.slice(0, m.index) + o + p.slice(m.index + m[0].length)) : [p];
      });
    }
    // "**/x" also matches "x" at the top level, as in ordinary globs
    list = list.flatMap((p) => (p.includes("**/") ? [p, p.replace(/\*\*\//g, "")] : [p]));
    for (const p of list) out.push(p.replace(/\*+/g, "*").replace(/\\/g, "\\\\").replace(/"/g, '\\"'));
  }
  return out;
}

export function compileHarness(doc) {
  const problems = [];
  if (!doc || doc.kind !== "HarnessPolicy") problems.push("the file is not a HarnessPolicy (kind: HarnessPolicy)");
  const rules = Array.isArray(doc?.rules) ? doc.rules : [];
  if (!Array.isArray(doc?.rules)) problems.push("rules must be a list");
  const staticPolicies = {};
  rules.forEach((r, i) => {
    if (!EFFECTS.includes(r?.effect)) problems.push(`rule ${i + 1}: effect must be one of ${EFFECTS.join(", ")}`);
    if (!ACTIONS.includes(r?.action)) problems.push(`rule ${i + 1}: action must be one of ${ACTIONS.join(", ")}`);
    if (typeof r?.match !== "string" || r.match === "") problems.push(`rule ${i + 1}: match must be a non-empty string`);
    if (problems.length) return;
    const cond = patterns(r.match, r.action === "fs.read" || r.action === "fs.write").map((p) => `context.target like "${p}"`).join(" || ");
    const head = r.effect === "deny" ? "forbid" : "permit";
    staticPolicies[`r${i}`] = `${head}(principal, action == Action::"${r.action}", resource) when { ${cond} };`;
  });
  if (doc?.defaultEffect !== undefined && doc.defaultEffect !== "deny") problems.push("defaultEffect must be deny (Loom does not run an allow-by-default harness)");
  if (problems.length) throw new HarnessError(problems);
  return { staticPolicies, rules };
}

export function loadHarness(file) {
  return compileHarness(parseYaml(readFileSync(file, "utf8")));
}

/** File targets: repo-relative, normalised, no `..` escape. Returns the clean target or null when it is outside the repository. */
function cleanTarget(action, target, repoRoot) {
  if (action !== "fs.read" && action !== "fs.write") return String(target);
  let t = String(target);
  if (isAbsolute(t)) {
    t = relative(resolve(repoRoot), t);
    if (t === ".." || t.startsWith("../") || t.startsWith("..\\")) t = relative(realResolve(repoRoot), realResolve(String(target))); // /tmp is /private/tmp on macOS: compare real locations
  }
  t = posix.normalize(t.split("\\").join("/"));
  if (t === ".." || t.startsWith("../") || isAbsolute(t)) return null;
  t = t.replace(/^\.\//, "");
  return escapesThroughLink(repoRoot, t) ? null : t;
}

/**
 * The real location of a path: every symbolic link on the way is followed, INCLUDING a dangling one (a link whose target does not exist yet, which a write
 * would create), and the part that does not exist is appended as written. Throws on a link loop. (`..` is collapsed lexically before this, as Claude Code does.)
 */
function resolveReal(p, depth = 0) {
  if (depth > 40) throw new Error("too many symbolic links");
  const abs = resolve(p);
  const root = parse(abs).root;
  const parts = abs.slice(root.length).split(sep).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    const next = join(cur, parts[i]);
    let st;
    try { st = lstatSync(next); } catch { return join(cur, ...parts.slice(i)); } // does not exist: the rest is new
    if (st.isSymbolicLink()) return resolveReal(join(resolve(cur, readlinkSync(next)), ...parts.slice(i + 1)), depth + 1);
    cur = next;
  }
  return cur;
}
const realResolve = (p) => { try { return resolveReal(p); } catch { return resolve(p); } };

/** True when the real location of the target (following every symbolic link, dangling ones too) is outside the real repository folder. */
function escapesThroughLink(repoRoot, rel) {
  try {
    const realRoot = resolveReal(repoRoot);
    const real = resolveReal(resolve(repoRoot, rel));
    return real !== realRoot && !real.startsWith(realRoot + sep);
  } catch {
    return true; // cannot tell (a link loop, for one): treat as escaping
  }
}

/** Skipped when walking a folder an agent will search: git internals always, the project's root node_modules only when its own .gitignore ignores it (search tools skip it then). */
const WALK_CAP = Math.min(100000, Number(process.env.LOOM_WALK_CAP) || 100000); // the variable can only lower it (tests do); it can never raise it

/** Repo-relative files under a folder, or `truncated: true` when there are more than WALK_CAP (then the caller must refuse: it could not look at them all). */
function filesUnder(repoRoot, rel) {
  const ignoresNodeModules = (() => { try { return readFileSync(resolve(repoRoot, ".gitignore"), "utf8").split("\n").some((l) => /^\/?node_modules\/?$/.test(l.trim())); } catch { return false; } })();
  const files = [];
  const stack = [rel === "" ? "." : rel];
  while (stack.length) {
    const d = stack.pop();
    let entries;
    try { entries = readdirSync(resolve(repoRoot, d), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = d === "." ? e.name : `${d}/${e.name}`;
      if (e.isDirectory()) { if (e.name === ".git" || (p === "node_modules" && ignoresNodeModules)) continue; stack.push(p); } else files.push(p);
      if (files.length > WALK_CAP) return { files, truncated: true };
    }
  }
  return { files, truncated: false };
}

/** A Loom glob alternative as a RegExp over lower-case repo-relative paths (same `*` meaning as patterns(): anything, `/` included). */
function globRegex(p) {
  return new RegExp(`^${p.replace(/\\(["\\])/g, "$1").replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "s"); // "s": `*` also matches a newline in a file name, as Cedar `like` does
}

/** Regexes for every deny and ask rule on fs.read. A forbid always beats a permit in Cedar, so a path matching a deny one is denied; one matching an ask rule is "ask". No Cedar call per file. */
function readerRules(compiled) {
  return compiled.rules.flatMap((r, i) => ((r.effect === "deny" || r.effect === "ask") && r.action === "fs.read" ? patterns(r.match, true).map((p) => ({ re: globRegex(p), rule: i + 1, effect: r.effect, reason: r.reason })) : []));
}

/** Repo-relative paths an agent may never write, from where the harness policy sits: the factory's policy, orders, audit, loops and definition files. */
export function protectedPaths(policyFile, repoRoot) {
  // Real locations on both sides, so a repository reached through a link (or a policy given by its real path) still yields the right paths.
  const policyDir = dirname(realResolve(policyFile));
  const factoryDir = dirname(policyDir);
  const root = realResolve(repoRoot);
  return [policyDir, ...["orders", "audit", "loops", "operations.yaml", "factory.yaml"].map((n) => join(factoryDir, n))].map((p) => relative(root, p).split(sep).join("/")).filter((p) => p && p !== ".." && !p.startsWith("../"));
}

/**
 * check(compiled, { action, target, repoRoot?, protect?, tree? }) -> { decision: "allow"|"deny"|"ask", reason, rule }
 * `rule` is the 1-based number of the rule that decided; `reason` the rule's own reason text when it has one.
 * protect: repo-relative folders/files that fs.write may never touch (see protectedPaths), on top of the policy's own rules. Any path with a .git segment is always protected,
 * and a link inside the repository that leads to a protected path does not get around it (the real location is compared too).
 * tree: the target is a folder an agent is about to SEARCH (Grep, Glob): every file under it is checked too; one denied file denies the search, and so does a folder with too many files to check.
 * File targets are compared in lower case, because the default macOS and Windows file systems treat .ENV and .env as the same file.
 */
export function check(compiled, { action, target, repoRoot = process.cwd(), protect = [], tree = false }) {
  if (!ACTIONS.includes(action)) return { decision: "deny", reason: `unknown action ${String(action).slice(0, 40)}`, rule: null };
  const t = cleanTarget(action, target, repoRoot);
  if (t === null) return { decision: "deny", reason: "path is outside the repository", rule: null };
  const fold = action === "fs.read" || action === "fs.write";
  const key = fold ? t.toLowerCase() : t;
  if (action === "fs.write") {
    const real = (() => { try { return relative(realResolve(repoRoot), realResolve(resolve(repoRoot, t))).split(sep).join("/").toLowerCase(); } catch { return key; } })();
    const prot = protect.map((p) => String(p).replace(/^\.\//, "").replace(/\/+$/, "").toLowerCase()).filter(Boolean);
    const under = (k) => k.split("/").includes(".git") ? ".git" : prot.find((p) => k === p || k.startsWith(`${p}/`));
    const hit = under(key) ?? under(real);
    if (hit) return { decision: "deny", reason: `${hit} is protected: an agent may not change its own rules, ledger or git data`, rule: null };
  }
  const one = (k) => cedar.isAuthorized({
    principal: { type: "Agent", id: "agent" },
    action: { type: "Action", id: action },
    resource: { type: "Target", id: "target" },
    context: { target: k },
    policies: { staticPolicies: compiled.staticPolicies },
    entities: [],
  });
  const answer = one(key);
  if (answer.type !== "success") throw new HarnessError(answer.errors.map((e) => e.message));
  const { decision, diagnostics } = answer.response;
  const ids = diagnostics.reason; // the policies that decided
  const num = (id) => Number(id.slice(1));
  if (decision === "deny") {
    const rule = ids[0] ? num(ids[0]) : null;
    return { decision: "deny", rule: rule === null ? null : rule + 1, reason: rule === null ? "no rule allows this (default deny)" : (compiled.rules[rule].reason ?? "denied by rule") };
  }
  if (tree && action === "fs.read") {
    const { files, truncated } = filesUnder(repoRoot, t);
    if (truncated) return { decision: "deny", rule: null, reason: `more than ${WALK_CAP} files under ${t || "."}, too many to check against the policy; search a narrower folder` };
    const readers = readerRules(compiled);
    let asked = null;
    for (const f of files) {
      const low = f.toLowerCase();
      const hit = readers.find((r) => r.effect === "deny" && r.re.test(low));
      if (hit) return { decision: "deny", rule: hit.rule, reason: `this search would read ${f}, which the policy denies; search a narrower folder that does not contain it` };
      if (!asked) { const q = readers.find((r) => r.effect === "ask" && r.re.test(low)); if (q) asked = { f, q }; }
    }
    if (asked) return { decision: "ask", rule: asked.q.rule, reason: `this search would read ${asked.f}, which needs a human (${asked.q.reason ?? "ask rule"}); search a narrower folder` };
  }
  const ask = ids.map(num).filter((i) => compiled.rules[i].effect === "ask");
  if (ask.length) return { decision: "ask", rule: ask[0] + 1, reason: compiled.rules[ask[0]].reason ?? "a human must approve this" };
  return { decision: "allow", rule: num(ids[0]) + 1, reason: compiled.rules[num(ids[0])].reason ?? "allowed by rule" };
}
