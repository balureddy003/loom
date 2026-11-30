import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
  it("commits only what init wrote: a .env and other files already in the folder stay out of git, and are ignored", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    writeFileSync(join(dir, ".env"), "SECRET=1\n");
    writeFileSync(join(dir, "notes.txt"), "mine\n");
    writeFileSync(join(dir, "server.pem"), "key\n");
    expect(loom(dir, "init", ".", "--id", "fs").status).toBe(0);
    const tracked = git(dir, "ls-files");
    expect(tracked).toContain(".loom/factories/fs/factory.yaml");
    expect(tracked).not.toContain(".env");
    expect(tracked).not.toContain("notes.txt");
    expect(tracked).not.toContain("server.pem");
    expect(git(dir, "status", "--porcelain", "--ignored")).toContain("!! .env");
    expect(git(dir, "status", "--porcelain")).toContain("?? notes.txt"); // still the user's to add
  });
  it("a pre-existing .gitignore that ignores .loom is reported, not blamed on git identity, and nothing is left staged", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    writeFileSync(join(dir, ".gitignore"), ".loom\n");
    const r = loom(dir, "init", ".", "--id", "fs");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("ignored by your .gitignore");
    expect(r.stdout).not.toContain("user.name");
    expect(git(dir, "diff", "--cached", "--name-only")).not.toContain(".loom");
  });
  it("in a repository the user already has, it adds only its one lock line to .gitignore", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    git(dir, "init", "-q");
    writeFileSync(join(dir, ".gitignore"), "dist/\n");
    expect(loom(dir, "init", ".", "--id", "fs").status).toBe(0);
    expect(readFileSync(join(dir, ".gitignore"), "utf8")).toBe("dist/\n.loom/factories/*/orders/.ledger.lock\n");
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

describe("loom run exit codes", () => {
  it("an order whose next reservation exceeds its ceiling stops with 3 before the agent runs", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "1", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const first = loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "99");
    expect(first.status).toBe(3); // the default estimate (2) is already over the 1-unit ceiling
    expect(first.stdout).toContain("next agent call was refused");
    expect(first.stdout).toContain("ceiling 1");
    expect(loom(dir, "state", "ord_000001", "ready", "--override-reason", "re-run for the exit code test").status).toBe(0);
    const again = loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "99");
    expect(again.status).toBe(3);
    expect(again.stdout).toContain("ceiling");
  });
  it("accepting is refused up front when the receipt could not be written (accepted is final, so no accepted order without a receipt)", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "9", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "in-progress").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "in-inspection").status).toBe(0);
    mkdirSync(join(dir, ".loom/factories/fs/audit/receipts.ndjson"), { recursive: true }); // a folder where the receipt file should be
    expect(loom(dir, "state", "ord_000001", "accepted").status).not.toBe(0);
    expect(loom(dir, "order", "show", "ord_000001", "--json").stdout).toContain('"state": "in-inspection"');
  });
  it("loom harness check applies the same protected folders as the hook", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    const c = (t: string) => loom(dir, "harness", "check", "fs.write", t, "--policy", ".loom/factories/fs/policy/harness.yaml");
    expect(c(".loom/factories/fs/loops/x.yaml").status).toBe(1);
    expect(c("src/.git/hooks/pre-commit").status).toBe(1);
    expect(c("docs/a.md").status).toBe(0);
  });
  it("--sandbox is an opt-in claude-code profile, never a silent stub option", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    const r = loom(dir, "run", "ord_000001", "--executor", "stub", "--sandbox");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("--sandbox only works with --executor claude-code");
    expect(r.stdout).not.toContain("running");
  });
  it("a requested sandbox that cannot start fails the phase with a clear message, never an unsandboxed run", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "9", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const fake = join(dir, "claude");
    writeFileSync(fake, "#!/bin/sh\necho sandbox unavailable >&2\nexit 1\n");
    chmodSync(fake, 0o755);
    const r = spawnSync(process.execPath, [bin, "run", "ord_000001", "--executor", "claude-code", "--sandbox"], { encoding: "utf8", cwd: dir, env: { ...process.env, ...gitEnv, LOOM_CLAUDE_BIN: fake } });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("sandbox profile was requested");
    expect(r.stdout).toContain("phase failed");
  });
  it("--sandbox refuses a policy that cannot be sandboxed before the running banner", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "9", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const policy = join(dir, ".loom", "factories", "fs", "policy", "harness.yaml");
    writeFileSync(policy, readFileSync(policy, "utf8").replace(/network: none/, "network: full"));
    const r = loom(dir, "run", "ord_000001", "--executor", "claude-code", "--sandbox");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("sandbox profile cannot start");
    expect(r.stderr).toContain("unrestricted network");
    expect(r.stdout).not.toContain("running (claude-code)");
  });
  it("a loop that ends with nothing having checked the work exits 3, not 0", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    mkdirSync(join(dir, ".loom/factories/fs/loops"), { recursive: true });
    writeFileSync(join(dir, ".loom/factories/fs/loops/m.yaml"), "id: m\nphases: [{ name: act, actor: b }]\nexit: { gates: [tests] }\nbudget: { maxIterations: 1 }\n");
    writeFileSync(join(dir, ".loom/factories/fs/policy/gates.yaml"), "kind: x-VerificationGates\nspecVersion: 0.1.0\ngates:\n  - { id: tests }\n");
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "9", "--price", "5", "--loop", "m").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const r = loom(dir, "run", "ord_000001", "--executor", "stub");
    expect(r.stdout).toContain("NOTHING checked the work");
    expect(r.status).toBe(3);
  });
  it("when the default test gate cannot work in a fresh folder, the run says which gate failed and how to fix it", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "20", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const r = loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "1");
    expect(r.stdout).toContain('Gate "tests" failed');
    expect(r.stdout).toContain("policy/gates.yaml");
    expect(r.stdout).toContain("--test-command");
  });
  it("init warns when there is no package.json, so the default npm test check cannot pass; not when --test-command is given", () => {
    const a = mkdtempSync(join(tmpdir(), "fs-"));
    const r = loom(a, "init", ".", "--id", "fs", "--no-git");
    expect(r.stdout).toContain("no package.json here");
    expect(r.stdout).toContain("--test-command");
    const b = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(b, "init", ".", "--id", "fs", "--no-git", "--test-command", "true").stdout).not.toContain("no package.json");
    const c = mkdtempSync(join(tmpdir(), "fs-"));
    writeFileSync(join(c, "package.json"), "{}");
    expect(loom(c, "init", ".", "--id", "fs", "--no-git").stdout).not.toContain("no package.json");
  });
  it("a run after acceptance fails before the banner and says accepted is final", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git", "--test-command", "node -e process.exit(0)").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "5", "--price", "8").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    expect(loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "1").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "accepted", "--by", "Test").status).toBe(0);
    const again = loom(dir, "run", "ord_000001", "--executor", "stub");
    expect(again.status).toBe(1);
    expect(again.stderr).toContain("accepted is final");
    expect(again.stderr).toContain("Create a new order");
    expect(again.stdout).not.toContain("running");
  });
  it("a run that refuses the next reservation says what it did and what is left", () => {
    const dir = mkdtempSync(join(tmpdir(), "fs-"));
    expect(loom(dir, "init", ".", "--id", "fs", "--no-git").status).toBe(0);
    expect(loom(dir, "order", "new", "--title", "t", "--outcome", "o", "--gate", "g", "--ceiling", "1", "--price", "5").status).toBe(0);
    expect(loom(dir, "state", "ord_000001", "ready").status).toBe(0);
    const r = loom(dir, "run", "ord_000001", "--executor", "stub", "--accept-on", "1");
    expect(r.status).toBe(3);
    expect(r.stdout).toContain("next agent call was refused before it ran");
    expect(r.stdout).toContain("Estimate 2 units");
    expect(r.stdout).toContain("budget left 1");
    expect(r.stdout).toContain("Exception card: factories/fs/orders/");
    expect(loom(dir, "order", "show", "ord_000001").stdout).toContain("ceiling: 1 units");
  });
});
