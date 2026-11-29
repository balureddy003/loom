import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { initWorkspace } from "../bin/lib/workspace.mjs";
import { buildPrompt, classifyBlocked, parseClaudeResult, toHarnessAction, toolsFor } from "../bin/lib/claude-map.mjs";

const repo = join(__dirname, "..", "..");
const policy = join(repo, "factories/loom-core/policy/harness.yaml");
const hookPath = join(repo, "runtime/bin/adapters/claude-hook.mjs");
const runHook = (input: string, env: Record<string, string> = {}) => spawnSync(process.execPath, [hookPath], { input, encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: policy, LOOM_PHASE: "act", ...env } });
const hook = (input: unknown, env: Record<string, string> = {}) => {
  return JSON.parse(runHook(JSON.stringify(input), env).stdout).hookSpecificOutput.permissionDecision as string;
};
const logLines = (file: string) => readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

describe("tool call to harness action", () => {
  it("resolves a filesystem target to its real path when a repo root is given", () => {
    const dir = mkdtempSync(join(tmpdir(), "mapreal-"));
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, ".env"), "SECRET=1");
    symlinkSync("../.env", join(dir, "docs/leak"));
    expect(toHarnessAction("Read", { file_path: "docs/leak" }, dir)).toEqual({ action: "fs.read", target: ".env" });
    expect(toHarnessAction("Read", { file_path: "docs/leak" })).toEqual({ action: "fs.read", target: "docs/leak" });
  });
  it("maps tools", () => {
    expect(toHarnessAction("Read", { file_path: "a.ts" })).toEqual({ action: "fs.read", target: "a.ts" });
    expect(toHarnessAction("Edit", { file_path: "docs/a.md" })).toEqual({ action: "fs.write", target: "docs/a.md" });
    expect(toHarnessAction("Bash", { command: "git push origin main" })).toMatchObject({ action: "git.push" });
    expect(toHarnessAction("Bash", { command: "ls" })).toEqual({ action: "shell.exec", target: "ls" });
    expect(toHarnessAction("WebFetch", { url: "https://x" })).toMatchObject({ action: "net.request" });
    expect(toHarnessAction("Mystery", {})).toBeNull();
  });
});

describe("PreToolUse hook (real process, real Cedar policy)", () => {
  it("logs every non-allow decision to LOOM_HOOK_LOG so the engine can report it", () => {
    const dir = mkdtempSync(join(tmpdir(), "hooklog-"));
    const log = join(dir, "b.ndjson");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "spec/x.json" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("ask");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "docs/ok.md" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("allow");
    expect(hook({ tool_name: "Read", tool_input: { file_path: ".env" }, cwd: repo }, { LOOM_HOOK_LOG: log })).toBe("deny");
    const lines = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.map((l) => [l.decision, l.target])).toEqual([["ask", "spec/x.json"], ["deny", ".env"]]);
  });
  it("allows docs writes, asks for spec, denies secrets, shell rm and unknown tools", () => {
    expect(hook({ tool_name: "Write", tool_input: { file_path: "docs/a.md" }, cwd: repo })).toBe("allow");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "spec/schemas/x.json" }, cwd: repo })).toBe("ask");
    expect(hook({ tool_name: "Read", tool_input: { file_path: ".env" }, cwd: repo })).toBe("deny");
    expect(hook({ tool_name: "Bash", tool_input: { command: "rm -rf /" }, cwd: repo })).toBe("deny");
    expect(hook({ tool_name: "Mystery", tool_input: {}, cwd: repo })).toBe("deny");
  });
  it("fails closed: no policy is a deny; a bad policy path or bad input exits 2 (the only exit code Claude Code treats as a block)", () => {
    expect(hook({ tool_name: "Read", tool_input: { file_path: "a" } }, { LOOM_HARNESS_POLICY: "" })).toBe("deny");
    expect(runHook(JSON.stringify({ tool_name: "Read", tool_input: { file_path: "a" } }), { LOOM_HARNESS_POLICY: "/nope.yaml" }).status).toBe(2);
    expect(runHook("not json").status).toBe(2);
  });
  it("logs a deny reason for malformed stdin, a missing policy file and a policy that cannot parse", () => {
    const dir = mkdtempSync(join(tmpdir(), "hookbad-"));
    const log = join(dir, "blocked.ndjson");
    const badPolicy = join(dir, "bad.yaml");
    writeFileSync(badPolicy, "kind: HarnessPolicy\nrules:\n  - [\n");
    const input = JSON.stringify({ tool_name: "Read", tool_input: { file_path: "a" } });
    const cases: { name: string; input: string; env: Record<string, string> }[] = [
      { name: "malformed stdin", input: "not json", env: {} },
      { name: "missing policy", input, env: { LOOM_HARNESS_POLICY: join(dir, "missing.yaml") } },
      { name: "unparseable policy", input, env: { LOOM_HARNESS_POLICY: badPolicy } },
    ];
    for (const c of cases) {
      const r = runHook(c.input, { LOOM_HOOK_LOG: log, ...c.env });
      expect(r.status, c.name).toBe(2);
      expect(r.stderr, c.name).toContain("Loom harness: blocked");
    }
    const entries = logLines(log);
    expect(entries).toHaveLength(cases.length);
    for (const e of entries) {
      expect(e.decision).toBe("deny");
      expect(typeof e.reason).toBe("string");
      expect(e.reason.length).toBeGreaterThan(0);
    }
  });
  it("times out a hook that is still waiting for input and logs why", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hooktimeout-"));
    const log = join(dir, "blocked.ndjson");
    const child = spawn(process.execPath, [hookPath], {
      env: { ...process.env, LOOM_HARNESS_POLICY: policy, LOOM_PHASE: "act", LOOM_HOOK_LOG: log, LOOM_HOOK_TIMEOUT_MS: "100" },
      stdio: ["pipe", "pipe", "pipe"],
    });
    child.stdin.write("{"); // valid JSON is never completed, so the hook waits for the rest of stdin
    const status = await new Promise<number | null>((resolve, reject) => {
      const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("hook did not hit its timeout")); }, 3000);
      child.on("close", (code) => { clearTimeout(timer); resolve(code); });
    });
    child.stdin.destroy();
    expect(status).toBe(2);
    const entries = logLines(log);
    expect(entries[0]).toMatchObject({ decision: "deny" });
    expect(entries[0].reason).toContain("timeout");
  });
  it("keeps the factory's own files protected when the policy is read from a pinned copy outside the repo", () => {
    const dir = mkdtempSync(join(tmpdir(), "hookpinned-"));
    const copy = join(dir, "harness.yaml");
    writeFileSync(copy, readFileSync(policy));
    const input = JSON.stringify({ tool_name: "Write", tool_input: { file_path: "factories/loom-core/orders/ledger.yaml" }, cwd: repo });
    const decision = (env: Record<string, string>) => JSON.parse(runHook(input, env).stdout).hookSpecificOutput.permissionDecision;
    expect(decision({ LOOM_HARNESS_POLICY: copy, LOOM_HARNESS_POLICY_SOURCE: policy })).toBe("deny");
  });
  it("never lets the agent write its own rules, ledger, audit trail or git data, in any letter case", () => {
    for (const f of ["factories/loom-core/policy/gates.yaml", "factories/loom-core/policy/harness.yaml", "factories/loom-core/orders/ledger.yaml", "factories/loom-core/audit/receipts.ndjson", ".git/hooks/pre-commit", ".GIT/hooks/pre-commit", "Factories/Loom-Core/Policy/gates.yaml"]) {
      expect(hook({ tool_name: "Write", tool_input: { file_path: f }, cwd: repo }), f).toBe("deny");
    }
  });
  it("matches paths without regard to letter case, as macOS and Windows do", () => {
    expect(hook({ tool_name: "Read", tool_input: { file_path: ".ENV" }, cwd: repo })).toBe("deny");
    expect(hook({ tool_name: "Read", tool_input: { file_path: "config/.Env.Local" }, cwd: repo })).toBe("deny");
    for (const [up, low] of [["PACKAGE.JSON", "package.json"], [".GITHUB/workflows/x.yml", ".github/workflows/x.yml"], ["SPEC/schemas/x.json", "spec/schemas/x.json"]]) {
      const lower = hook({ tool_name: "Write", tool_input: { file_path: low }, cwd: repo });
      expect(lower, low).not.toBe("allow"); // the policy does gate these
      expect(hook({ tool_name: "Write", tool_input: { file_path: up }, cwd: repo }), up).toBe(lower);
    }
  });
  it("Grep and Glob are checked across the folder they search, so a search cannot read a denied file", () => {
    const dir = mkdtempSync(join(tmpdir(), "grep-"));
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src", "a.ts"), "x");
    writeFileSync(join(dir, ".env"), "SECRET=1");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "SECRET" }, cwd: dir })).toBe("deny"); // no path: the whole repository, which holds .env
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "SECRET", path: "." }, cwd: dir })).toBe("deny");
    expect(hook({ tool_name: "Glob", tool_input: { pattern: "**/*" }, cwd: dir })).toBe("deny");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "src" }, cwd: dir })).toBe("allow");
    expect(hook({ tool_name: "Glob", tool_input: { pattern: "../**/*" }, cwd: dir })).toBe("deny"); // outside the repository
  });
  it("the critique prompt carries the engine's gate result and tells the critic it cannot run tests", () => {
    const p = buildPrompt({ phase: "critique", iteration: 1, order: { id: "ord_000001", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] }, history: [{ phase: "gates", summary: "passed: tests (pass)", detail: 'Gate "tests": pass. exit 0: 3 passing', verdict: "accept" }] });
    expect(p).toContain("Automated checks the engine ran");
    expect(p).toContain("exit 0: 3 passing");
    expect(p).toContain("cannot run tests");
  });
  it("an unset or unknown phase is read-only too (fail closed), and only act and improve may write", () => {
    const w = { tool_name: "Write", tool_input: { file_path: "docs/a.md" }, cwd: repo };
    expect(hook(w, { LOOM_PHASE: "" })).toBe("deny");
    expect(hook(w, { LOOM_PHASE: "PLAN" })).toBe("deny");
    expect(hook(w, { LOOM_PHASE: "bogus" })).toBe("deny");
    expect(hook(w, { LOOM_PHASE: "improve" })).toBe("allow");
  });
  it("protects the whole factory definition (loops, operations, factory.yaml) and any nested .git, and sees through a link to a protected folder", () => {
    for (const f of ["factories/loom-core/loops/build-feature.yaml", "factories/loom-core/operations.yaml", "factories/loom-core/factory.yaml", "src/.git/hooks/pre-commit", "sub/.GIT/config"]) {
      expect(hook({ tool_name: "Write", tool_input: { file_path: f }, cwd: repo }), f).toBe("deny");
    }
    const dir = mkdtempSync(join(tmpdir(), "lnk-"));
    mkdirSync(join(dir, "factories/f/policy"), { recursive: true });
    writeFileSync(join(dir, "factories/f/policy/harness.yaml"), readFileSync(policy, "utf8"));
    symlinkSync(join(dir, "factories/f/policy"), join(dir, "lnk"));
    const pol = join(dir, "factories/f/policy/harness.yaml");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "lnk/gates.yaml" }, cwd: dir }, { LOOM_HARNESS_POLICY: pol })).toBe("deny");
    expect(hook({ tool_name: "Write", tool_input: { file_path: "docs/ok.md" }, cwd: dir }, { LOOM_HARNESS_POLICY: pol })).toBe("allow");
  });
  it("judges the real path behind a link inside the repo, not the link name", () => {
    const dir = mkdtempSync(join(tmpdir(), "linkin-"));
    for (const d of ["docs", "spec", "factories/f/policy", "factories/f/orders"]) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, ".env"), "SECRET=1");
    writeFileSync(join(dir, "spec/x.json"), "{}");
    writeFileSync(join(dir, "factories/f/policy/harness.yaml"), readFileSync(policy, "utf8"));
    writeFileSync(join(dir, "factories/f/orders/ledger.yaml"), "orders: []\n");
    const pol = join(dir, "factories/f/policy/harness.yaml");
    symlinkSync("../.env", join(dir, "docs/leak"));
    symlinkSync("../spec/x.json", join(dir, "docs/spec-link"));
    symlinkSync("../factories/f/policy/harness.yaml", join(dir, "docs/policy-link"));
    symlinkSync("../factories/f/orders/ledger.yaml", join(dir, "docs/ledger-link"));
    const at = (tool_name: string, file_path: string) => hook({ tool_name, tool_input: { file_path }, cwd: dir }, { LOOM_HARNESS_POLICY: pol });
    expect(at("Read", "docs/leak")).toBe("deny");
    expect(at("Write", "docs/leak")).toBe("deny");
    expect(at("Write", "docs/spec-link")).toBe("ask");
    expect(at("Write", "docs/policy-link")).toBe("deny");
    expect(at("Write", "docs/ledger-link")).toBe("deny");
    expect(at("Write", "docs/ok.md")).toBe("allow");
  });
  it("a dangling link to a protected path (or out of the repo) is followed, and a repo reached through a link still gets its protected paths", () => {
    const dir = mkdtempSync(join(tmpdir(), "dang-"));
    mkdirSync(join(dir, "factories/f/policy"), { recursive: true });
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, "factories/f/policy/harness.yaml"), readFileSync(policy, "utf8"));
    const pol = join(dir, "factories/f/policy/harness.yaml");
    symlinkSync("../factories/f/policy/newfile", join(dir, "docs/np")); // target does not exist yet
    symlinkSync(join(dir, "factories/f/policy/nf"), join(dir, "docs/np2")); // absolute, dangling
    symlinkSync("../../outside/newfile", join(dir, "docs/onew")); // dangling, out of the repo
    for (const f of ["docs/np", "docs/np2", "docs/onew"]) expect(hook({ tool_name: "Write", tool_input: { file_path: f }, cwd: dir }, { LOOM_HARNESS_POLICY: pol }), f).toBe("deny");
    const viaLink = join(mkdtempSync(join(tmpdir(), "rootlink-")), "r");
    symlinkSync(dir, viaLink); // the repository is reached through a link; the policy is given by its real path
    expect(hook({ tool_name: "Write", tool_input: { file_path: "factories/f/orders/x.yaml" }, cwd: viaLink }, { LOOM_HARNESS_POLICY: pol })).toBe("deny");
  });
  it("an ask rule on reads is honoured by a search, a newline in a file name does not hide a denied file, and node_modules is skipped at the root only", () => {
    const dir = mkdtempSync(join(tmpdir(), "askr-"));
    mkdirSync(join(dir, "secrets"));
    writeFileSync(join(dir, "secrets/k"), "x");
    mkdirSync(join(dir, "a"));
    writeFileSync(join(dir, "a/.env\nx"), "x");
    const pol = join(dir, "p.yaml");
    writeFileSync(pol, "kind: HarnessPolicy\nspecVersion: 0.1.0\nid: t\ndefaultEffect: deny\nrules:\n  - { effect: allow, action: fs.read, match: \"**\" }\n  - { effect: ask, action: fs.read, match: \"secrets/**\", reason: needs a human }\n  - { effect: deny, action: fs.read, match: \"**/.env*\" }\n");
    const env = { LOOM_HARNESS_POLICY: pol };
    expect(hook({ tool_name: "Read", tool_input: { file_path: "secrets/k" }, cwd: dir }, env)).toBe("ask");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "secrets" }, cwd: dir }, env)).toBe("ask");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "a" }, cwd: dir }, env)).toBe("deny");
    mkdirSync(join(dir, "pkg/node_modules/m"), { recursive: true });
    writeFileSync(join(dir, "pkg/node_modules/m/.env"), "x");
    writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "pkg" }, cwd: dir }, env)).toBe("deny"); // a nested node_modules is not what the root ignore covers
  });
  it("a search that cannot be fully checked is refused: too many files, and node_modules unless the project ignores it", () => {
    const mk = () => { const d = mkdtempSync(join(tmpdir(), "walk-")); mkdirSync(join(d, "src")); writeFileSync(join(d, "src/a.ts"), "x"); return d; };
    const many = mk();
    for (let i = 0; i < 30; i++) writeFileSync(join(many, "src", `f${i}.ts`), "x");
    writeFileSync(join(many, "src", "zzz.env"), ""); // not a denied name; only the count matters here
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "src" }, cwd: many })).toBe("allow");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "x", path: "src" }, cwd: many }, { LOOM_WALK_CAP: "10" })).toBe("deny"); // over the cap: refuse, never allow what was not checked
    const nm = mk();
    mkdirSync(join(nm, "node_modules/pkg"), { recursive: true });
    writeFileSync(join(nm, "node_modules/pkg/.env"), "SECRET=1");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "S" }, cwd: nm })).toBe("deny"); // node_modules is searched unless the project ignores it
    writeFileSync(join(nm, ".gitignore"), "node_modules/\n");
    expect(hook({ tool_name: "Grep", tool_input: { pattern: "S" }, cwd: nm })).toBe("allow");
  });
  it("a wide or .. Glob pattern is judged where it points, even when a path is given", () => {
    const dir = mkdtempSync(join(tmpdir(), "glob-"));
    mkdirSync(join(dir, "src"));
    expect(hook({ tool_name: "Glob", tool_input: { path: "src", pattern: "../../**/*" }, cwd: dir })).toBe("deny");
    expect(hook({ tool_name: "Glob", tool_input: { path: "src", pattern: "/etc/*" }, cwd: dir })).toBe("deny");
    expect(hook({ tool_name: "Glob", tool_input: { path: "src", pattern: "*.ts" }, cwd: dir })).toBe("allow");
  });
  it("plan and critique are read-only whatever the policy allows; act is not", () => {
    const w = { tool_name: "Write", tool_input: { file_path: "docs/a.md" }, cwd: repo };
    expect(hook(w, { LOOM_PHASE: "plan" })).toBe("deny");
    expect(hook(w, { LOOM_PHASE: "critique" })).toBe("deny");
    expect(hook(w, { LOOM_PHASE: "act" })).toBe("allow");
    expect(hook({ tool_name: "Read", tool_input: { file_path: "README.md" }, cwd: repo }, { LOOM_PHASE: "critique" })).toBe("allow");
  });
  it("the starting policy denies an agent push to main and a force push (the rule matches real command lines)", () => {
    const dir = mkdtempSync(join(tmpdir(), "tpl-"));
    initWorkspace({ dir, id: "tf" });
    const pol = join(dir, ".loom/factories/tf/policy/harness.yaml");
    const h = (command: string) => hook({ tool_name: "Bash", tool_input: { command }, cwd: dir }, { LOOM_HARNESS_POLICY: pol });
    expect(h("git push origin main")).toBe("deny");
    expect(h("git push --force origin feature")).toBe("deny");
    expect(h("git push -f")).toBe("deny");
    expect(h("git push origin feature")).toBe("ask");
    expect(hook({ tool_name: "Write", tool_input: { file_path: ".loom/factories/tf/policy/gates.yaml" }, cwd: dir }, { LOOM_HARNESS_POLICY: pol })).toBe("deny");
  });
});

describe("prompt and result parsing", () => {
  it("hands the last critique and failed gate evidence to improve (every phase is a fresh session)", () => {
    const history = [
      { phase: "plan", summary: "p", detail: "THE-PLAN" },
      { phase: "act", summary: "a", detail: "BUILT-IT" },
      { phase: "critique", summary: "c", detail: "1. FINDING-ONE missing package.json\nVERDICT: REJECT", verdict: "reject" },
      { phase: "gates", summary: "failed: tests", detail: 'Gate "tests" FAILED:\nno package.json', verdict: "reject" },
    ];
    const p = buildPrompt({ phase: "improve", iteration: 1, order: { id: "ord_1", title: "T" }, packs: { read: [], missing: [] }, history });
    expect(p).toContain("FINDING-ONE missing package.json");
    expect(p).toContain("no package.json");
    expect(p).toContain("THE-PLAN");
    expect(buildPrompt({ phase: "plan", iteration: 1, order: { id: "o" }, history })).not.toContain("FINDING-ONE");
  });
  it("an ask on a tool the phase does not offer is a denial; an ask on an offered tool needs a human", () => {
    const entries = [
      { tool: "Bash", action: "shell.exec", target: "ls", decision: "ask", reason: "Shell commands need a human" },
      { tool: "Write", action: "fs.write", target: "package.json", decision: "ask", reason: "New dependencies need a human" },
    ];
    expect(classifyBlocked(entries, "plan").map((e) => e.decision)).toEqual(["deny", "deny"]); // plan offers read tools only
    expect(classifyBlocked(entries, "act").map((e) => e.decision)).toEqual(["deny", "ask"]);
  });
  it("passes the hook's blocked list through", () => {
    const r = parseClaudeResult({ result: "x" }, { phase: "act", blocked: [{ action: "fs.write", target: "package.json", decision: "ask", reason: "New dependencies need a human" }] });
    expect((r.blocked?.[0] as { decision: string }).decision).toBe("ask");
  });
  it("critique is rejected unless the last line is an explicit ACCEPT", () => {
    expect(parseClaudeResult({ result: "1. fine\nVERDICT: ACCEPT", total_cost_usd: 0.5 }, { phase: "critique" }).verdict).toBe("accept");
    expect(parseClaudeResult({ result: "looks good", total_cost_usd: 0.5 }, { phase: "critique" }).verdict).toBe("reject");
    expect(parseClaudeResult({ result: "VERDICT: ACCEPT but wait\nVERDICT: REJECT" }, { phase: "critique" }).verdict).toBe("reject");
  });
  it("converts dollars to units and refuses an error result", () => {
    expect(parseClaudeResult({ result: "x", total_cost_usd: 0.9 }, { phase: "act", unitUsd: 3 }).costUnits).toBe(0.3);
    expect(parseClaudeResult({ result: "x", total_cost_usd: 0.1234567 }, { phase: "act" }).costUnits).toBe(0.13); // rounds up to cents, as the ledger takes 2 decimals
    // an error result is not thrown away: its cost is real, so it comes back marked failed and the engine records the cost, then stops
    expect(parseClaudeResult({ result: "boom", total_cost_usd: 0.5, is_error: true }, { phase: "act" })).toMatchObject({ failed: true, costUnits: 0.5, summary: expect.stringContaining("error") });
  });
  it("plan and critique get read-only tools; act gets edit and write but no shell", () => {
    expect(toolsFor("plan")).toEqual(["Read", "Grep", "Glob"]);
    expect(toolsFor("act")).toContain("Edit");
    expect(toolsFor("act")).not.toContain("Bash");
    expect(buildPrompt({ phase: "plan", iteration: 1, order: { id: "ord_1", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] } })).toContain("Write NO files");
  });
});

describe("adapter program with a fake claude", () => {
  it("runs, passes a tool allowlist and the hook, and prints the engine contract", () => {
    const dir = mkdtempSync(join(tmpdir(), "fakeclaude-"));
    const fake = join(dir, "claude");
    writeFileSync(fake, `#!/bin/sh
echo "$@" > "${dir}/args.txt"
prev=
for a in "$@"; do
  if [ "$prev" = "--settings" ]; then cp "$a" "${dir}/settings.json"; fi
  prev="$a"
done
printf '%s' "$LOOM_HARNESS_POLICY" > "${dir}/policy-path.txt"
cp "$LOOM_HARNESS_POLICY" "${dir}/policy.yaml"
printf '%s' '{"result":"plan done","total_cost_usd":0.25,"is_error":false}'
`);
    chmodSync(fake, 0o755);
    const req = { phase: { name: "plan", actor: "planner" }, iteration: 1, order: { id: "ord_000001", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] } };
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: JSON.stringify(req), encoding: "utf8", env: { ...process.env, LOOM_CLAUDE_BIN: fake, LOOM_HARNESS_POLICY: policy } });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual({ summary: "plan done", detail: "plan done", costUnits: 0.25 });
    const args = readFileSync(join(dir, "args.txt"), "utf8");
    expect(args).toContain("--allowedTools Read Grep Glob");
    expect(args).toContain("--max-budget-usd 2");
    expect(args).toContain("--setting-sources user");
    expect(args).not.toContain("--bare");
    expect(args).not.toContain("PreToolUse");
    const settings = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8"));
    expect(settings.disableAllHooks).toBe(false);
    expect(settings.hooks.PreToolUse[0].matcher).toBe("*");
    expect(settings.hooks.PreToolUse[0].hooks[0]).toMatchObject({ type: "command", timeout: 10, onFailure: "block" });
  });
  const fakeRun = (script: string, order: Record<string, unknown> = {}, phase = "plan", env: Record<string, string> = {}, policyFile = policy) => {
    const dir = mkdtempSync(join(tmpdir(), "fakeclaude-"));
    const fake = join(dir, "claude");
    writeFileSync(fake, `#!/bin/sh
echo "$@" > "${dir}/args.txt"
echo "$LOOM_PHASE" > "${dir}/phase.txt"
prev=
for a in "$@"; do
  if [ "$prev" = "--settings" ]; then cp "$a" "${dir}/settings.json"; fi
  prev="$a"
done
printf '%s' "$LOOM_HARNESS_POLICY" > "${dir}/policy-path.txt"
printf '%s' "$LOOM_HARNESS_POLICY_SOURCE" > "${dir}/policy-source.txt"
cp "$LOOM_HARNESS_POLICY" "${dir}/policy.yaml"
${script}
`);
    chmodSync(fake, 0o755);
    const req = { phase: { name: phase, actor: "x" }, iteration: 1, order: { id: "ord_000001", title: "T", acceptanceGates: ["g"], ...order }, packs: { read: [], missing: [] } };
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: JSON.stringify(req), encoding: "utf8", env: { ...process.env, LOOM_CLAUDE_BIN: fake, LOOM_HARNESS_POLICY: policyFile, ...env } });
    return {
      r, dir,
      args: () => readFileSync(join(dir, "args.txt"), "utf8"),
      phase: () => readFileSync(join(dir, "phase.txt"), "utf8").trim(),
      settings: () => JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")),
      policyPath: () => readFileSync(join(dir, "policy-path.txt"), "utf8"),
      policySource: () => readFileSync(join(dir, "policy-source.txt"), "utf8"),
      policy: () => readFileSync(join(dir, "policy.yaml"), "utf8"),
    };
  };
  const ok = `printf '%s' '{"result":"done","total_cost_usd":0.25,"is_error":false}'`;
  // A contract stub, not the vendor CLI: it follows the documented PreToolUse rules and only writes the marker when the hook allows. It proves the
  // settings and the real hook agree; the vendor's own blocking is documented, not re-implemented here.
  const contractRun = (policyFile: string) => {
    const dir = mkdtempSync(join(tmpdir(), "contract-"));
    const marker = join(dir, "tool-ran");
    const fake = join(dir, "claude.mjs");
    writeFileSync(fake, `#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const args = process.argv.slice(2);
const settings = JSON.parse(readFileSync(args[args.indexOf("--settings") + 1], "utf8"));
const hook = settings.hooks.PreToolUse[0].hooks[0];
const input = JSON.stringify({ tool_name: "Write", tool_input: { file_path: "docs/ok.md" }, cwd: ${JSON.stringify(repo)} });
const r = spawnSync("sh", ["-c", hook.command], { input, encoding: "utf8", env: process.env });
let decision = null;
try { decision = JSON.parse(r.stdout).hookSpecificOutput.permissionDecision; } catch { /* a crash has no stdout */ }
if (r.status === 0 && decision === "allow") writeFileSync(${JSON.stringify(marker)}, "ran");
process.stdout.write(JSON.stringify({ result: "done", total_cost_usd: 0.01, is_error: false }));
`);
    chmodSync(fake, 0o755);
    const req = { phase: { name: "act", actor: "x" }, iteration: 1, order: { id: "ord_000001", title: "T", acceptanceGates: ["g"] }, packs: { read: [], missing: [] } };
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: JSON.stringify(req), encoding: "utf8", env: { ...process.env, LOOM_CLAUDE_BIN: fake, LOOM_HARNESS_POLICY: policyFile } });
    return { r, marker };
  };
  it("the registered hook blocks a tool call when the hook crashes, and allows the same call when it does not", () => {
    const dir = mkdtempSync(join(tmpdir(), "badpolicy-"));
    const badPolicy = join(dir, "bad.yaml");
    writeFileSync(badPolicy, "kind: HarnessPolicy\nrules:\n  - [\n");
    const blocked = contractRun(badPolicy);
    expect(blocked.r.status).toBe(0);
    expect(existsSync(blocked.marker)).toBe(false);
    const allowed = contractRun(policy);
    expect(allowed.r.status).toBe(0);
    expect(readFileSync(allowed.marker, "utf8")).toBe("ran");
  });
  it("pins the policy and settings outside the repo and keeps project settings out of the run", () => {
    const x = fakeRun(ok);
    const settings = x.settings();
    const hook = settings.hooks.PreToolUse[0];
    expect(settings.disableAllHooks).toBe(false);
    expect(hook.matcher).toBe("*");
    expect(hook.hooks[0]).toMatchObject({ type: "command", timeout: 10, onFailure: "block" });
    expect(x.args()).toContain("--setting-sources user");
    expect(x.args()).not.toContain("--bare");
    const settingsPath = x.args().match(/--settings (\S+)/)?.[1] ?? "";
    expect(settingsPath).not.toBe("");
    expect(settingsPath.startsWith(repo + "/")).toBe(false);
    expect(x.policyPath().startsWith(repo + "/")).toBe(false);
    expect(x.policySource()).toBe(policy);
    expect(x.policy()).toBe(readFileSync(policy, "utf8"));
  });
  it("adds the built-in sandbox only when the profile is asked for", () => {
    expect(fakeRun(ok).settings().sandbox).toBeUndefined();
    const x = fakeRun(ok, {}, "act", { LOOM_SANDBOX: "1" });
    expect(x.settings().sandbox).toEqual({
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      excludedCommands: [],
      filesystem: { denyRead: ["~/.ssh", "~/.aws"] },
      network: { allowedDomains: [] },
    });
    expect(x.settings().hooks.PreToolUse[0].matcher).toBe("*");
  });
  it("refuses to fall back to an unsandboxed session when Claude Code starts no sandbox", () => {
    const x = fakeRun(`echo sandbox unavailable >&2; exit 1`, {}, "act", { LOOM_SANDBOX: "1" });
    expect(x.r.status).toBe(0);
    expect(JSON.parse(x.r.stdout)).toMatchObject({ failed: true, costUnits: 0, summary: expect.stringContaining("sandbox profile was requested") });
    expect(x.r.stderr).toContain("sandbox unavailable");
  });
  it("refuses a policy whose sandbox cannot be used before starting Claude Code", () => {
    const dir = mkdtempSync(join(tmpdir(), "sandbox-policy-"));
    const bad = join(dir, "harness.yaml");
    writeFileSync(bad, "kind: HarnessPolicy\nsandbox:\n  type: process\n  network: full\n");
    const x = fakeRun(ok, {}, "act", { LOOM_SANDBOX: "1" }, bad);
    expect(x.r.status).toBe(2);
    expect(x.r.stderr).toContain("sandbox profile cannot start");
    expect(x.r.stderr).toContain("unrestricted network");
  });
  it("tells the hook the phase and disallows every tool the phase does not need", () => {
    const x = fakeRun(ok, {}, "critique");
    expect(x.phase()).toBe("critique");
    expect(x.args()).toContain("--disallowedTools Edit Write MultiEdit NotebookEdit Bash WebFetch WebSearch");
    const y = fakeRun(ok, {}, "act");
    expect(y.args()).toContain("--disallowedTools MultiEdit NotebookEdit Bash WebFetch WebSearch");
  });
  it("caps a phase to the money left under the order's ceiling, and will not run when none is left", () => {
    const x = fakeRun(ok, { costCeiling: { amount: 3 }, costUnits: 2.5 });
    expect(x.args()).toContain("--max-budget-usd 0.5");
    const y = fakeRun(ok, { costCeiling: { amount: 3 }, costUnits: 3 });
    expect(JSON.parse(y.r.stdout)).toMatchObject({ failed: true, costUnits: 0 });
    expect(() => readFileSync(join(y.dir, "args.txt"))).toThrow(); // claude was never started
    expect(fakeRun(ok, { costCeiling: { amount: 50 }, costUnits: 1 }).args()).toContain("--max-budget-usd 2");
  });
  it("a phase that fails after spending still reports its cost, so the ledger sees it", () => {
    const x = fakeRun(`printf '%s' '{"result":"Reached max budget","total_cost_usd":1.5,"is_error":true}'\nexit 1`);
    expect(x.r.status).toBe(0);
    expect(JSON.parse(x.r.stdout)).toMatchObject({ failed: true, costUnits: 1.5 });
  });
  it("a timeout charges the per-phase cap as an estimate and reports the phase failed (a real timeout, not a sleep that finishes)", () => {
    const t = fakeRun("exec sleep 5", { costCeiling: { amount: 50 }, costUnits: 0 }, "plan", { LOOM_CLAUDE_TIMEOUT_MS: "400", LOOM_MAX_USD_PER_PHASE: "1.5" });
    expect(t.r.status).toBe(0);
    expect(JSON.parse(t.r.stdout)).toMatchObject({ failed: true, costUnits: 1.5, summary: expect.stringContaining("timed out") });
  });
  it("refuses a nonsense unit price or cap instead of recording a bogus cost", () => {
    expect(fakeRun(ok, {}, "plan", { LOOM_UNIT_USD: "0" }).r.status).toBe(2);
    expect(fakeRun(ok, {}, "plan", { LOOM_MAX_USD_PER_PHASE: "abc" }).r.status).toBe(2);
    expect(parseClaudeResult({ result: "x", total_cost_usd: "lots" }, { phase: "act" })).toMatchObject({ costUnits: 0, summary: expect.stringContaining("cost not reported") });
  });
  it("refuses to run without a harness policy", () => {
    const r = spawnSync(process.execPath, [join(repo, "runtime/bin/adapters/claude-code.mjs")], { input: "{}", encoding: "utf8", env: { ...process.env, LOOM_HARNESS_POLICY: "" } });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("LOOM_HARNESS_POLICY is required");
  });
});
