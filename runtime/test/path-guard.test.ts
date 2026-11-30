import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cleanTarget, protectedPaths, realResolve } from "../bin/lib/path-guard.mjs";

const repo = () => mkdtempSync(join(tmpdir(), "pathguard-"));

describe("path guard", () => {
  it("normalises the target it will judge, including backslashes and ..", () => {
    const r = repo();
    expect(cleanTarget("fs.read", "docs/../.env", r)).toBe(".env");
    expect(cleanTarget("fs.read", "docs\\..\\spec\\x.json", r)).toBe("spec/x.json");
    expect(cleanTarget("fs.read", join(r, "docs", "a.md"), r)).toBe("docs/a.md");
    expect(cleanTarget("fs.read", "../outside", r)).toBe(null);
    expect(cleanTarget("fs.read", "docs/\0x", r)).toBe(null);
  });
  it("follows a link to its real path, inside or outside the repository", () => {
    const r = repo();
    mkdirSync(join(r, "docs"));
    writeFileSync(join(r, ".env"), "SECRET=1");
    symlinkSync("../.env", join(r, "docs", "leak"));
    expect(cleanTarget("fs.read", "docs/leak", r)).toBe(".env");
    expect(cleanTarget("fs.write", "docs/leak", r)).toBe(".env");
    symlinkSync("../../outside", join(r, "docs", "out"));
    expect(cleanTarget("fs.read", "docs/out", r)).toBe(null);
    // `..` after a link follows the link first, as the kernel does; it must not be collapsed back into the repo.
    expect(cleanTarget("fs.read", "docs/out/secret", r)).toBe(null);
    expect(cleanTarget("fs.read", "docs/out/../secret", r)).toBe(null);
  });
  it("follows a dangling link and refuses a link loop", () => {
    const r = repo();
    mkdirSync(join(r, "docs"));
    symlinkSync("../docs/real", join(r, "docs", "new")); // target does not exist yet
    expect(cleanTarget("fs.write", "docs/new", r)).toBe("docs/real");
    symlinkSync("b", join(r, "docs", "a"));
    symlinkSync("a", join(r, "docs", "b"));
    expect(cleanTarget("fs.read", "docs/a", r)).toBe(null);
  });
  it("derives protected paths from the real policy", () => {
    const r = repo();
    const policy = join(r, "factories/f/policy/harness.yaml");
    expect(protectedPaths(policy, r)).toEqual(["factories/f/policy", "factories/f/orders", "factories/f/audit", "factories/f/loops", "factories/f/trust", "factories/f/operations.yaml", "factories/f/factory.yaml"]);
  });
  it("resolves a repository reached through a link to the same real paths", () => {
    const r = repo();
    mkdirSync(join(r, "docs"));
    const alias = join(repo(), "alias");
    symlinkSync(r, alias);
    expect(cleanTarget("fs.read", "docs/a.md", alias)).toBe("docs/a.md");
    expect(realResolve(alias)).toBe(realResolve(r));
  });
});
