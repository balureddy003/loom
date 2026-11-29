// What `loom init` does around the factory files so the project is usable by agents and tracked in git:
// puts AGENTS.md and the plan-order skill where coding agents read them, writes .gitignore lines, and (only in a folder that is not yet
// in a repository) creates one and commits ONLY the files init itself wrote. It never overwrites a file and never fails the init: problems come back as notes.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, parse, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const LOCK = ".loom/factories/*/orders/.ledger.lock";
// For a repository init creates. Secrets and keys come first: nothing init stages can pick them up, and later `git add -A` runs will not either.
const NEW_REPO_IGNORE = [".env", ".env.*", "*.pem", "*.key", "node_modules/", LOCK, "*.tmp"];

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

/** "yes", "no" (git says this is not a repository), or "unknown" (git failed for another reason, such as dubious ownership or no git installed). */
function repoState(dir) {
  try {
    git(dir, ["rev-parse", "--is-inside-work-tree"]);
    return "yes";
  } catch (e) {
    return /not a git repository/i.test(String(e.stderr)) ? "no" : "unknown";
  }
}

/** @returns {{ wrote: string[], notes: string[] }} */
export function setupProject({ dir, factoryDir, noGit = false }) {
  const wrote = [];
  const notes = [];
  const place = (from, to) => {
    if (!existsSync(join(factoryDir, from))) return;
    if (existsSync(join(dir, to))) {
      notes.push(`${to} already exists; left alone (the factory's copy is .loom/.../${from})`);
      return;
    }
    mkdirSync(dirname(join(dir, to)), { recursive: true });
    copyFileSync(join(factoryDir, from), join(dir, to));
    wrote.push(to);
  };
  place("AGENTS.md", "AGENTS.md");
  place("skills/plan-order/SKILL.md", ".claude/skills/plan-order/SKILL.md");
  if (noGit) return { wrote, notes };

  const state = repoState(dir);
  if (state === "unknown") {
    notes.push("could not tell whether this folder is a git repository (git is missing or refused to run, for example over folder ownership); init made no git changes. Fix that, then commit .loom, AGENTS.md and .claude yourself");
    return { wrote, notes };
  }
  const here = resolve(dir);
  if (state === "no" && (here === resolve(homedir()) || here === parse(here).root)) {
    notes.push("this is your home or the filesystem root, so init did not create a git repository here; run loom init inside a project folder");
    return { wrote, notes };
  }

  const ignorePath = join(dir, ".gitignore");
  const have = existsSync(ignorePath) ? readFileSync(ignorePath, "utf8") : "";
  // In a repository the user already has, add only the one line Loom needs and leave the rest of their .gitignore alone.
  const missing = (state === "no" ? NEW_REPO_IGNORE : [LOCK]).filter((l) => !have.split("\n").includes(l));
  if (missing.length) {
    if (have) appendFileSync(ignorePath, `${have.endsWith("\n") ? "" : "\n"}${missing.join("\n")}\n`);
    else writeFileSync(ignorePath, `${missing.join("\n")}\n`);
    wrote.push(".gitignore");
  }
  if (state === "yes") {
    notes.push("this folder is already in a git repository; nothing was committed. Review and commit .loom, AGENTS.md and .claude yourself");
    return { wrote, notes };
  }
  try {
    git(dir, ["init", "-q"]);
    wrote.push(".git (new repository)");
    // Stage exactly what init wrote, never `add -A`: other files already in this folder (a .env, build output, notes) are the user's to add.
    const wanted = [relative(dir, factoryDir), ".gitignore", ...wrote.filter((w) => w === "AGENTS.md" || w.startsWith(".claude/"))].filter((p) => p && existsSync(join(dir, p)));
    // A path the user's own .gitignore already lists cannot be added: say so instead of failing with a misleading git error.
    const ignored = (p) => { try { git(dir, ["check-ignore", "-q", "--", p]); return true; } catch { return false; } };
    const paths = wanted.filter((p) => !ignored(p));
    for (const p of wanted.filter((q) => !paths.includes(q))) notes.push(`${p} is ignored by your .gitignore, so it was not committed`);
    if (!paths.length) { notes.push("nothing to commit: every file init wrote is ignored by .gitignore"); return { wrote, notes }; }
    git(dir, ["add", "--", ...paths]);
    git(dir, ["commit", "-q", "-m", "chore: initialise Loom factory"]);
    notes.push("committed the new factory files (first commit); other files in this folder were left untracked on purpose");
  } catch (e) {
    const why = String(e.stderr || e.message).split("\n")[0];
    const identity = /user\.(name|email)|identity|author/i.test(String(e.stderr || e.message));
    notes.push(`git is set up but the first commit failed (${why})${identity ? "; set user.name and user.email, then run: git add .loom .gitignore AGENTS.md .claude && git commit -m \"init Loom factory\"" : ""}`);
  }
  return { wrote, notes };
}
