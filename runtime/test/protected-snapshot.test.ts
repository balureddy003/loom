import { mkdirSync, mkdtempSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_PROTECTED_PATHS, diffProtected, protectedPathList, protectedRootFor, snapshotProtected } from "../bin/lib/protected-snapshot.mjs";

describe("protected snapshot", () => {
  it("records files and folders, and reports an added, edited or removed file", () => {
    const root = mkdtempSync(join(tmpdir(), "protected-"));
    mkdirSync(join(root, ".git/hooks"), { recursive: true });
    const hook = join(root, ".git/hooks/pre-commit");
    writeFileSync(hook, "#!/bin/sh\nexit 0\n");
    const before = snapshotProtected(root, [".git/hooks"]);
    expect(diffProtected(before, snapshotProtected(root, [".git/hooks"]))).toEqual([]);
    writeFileSync(hook, "#!/bin/sh\nexit 1\n");
    expect(diffProtected(before, snapshotProtected(root, [".git/hooks"]))).toEqual([".git/hooks/pre-commit"]);
    writeFileSync(join(root, ".git/hooks/post-commit"), "#!/bin/sh\n");
    expect(diffProtected(before, snapshotProtected(root, [".git/hooks"]))).toContain(".git/hooks/post-commit");
    unlinkSync(hook);
    expect(diffProtected(before, snapshotProtected(root, [".git/hooks"]))).toContain(".git/hooks/pre-commit");
  });
  it("records a symlink target instead of following it", () => {
    const root = mkdtempSync(join(tmpdir(), "protected-"));
    mkdirSync(join(root, ".claude"), { recursive: true });
    writeFileSync(join(root, ".claude/settings.json"), "{}");
    symlinkSync(".claude/settings.json", join(root, ".mcp.json"));
    const snap = snapshotProtected(root, [".mcp.json"]);
    expect(snap.get(".mcp.json")).toMatch(/^link:/);
  });
  it("normalises a configured list and finds the project folder beside .loom", () => {
    expect(protectedPathList(["docs/a", "docs/a", "/absolute", "../up", "./docs/b"])).toEqual(["docs/a", "docs/b"]);
    expect(protectedRootFor("/work/project/.loom")).toBe("/work/project");
    expect(protectedRootFor("/work/project")).toBe("/work/project");
    expect(DEFAULT_PROTECTED_PATHS).toContain(".git/hooks");
    expect(DEFAULT_PROTECTED_PATHS).toContain(".vscode/tasks.json");
  });
});
