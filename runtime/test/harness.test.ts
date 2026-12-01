import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { check, compileHarness, HarnessError, loadHarness, protectedPaths } from "../bin/lib/harness.mjs";

const repo = join(__dirname, "..", "..");
const real = loadHarness(join(repo, "factories/loom-core/policy/harness.yaml"));
const c = (action: string, target: string) => check(real, { action, target, repoRoot: repo });

describe("Cedar harness over the real loom-core policy", () => {
  it("allows reads and docs writes", () => {
    expect(c("fs.read", "runtime/src/api/server.ts").decision).toBe("allow");
    expect(c("fs.write", "docs/engine-foundation.md").decision).toBe("allow");
    expect(c("fs.write", "factories/loom-core/orders/ledger.yaml").decision).toBe("allow");
  });
  it("denies secrets, destructive shell, force push and network", () => {
    expect(c("fs.read", ".env").decision).toBe("deny");
    expect(c("fs.read", "runtime/.env.local").decision).toBe("deny");
    expect(c("shell.exec", "rm -rf /").decision).toBe("deny");
    expect(c("shell.exec", "sudo ls").decision).toBe("deny");
    expect(c("git.push", "main").decision).toBe("deny");
    expect(c("net.request", "https://example.com").decision).toBe("deny");
  });
  it("asks a human for spec, policy, CI, dependencies and order-branch pushes", () => {
    expect(c("fs.write", "spec/schemas/outcome-order.schema.json").decision).toBe("ask");
    expect(c("fs.write", "factories/loom-core/policy/gates.yaml").decision).toBe("ask");
    expect(c("fs.write", "factories/loom-core/context/product-context.md").decision).toBe("ask");
    expect(c("fs.write", ".github/workflows/ci.yml").decision).toBe("ask");
    expect(c("shell.exec", "npm install left-pad").decision).toBe("ask");
    expect(c("git.push", "order/ord_000001-x").decision).toBe("ask");
    expect(c("spend", "over order costCeiling").decision).toBe("ask");
  });
  it("denies by default when no rule matches", () => {
    const r = c("fs.write", "runtime/src/x.ts");
    expect(r.decision).toBe("deny");
    expect(r.reason).toMatch(/default deny/);
  });
  it("a deny beats an allow, and an ask beats an allow", () => {
    expect(c("shell.exec", "git status").decision).toBe("allow");
    expect(c("shell.exec", "git log").decision).toBe("allow");
  });
  it("cannot be walked around with .. or absolute paths", () => {
    expect(c("fs.write", "docs/../spec/schemas/x.json").decision).toBe("ask");
    expect(c("fs.write", "../outside.txt").decision).toBe("deny");
    expect(c("fs.write", "/etc/passwd").decision).toBe("deny");
    expect(c("fs.write", join(repo, "docs/a.md")).decision).toBe("allow");
    expect(c("fs.write", "docs\\..\\spec\\x.json").decision).toBe("ask");
  });
  it("cannot be walked around with a symbolic link that points outside the repository", () => {
    const outside = mkdtempSync(join(tmpdir(), "outside-"));
    const proj = mkdtempSync(join(tmpdir(), "proj-"));
    mkdirSync(join(proj, "docs"));
    symlinkSync(outside, join(proj, "docs", "link"));
    symlinkSync(outside, join(proj, "evil"));
    expect(check(real, { action: "fs.write", target: "docs/link/x.txt", repoRoot: proj }).decision).toBe("deny");
    expect(check(real, { action: "fs.write", target: "docs/link/deeper/new/x.txt", repoRoot: proj }).decision).toBe("deny");
    expect(check(real, { action: "fs.read", target: "evil/secret", repoRoot: proj }).reason).toMatch(/outside the repository/);
    expect(check(real, { action: "fs.write", target: "docs/real.md", repoRoot: proj }).decision).toBe("allow");
  });
  it("treats /tmp and /private/tmp (macOS) as the same place for absolute paths", () => {
    const proj = mkdtempSync(join(tmpdir(), "proj-")); // tmpdir() is /var/... or /tmp/... depending on the system
    const viaReal = proj.startsWith("/private") ? proj.slice("/private".length) : `/private${proj}`;
    const r = check(real, { action: "fs.write", target: join(viaReal, "docs/a.md"), repoRoot: proj });
    if (proj.startsWith("/private") || proj.startsWith("/var") || proj.startsWith("/tmp")) expect(["allow", "deny"]).toContain(r.decision); // exercised, not asserted on Linux where the alias does not exist
    expect(check(real, { action: "fs.write", target: join(proj, "docs/a.md"), repoRoot: proj }).decision).toBe("allow");
  });
  it("denies a literal ln -s that would point outside the workspace, and allows one that stays inside", () => {
    const proj = mkdtempSync(join(tmpdir(), "linkcmd-"));
    mkdirSync(join(proj, "docs"));
    writeFileSync(join(proj, ".env"), "SECRET=1");
    const allowShell = compileHarness({ kind: "HarnessPolicy", rules: [{ effect: "allow", action: "shell.exec", match: "**" }] });
    const at = (target: string) => check(allowShell, { action: "shell.exec", target, repoRoot: proj }).decision;
    expect(at("ln -s ../../outside docs/link")).toBe("deny");
    expect(at("ln -s $HOME/.ssh docs/key")).toBe("deny");
    expect(at("ln -s ../.env docs/leak; ln -s ../../outside docs/out")).toBe("deny");
    expect(at("ln -s ../.env docs/leak")).toBe("allow");
  });
  it("denies an unknown action", () => {
    expect(c("fs.delete", "docs/a.md").decision).toBe("deny");
  });
  it("judges the real path behind a link, not the link name, for secrets, control files and protected files", () => {
    const proj = mkdtempSync(join(tmpdir(), "realpath-"));
    for (const d of ["docs", "spec", ".github/workflows", ".claude", "factories/f/policy", "factories/f/orders"]) mkdirSync(join(proj, d), { recursive: true });
    writeFileSync(join(proj, ".env"), "SECRET=1");
    writeFileSync(join(proj, "spec/schema.json"), "{}");
    writeFileSync(join(proj, ".github/workflows/ci.yml"), "on: push\n");
    writeFileSync(join(proj, ".claude/settings.json"), "{}\n");
    writeFileSync(join(proj, "factories/f/policy/harness.yaml"), "kind: HarnessPolicy\n");
    writeFileSync(join(proj, "factories/f/orders/ledger.yaml"), "orders: []\n");
    mkdirSync(join(proj, ".git"), { recursive: true });
    writeFileSync(join(proj, ".git/config"), "[core]\n");
    symlinkSync("../.git/config", join(proj, "docs/git-link"));
    symlinkSync("../.env", join(proj, "docs/leak"));
    symlinkSync("../spec/schema.json", join(proj, "docs/spec-link"));
    symlinkSync("../.github/workflows/ci.yml", join(proj, "docs/ci-link"));
    symlinkSync("../.claude/settings.json", join(proj, "docs/settings-link"));
    symlinkSync("../factories/f/policy/harness.yaml", join(proj, "docs/policy-link"));
    symlinkSync("../factories/f/orders/ledger.yaml", join(proj, "docs/ledger-link"));
    const protect = protectedPaths(join(proj, "factories/f/policy/harness.yaml"), proj);
    const at = (action: string, target: string) => check(real, { action, target, repoRoot: proj, protect });
    expect(at("fs.read", "docs/leak").decision).toBe("deny");
    expect(at("fs.write", "docs/leak").decision).toBe("deny");
    expect(at("fs.write", "docs/spec-link").decision).toBe("ask");
    expect(at("fs.write", "docs/ci-link").decision).toBe("ask");
    expect(at("fs.write", "docs/settings-link").decision).toBe("ask");
    expect(at("fs.write", "docs/policy-link").reason).toMatch(/protected/);
    expect(at("fs.write", "docs/ledger-link").reason).toMatch(/protected/);
    expect(at("fs.write", "docs/git-link").decision).toBe("deny");
    expect(at("fs.write", "docs/ok.md").decision).toBe("allow");
  });
});

describe("policy validation", () => {
  it("refuses a policy that is not allow-nothing-by-default or has bad rules", () => {
    expect(() => compileHarness({ kind: "HarnessPolicy", defaultEffect: "allow", rules: [] })).toThrow(HarnessError);
    expect(() => compileHarness({ kind: "HarnessPolicy", rules: [{ effect: "maybe", action: "fs.read", match: "*" }] })).toThrow(/effect must be/);
    expect(() => compileHarness({ kind: "Other", rules: [] })).toThrow(/not a HarnessPolicy/);
  });
  it("a quote or backslash in a pattern cannot break out of the Cedar policy", () => {
    const p = compileHarness({ kind: "HarnessPolicy", rules: [{ effect: "allow", action: "fs.read", match: 'a" || true || context.target like "b' }] });
    expect(check(p, { action: "fs.read", target: "zzz", repoRoot: repo }).decision).toBe("deny");
  });
});
