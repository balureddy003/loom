import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repoRoot = resolve(runtimeDir, "..");
const bin = join(runtimeDir, "bin", "loom.mjs");
const loom = (...args: string[]) => spawnSync(process.execPath, [bin, ...args], { encoding: "utf8" });

const scratch = mkdtempSync(join(tmpdir(), "loom-cli-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("loom validate (acceptance gates 2 and 3)", () => {
  it("exits 0 on factories/loom-core and says how many files it checked", () => {
    const run = loom("validate", join(repoRoot, "factories", "loom-core"));
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/instances: \d+ checked, \d+ skipped, 0 failure/);
  });

  it("exits 1 on a file with a missing required field and names the field", () => {
    const dir = mkdtempSync(join(scratch, "broken-"));
    writeFileSync(join(dir, "bad.yaml"), "kind: OutcomeOrder\nspecVersion: 0.1.0\nid: ord_999999\n");
    const run = loom("validate", dir);
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("must have required property 'outcome'");
  });
});

describe("the command line itself", () => {
  it("lists init with --id, --name and --template, and the order commands, in the help text", () => {
    const out = loom("help").stdout;
    expect(out).toContain("loom init [dir] [--id <factory-id>] [--name <text>] [--owner <handle>] [--test-command <cmd>] [--template <name>]");
    for (const c of ["loom order new", "loom order list", "loom order show"]) expect(out).toContain(c);
  });

  it("prints usage on help and exits 0, with nothing on stderr", () => {
    const run = loom("help");
    expect(run.status).toBe(0);
    expect(run.stdout.startsWith("Usage: loom validate <path>")).toBe(true);
    expect(run.stderr).toBe("");
  });

  it("rejects an unknown command with exit 2 and a message", () => {
    const run = loom("deploy");
    expect(run.status).toBe(2);
    expect(run.stderr).toContain('unknown command "deploy"');
  });

  it("rejects a missing path with exit 2 and names it", () => {
    const run = loom("validate", join(scratch, "nope"));
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("no such path");
  });

  it("rejects a second path with exit 2", () => {
    const run = loom("validate", "a", "b");
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("takes one path");
  });
});