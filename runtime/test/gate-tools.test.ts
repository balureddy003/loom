import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { afterEach, describe, expect, it } from "vitest";
import { commandGateRunner } from "../bin/lib/engine/index.mjs";
import { loadGateDefinitions } from "../bin/lib/gate-hardening.mjs";
import { argvOf, checkTool, runGateCommand, toolProblems } from "../bin/lib/gate-tools.mjs";
import { sbomProblems } from "../bin/sbom-gate.mjs";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const sbomGate = join(runtimeDir, "bin", "sbom-gate.mjs");
const temporary: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "loom-gate-tools-"));
  temporary.push(dir);
  return dir;
}

/** A stand-in scanner: prints `text` and exits `code`. The test never needs the real binary. */
function fakeTool(dir: string, name: string, text: string, code = 0): string {
  const file = join(dir, name);
  writeFileSync(file, `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(text)});\nprocess.exit(${code});\n`);
  chmodSync(file, 0o755);
  return file;
}

function policy(root: string, gates: unknown[]): void {
  const dir = join(root, "factories", "tf", "policy");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "gates.yaml"), JSON.stringify({ kind: "x-VerificationGates", gates }));
}

afterEach(() => {
  for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe("gate commands and pinned tools", () => {
  it("accepts argv arrays and space-separated strings and nothing else", () => {
    expect(argvOf(["a", "b"])).toEqual(["a", "b"]);
    expect(argvOf("a  b")).toEqual(["a", "b"]);
    expect(argvOf([])).toEqual([]);
    expect(argvOf(["a", 1])).toBeNull();
    expect(argvOf({})).toBeNull();
  });

  it("requires name, version, licence and a version command on a tool block", () => {
    expect(toolProblems({ id: "g" })).toEqual([]);
    expect(toolProblems({ id: "g", tool: { name: "x", version: "1.2.3", licence: "MIT", versionCommand: ["x", "--version"] } })).toEqual([]);
    expect(toolProblems({ id: "g", tool: { name: "x", version: "latest", licence: "MIT", versionCommand: ["x"] } }).join()).toContain("tool.version");
    expect(toolProblems({ id: "g", tool: { name: "x", version: "1.2.3", licence: "MIT" } }).join()).toContain("versionCommand");
  });

  it("FAILS when the pinned scanner is not installed", async () => {
    const gate = { id: "secrets", command: ["no-such-scanner-xyz", "scan"], tool: { name: "no-such-scanner-xyz", version: "1.0.0", licence: "MIT", versionCommand: ["no-such-scanner-xyz", "--version"] } };
    const result = await runGateCommand(gate);
    expect(result.ok).toBe(false);
    expect(result.evidence).toContain("scanner not installed");
    expect(result.tool).toEqual({ name: "no-such-scanner-xyz", pinned: "1.0.0", actual: null });
  });

  it("FAILS at the wrong version and passes at the pinned one, recording both", async () => {
    const dir = temp();
    const bin = fakeTool(dir, "scanner", "scanner version 1.4.2\n");
    const tool = (version: string) => ({ name: "scanner", version, licence: "MIT", versionCommand: [bin, "version"] });
    const wrong = await runGateCommand({ id: "g", command: [bin, "run"], tool: tool("2.0.0") });
    expect(wrong.ok).toBe(false);
    expect(wrong.evidence).toContain("1.4.2 but 2.0.0 is pinned");
    expect(wrong.tool).toEqual({ name: "scanner", pinned: "2.0.0", actual: "1.4.2" });
    const right = await runGateCommand({ id: "g", command: [bin, "run"], tool: tool("v1.4.2") });
    expect(right.ok).toBe(true);
    expect(right.tool).toEqual({ name: "scanner", pinned: "1.4.2", actual: "1.4.2" });
    const check = await checkTool({ id: "g", tool: tool("1.4.2") });
    expect(check.ok).toBe(true);
  });

  it("fails when the command itself exits non-zero", async () => {
    const dir = temp();
    const bin = fakeTool(dir, "scanner", "finding: leaked key\n", 1);
    const result = await runGateCommand({ id: "g", command: [bin] });
    expect(result.ok).toBe(false);
    expect(result.evidence).toContain("exit 1");
  });

  it("the engine runner reports manual with no command, never pass", async () => {
    const root = temp();
    policy(root, [{ id: "acceptance-test", check: "by hand" }, { id: "has-command", command: [process.execPath, "-e", "process.exit(0)"] }]);
    const run = commandGateRunner({ root, factoryId: "tf", cwd: root });
    expect(await run({ gate: "acceptance-test", order: null })).toMatchObject({ status: "manual" });
    expect(await run({ gate: "not-in-policy", order: null })).toMatchObject({ status: "manual" });
    expect(await run({ gate: "has-command", order: null })).toMatchObject({ status: "pass" });
    expect((run as unknown as { defaultGates: string[] }).defaultGates).toEqual(["has-command"]);
  });

  it("the engine runner records the tool in the gate result and fails a missing one", async () => {
    const root = temp();
    const dir = temp();
    const bin = fakeTool(dir, "scanner", "scanner 3.1.0\n");
    policy(root, [
      { id: "ok", command: [bin], tool: { name: "scanner", version: "3.1.0", licence: "MIT", versionCommand: [bin] } },
      { id: "gone", command: ["no-such-scanner-xyz"], tool: { name: "gone", version: "1.0.0", licence: "MIT", versionCommand: ["no-such-scanner-xyz"] } },
    ]);
    const run = commandGateRunner({ root, factoryId: "tf", cwd: root });
    expect(await run({ gate: "ok", order: null })).toMatchObject({ status: "pass", tool: { name: "scanner", pinned: "3.1.0", actual: "3.1.0" } });
    const gone = await run({ gate: "gone", order: null });
    expect(gone.status).toBe("fail");
    expect(gone.evidence).toContain("not installed");
  });

  it("loadGateDefinitions rejects a non-argv command and a bad tool block", () => {
    const bad = temp();
    policy(bad, [{ id: "g", command: "just a string" }]);
    expect(() => loadGateDefinitions({ root: bad, factoryId: "tf" })).toThrow(/argv array/);
    const badTool = temp();
    policy(badTool, [{ id: "g", command: ["x"], tool: { name: "x" } }]);
    expect(() => loadGateDefinitions({ root: badTool, factoryId: "tf" })).toThrow(/tool\./);
  });
});

describe("sbom gate wrapper", () => {
  const good = JSON.stringify({ bomFormat: "CycloneDX", specVersion: "1.6", components: [{ name: "yaml", version: "2.5.0" }] });

  it("accepts a CycloneDX document with components and rejects the rest", () => {
    expect(sbomProblems(good)).toEqual([]);
    expect(sbomProblems(JSON.stringify({ bomFormat: "CycloneDX", specVersion: "1.6", components: [] }))).toContain("SBOM lists no components");
    expect(sbomProblems(JSON.stringify({ bomFormat: "SPDX", components: [{}] })).join()).toContain("bomFormat");
    expect(sbomProblems("not json")[0]).toContain("not JSON");
  });

  it("exits 0 for a good SBOM, writes it on request, and exits 1 for empty, failing or missing syft", async () => {
    const dir = temp();
    const out = join(dir, "out", "sbom.json");
    const okBin = fakeTool(dir, "syft-ok", good);
    const ok = await execa("node", [sbomGate, "--syft", okBin, "--out", out], { reject: false });
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout).toContain("1 component");
    const empty = await execa("node", [sbomGate, "--syft", fakeTool(dir, "syft-empty", JSON.stringify({ bomFormat: "CycloneDX", specVersion: "1.6", components: [] }))], { reject: false });
    expect(empty.exitCode).toBe(1);
    expect(empty.stderr).toContain("no components");
    const broken = await execa("node", [sbomGate, "--syft", fakeTool(dir, "syft-broken", "", 3)], { reject: false });
    expect(broken.exitCode).toBe(1);
    const missing = await execa("node", [sbomGate, "--syft", join(dir, "no-such-syft")], { reject: false });
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain("not installed");
  });
});
