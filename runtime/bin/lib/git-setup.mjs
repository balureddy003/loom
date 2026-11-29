// What `loom init` does around the factory files so the project is usable by agents and tracked in git:
// puts AGENTS.md and the plan-order skill where coding agents read them, writes .gitignore lines, and (only in a repository
// that init itself created) makes the first commit. It never overwrites a file and never fails the init: problems come back as notes.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";

const IGNORE = ["node_modules/", ".loom/factories/*/orders/.ledger.lock", "*.tmp"];

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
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

  const ignorePath = join(dir, ".gitignore");
  const have = existsSync(ignorePath) ? readFileSync(ignorePath, "utf8") : "";
  const missing = IGNORE.filter((l) => !have.split("\n").includes(l));
  if (missing.length) {
    if (have) appendFileSync(ignorePath, `${have.endsWith("\n") ? "" : "\n"}${missing.join("\n")}\n`);
    else writeFileSync(ignorePath, `${missing.join("\n")}\n`);
    wrote.push(".gitignore");
  }
  let inRepo = true;
  try {
    git(dir, ["rev-parse", "--is-inside-work-tree"]);
  } catch {
    inRepo = false;
  }
  if (inRepo) {
    notes.push("this folder is already in a git repository; nothing was committed. Review and commit .loom, AGENTS.md and .claude yourself");
    return { wrote, notes };
  }
  try {
    git(dir, ["init", "-q"]);
    wrote.push(".git (new repository)");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-q", "-m", "chore: initialise Loom factory"]);
    notes.push("committed the new factory (first commit)");
  } catch (e) {
    notes.push(`git is set up but the first commit failed (${String(e.stderr || e.message).split("\n")[0]}); set user.name and user.email, then run: git add -A && git commit -m "init Loom factory"`);
  }
  return { wrote, notes };
}
