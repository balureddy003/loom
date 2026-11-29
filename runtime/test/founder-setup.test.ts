import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const bin = join(__dirname, "..", "bin/loom.mjs");
const gitEnv = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@e.x", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@e.x" };
const loom = (cwd: string, ...a: string[]) => spawnSync(process.execPath, [bin, ...a], { encoding: "utf8", cwd, env: { ...process.env, ...gitEnv } });
const git = (cwd: string, ...a: string[]) => spawnSync("git", a, { encoding: "utf8", cwd }).stdout.trim();

describe("loom init sets the project up for git and agents", () => {
  it("creates a repository, .gitignore, root AGENTS.md and skill, and commits", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    const r = loom(dir, "init", ".", "--id", "fs");
    expect(r.status).toBe(0);
    expect(existsSync(join(dir, ".git"))).toBe(true);
    expect(readFileSync(join(dir, ".gitignore"), "utf8")).toContain("node_modules/");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(dir, ".claude/skills/plan-order/SKILL.md"))).toBe(true);
    expect(git(dir, "log", "--oneline")).toContain("initialise Loom factory");
    expect(git(dir, "status", "--porcelain")).toBe("");
    expect(git(dir, "ls-files")).toContain(".loom/factories/fs/factory.yaml");
  });
  it("leaves an existing repository uncommitted and never overwrites AGENTS.md", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    git(dir, "init", "-q");
    writeFileSync(join(dir, "AGENTS.md"), "mine\n");
    const r = loom(dir, "init", ".", "--id", "fs");
    expect(r.status).toBe(0);
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe("mine\n");
    expect(r.stdout).toContain("nothing was committed");
    expect(git(dir, "log", "--oneline")).toBe("");
  });
  it("--no-git skips git and .gitignore", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(existsSync(join(dir, ".git"))).toBe(false);
    expect(existsSync(join(dir, ".gitignore"))).toBe(false);
  });
});

describe("loom order new records SLA, warranty and bill of context", () => {
  const base = ["order", "new", "--title", "T", "--outcome", "O", "--gate", "g", "--ceiling", "5", "--price", "8"];
  it("writes them and the result validates", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    loom(dir, "init", ".", "--id", "fs");
    const r = loom(dir, ...base, "--sla", "24", "--warranty", "14", "--remedy", "refund", "--context", "product-context");
    expect(r.status).toBe(0);
    const file = readFileSync(join(dir, ".loom/factories/fs/orders/000001-t.yaml"), "utf8");
    const o = parse(file.replace(/^#.*\n/, ""));
    expect(o.sla).toEqual({ maxCycleHours: 24 });
    expect(o.warranty).toEqual({ days: 14, remedy: "refund" });
    expect(o.billOfContext).toEqual([{ pack: "product-context", version: "0.1.0" }]);
    expect(loom(dir, "validate", ".loom").status).toBe(0);
    expect(loom(dir, "order", "show", "ord_000001").stdout).toContain("product-context@0.1.0");
  });
  it("refuses a missing pack, bad sla and bad remedy, writing nothing", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    loom(dir, "init", ".", "--id", "fs");
    expect(loom(dir, ...base, "--context", "nope").stderr).toContain("not found");
    expect(loom(dir, ...base, "--sla", "-3").status).toBe(1);
    expect(loom(dir, ...base, "--warranty", "5", "--remedy", "pizza").status).toBe(1);
    expect(loom(dir, "order", "list").stdout).toContain("no orders yet");
  });
});
