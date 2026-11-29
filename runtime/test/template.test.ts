import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { instantiate, validateTemplate } from "../bin/lib/template.mjs";
import { readSnapshot } from "../src/reader/index.js";
import { hashTree } from "./helpers.js";

const runtimeDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(runtimeDir, "..");
const bin = join(runtimeDir, "bin", "loom.mjs");
const manualLite = join(repoRoot, "factories", "templates", "manual-lite");
const loom = (...args: string[]) => spawnSync(process.execPath, [bin, ...args], { encoding: "utf8" });

const scratch = mkdtempSync(join(tmpdir(), "loom-template-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const fresh = (label: string) => join(scratch, `${label}-${n++}`);

type Manifest = Record<string, unknown>;
/** Build a throwaway template folder: a manifest plus body files. */
function makeTemplate(manifest: Manifest, files: Record<string, string>): string {
  const dir = fresh("tpl");
  mkdirSync(join(dir, "files"), { recursive: true });
  const full = { kind: "factory", specVersion: "0.1.0", name: "demo", version: "0.1.0", files: Object.keys(files), ...manifest };
  writeFileSync(join(dir, "template.yaml"), JSON.stringify(full));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, "files", rel)), { recursive: true });
    writeFileSync(join(dir, "files", rel), text);
  }
  return dir;
}
const param = (name: string, type = "string", def: string | number | boolean = "x") => ({ name, type, default: def });

describe("manifest schema examples (gate 1)", () => {
  it("has 2+ valid and 2+ invalid example files and validate.mjs --examples passes", () => {
    const base = join(repoRoot, "spec", "examples", "template-manifest");
    expect(readdirSync(join(base, "valid")).length).toBeGreaterThanOrEqual(2);
    expect(readdirSync(join(base, "invalid")).length).toBeGreaterThanOrEqual(2);
    const run = spawnSync(process.execPath, [join(repoRoot, "spec", "validate.mjs"), "--examples"], { encoding: "utf8" });
    expect(run.status, run.stdout).toBe(0);
    expect(run.stdout).toContain("template-manifest: valid");
  });

  it("rejects more than 12 parameters and an enum without values", () => {
    const many = Array.from({ length: 13 }, (_, i) => param(`p${i}`));
    const dir = makeTemplate({ parameters: many }, { "a.txt": "x" });
    expect(validateTemplate(dir).problems.join("\n")).toContain("parameters");
    const noValues = makeTemplate({ parameters: [param("m", "enum", "a")] }, { "a.txt": "{{ m }}" });
    expect(validateTemplate(noValues).problems.join("\n")).toContain("values");
  });
});

describe("template validation (gate 2)", () => {
  it("accepts a clean template", () => {
    const dir = makeTemplate({ parameters: [param("id")] }, { "a.txt": "id={{ id }}" });
    expect(validateTemplate(dir).problems).toEqual([]);
  });
  it("names a parameter that is declared but never used", () => {
    const dir = makeTemplate({ parameters: [param("id"), param("x")] }, { "a.txt": "{{ id }}" });
    expect(validateTemplate(dir).problems).toContain('parameter "x" is declared but never used');
  });
  it("names a parameter that is used but not declared", () => {
    const dir = makeTemplate({ parameters: [param("id")] }, { "a.txt": "{{ id }} {{ x }}" });
    expect(validateTemplate(dir).problems).toContain('parameter "x" is used but not declared');
  });
  it("names a referenced file that is missing", () => {
    const dir = makeTemplate({ files: ["a.txt", "f"] }, { "a.txt": "hi" });
    expect(validateTemplate(dir).problems).toContain('referenced file "f" is missing');
  });
  it("rejects listed paths that escape the files folder", () => {
    for (const bad of ["../template.yaml", "/etc/hosts", "a/../../b", "a\\b"]) {
      const dir = makeTemplate({ files: [bad] }, {});
      expect(validateTemplate(dir).problems.join("\n"), bad).toContain("not a safe relative path");
    }
  });
  it("loom template validate exits 1 with the message, 0 when clean", () => {
    const bad = makeTemplate({ parameters: [param("x")] }, { "a.txt": "hi" });
    const run = loom("template", "validate", bad);
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('parameter "x" is declared but never used');
    const good = makeTemplate({}, { "a.txt": "hi" });
    expect(loom("template", "validate", good).status).toBe(0);
  });
});

describe("typed placeholders (review decision, 2026-11-28)", () => {
  it("drops the quotes on an integer or boolean placeholder and keeps them on a string", () => {
    const dir = makeTemplate(
      { parameters: [param("a", "string", "one"), param("n", "integer", 3), param("b", "boolean", true)] },
      { "x.yaml": 's: "{{ a }}"\ni: "{{ n }}"\nb: "{{ b }}"\nmixed: "limit {{ n }}"\n' },
    );
    const target = fresh("typed");
    instantiate({ templateDir: dir, target });
    const parsed = parseYaml(readFileSync(join(target, "x.yaml"), "utf8")) as Record<string, unknown>;
    expect(parsed).toEqual({ s: "one", i: 3, b: true, mixed: "limit 3" });
  });
  it("a quoted placeholder that is not the whole scalar stays a string", () => {
    const dir = makeTemplate({ parameters: [param("n", "integer", 3)] }, { "y.yaml": 'v: "{{ n }}x"\n' });
    const target = fresh("mixed");
    instantiate({ templateDir: dir, target });
    expect(parseYaml(readFileSync(join(target, "y.yaml"), "utf8"))).toEqual({ v: "3x" });
  });
});
describe("instantiate (gate 3)", () => {
  it("returns the written files, substitutes declared parameters and never rescans values", () => {
    const dir = makeTemplate({ parameters: [param("a", "string", "one"), param("n", "integer", 3), param("b", "boolean", true)] }, { "d/x.txt": "{{a}}|{{ n }}|{{  b }}|$&" });
    const target = fresh("out");
    const written = instantiate({ templateDir: dir, target, params: { a: "$&" } });
    expect(written).toEqual(["d/x.txt"]);
    expect(readFileSync(join(target, "d", "x.txt"), "utf8")).toBe("$&|3|true|$&");
  });

  it("refuses to overwrite: a second run fails and changes nothing", () => {
    const dir = makeTemplate({ parameters: [param("a")] }, { "x.txt": "{{ a }}", "y.txt": "y" });
    const target = fresh("out");
    instantiate({ templateDir: dir, target, params: {} });
    const before = hashTree(target);
    expect(() => instantiate({ templateDir: dir, target, params: { a: "other" }, allowNonEmpty: true })).toThrow(/already exists/);
    expect(() => instantiate({ templateDir: dir, target, params: {} })).toThrow(/not empty|already exists/);
    expect(hashTree(target)).toBe(before);
  });

  it("writes nothing when one of several target files already exists", () => {
    const dir = makeTemplate({}, { "a.txt": "a", "b.txt": "b" });
    const target = fresh("out");
    mkdirSync(target);
    writeFileSync(join(target, "b.txt"), "mine");
    expect(() => instantiate({ templateDir: dir, target, params: {}, allowNonEmpty: true })).toThrow(/b\.txt/);
    expect(existsSync(join(target, "a.txt"))).toBe(false);
    expect(readFileSync(join(target, "b.txt"), "utf8")).toBe("mine");
  });

  it("refuses a non-empty target unless allowed, and allows it when no file collides", () => {
    const dir = makeTemplate({}, { "a.txt": "a" });
    const target = fresh("out");
    mkdirSync(target);
    writeFileSync(join(target, "other.txt"), "o");
    expect(() => instantiate({ templateDir: dir, target, params: {} })).toThrow(/not empty/);
    expect(instantiate({ templateDir: dir, target, params: {}, allowNonEmpty: true })).toEqual(["a.txt"]);
  });

  it("refuses undeclared, mistyped and missing parameters and writes nothing", () => {
    const dir = makeTemplate({ parameters: [param("n", "integer", 1), param("m", "enum", "a")].map((p) => (p.name === "m" ? { ...p, values: ["a", "b"] } : p)) }, { "a.txt": "{{ n }}{{ m }}" });
    for (const params of [{ zzz: "1" }, { n: "abc" }, { n: "1.5" }, { m: "c" }] as Record<string, string>[]) {
      const target = fresh("out");
      expect(() => instantiate({ templateDir: dir, target, params }), JSON.stringify(params)).toThrow();
      expect(existsSync(target)).toBe(false);
    }
  });

  it("refuses an undeclared placeholder in a body file", () => {
    const dir = makeTemplate({}, { "a.txt": "{{ ghost }}" });
    expect(() => instantiate({ templateDir: dir, target: fresh("out"), params: {} })).toThrow(/used but not declared/);
  });

  it("refuses a template that sets extends (reserved until ord_000013)", () => {
    const dir = makeTemplate({ extends: "manual-lite" }, { "a.txt": "a" });
    const target = fresh("out");
    expect(() => instantiate({ templateDir: dir, target, params: {} })).toThrow(/extends is reserved/);
    expect(existsSync(target)).toBe(false);
  });

  it("refuses hostile parameter values (quotes, newlines, braces, backslashes, control characters)", () => {
    const dir = makeTemplate({ parameters: [param("a")] }, { "a.yaml": 'id: "{{ a }}"\n' });
    for (const value of ['x"\nkind: evil', "x\ny", "a\\b", "{{ a }}", "x}}", "\u0000", "x".repeat(300)]) {
      const target = fresh("out");
      expect(() => instantiate({ templateDir: dir, target, params: { a: value } }), JSON.stringify(value)).toThrow(/parameter "a"/);
      expect(existsSync(target)).toBe(false);
    }
  });

  it("cannot write outside the target: traversal, absolute paths and backslashes in files are refused", () => {
    const outside = fresh("outside");
    mkdirSync(outside);
    for (const bad of ["../escape.txt", `${outside}/abs.txt`, "a/../../escape.txt", "a\\..\\b.txt"]) {
      const dir = makeTemplate({ files: [bad] }, {});
      const target = fresh("out");
      expect(() => instantiate({ templateDir: dir, target, params: {} }), bad).toThrow(/not a safe relative path/);
      expect(existsSync(target)).toBe(false);
    }
    expect(readdirSync(outside)).toEqual([]);
  });

  it("refuses a body file that is a symlink, and a symlinked target", () => {
    const secret = join(fresh("secret"));
    writeFileSync(secret, "TOPSECRET");
    const dir = makeTemplate({}, { "ok.txt": "ok" });
    symlinkSync(secret, join(dir, "files", "link.txt"));
    writeFileSync(join(dir, "template.yaml"), JSON.stringify({ kind: "factory", specVersion: "0.1.0", name: "demo", version: "0.1.0", files: ["ok.txt", "link.txt"] }));
    const target = fresh("out");
    expect(() => instantiate({ templateDir: dir, target, params: {} })).toThrow(/symbolic link/);
    expect(existsSync(target)).toBe(false);

    const clean = makeTemplate({}, { "ok.txt": "ok" });
    const real = fresh("real");
    mkdirSync(real);
    const link = fresh("linked");
    symlinkSync(real, link);
    expect(() => instantiate({ templateDir: clean, target: link, params: {}, allowNonEmpty: true })).toThrow(/symbolic link/);
    expect(readdirSync(real)).toEqual([]);
  });

  it("refuses to write through a symlinked directory inside the target", () => {
    const clean = makeTemplate({}, { "d/ok.txt": "ok" });
    const target = fresh("out");
    const elsewhere = fresh("elsewhere");
    mkdirSync(target);
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, join(target, "d"));
    expect(() => instantiate({ templateDir: clean, target, params: {}, allowNonEmpty: true })).toThrow(/symbolic link/);
    expect(readdirSync(elsewhere)).toEqual([]);
  });

  it("loom template instantiate manual-lite makes a factory that loom validate accepts; a second run exits 1 and leaves files unchanged", () => {
    const target = fresh("cli");
    const run = loom("template", "instantiate", "manual-lite", target, "--param", "id=demo", "--param", "name=Demo Factory");
    expect(run.status, run.stderr + run.stdout).toBe(0);
    expect(readFileSync(join(target, "factory.yaml"), "utf8")).toContain('id: "demo"');
    const check = loom("validate", target);
    expect(check.status, check.stdout).toBe(0);
    const before = hashTree(target);
    const again = loom("template", "instantiate", "manual-lite", target, "--param", "id=demo");
    expect(again.status).toBe(1);
    expect(hashTree(target)).toBe(before);
    const again2 = loom("template", "instantiate", "manual-lite", target, "--allow-non-empty");
    expect(again2.status).toBe(1);
    expect(hashTree(target)).toBe(before);
  });

  it("CLI usage errors exit 2", () => {
    expect(loom("template").status).toBe(2);
    expect(loom("template", "frobnicate").status).toBe(2);
    expect(loom("template", "instantiate", "manual-lite").status).toBe(2);
    expect(loom("template", "instantiate", "manual-lite", fresh("o"), "--param", "novalue").status).toBe(2);
    expect(loom("template", "instantiate", "no-such-template", fresh("o")).status).toBe(2);
  });
});

describe("manual-lite conformance (gate 5)", () => {
  it("is a valid template", () => {
    expect(validateTemplate(manualLite).problems).toEqual([]);
  });
  it("instantiates with its defaults into a factory that loom validate accepts", () => {
    const target = fresh("conf");
    const written = instantiate({ templateDir: manualLite, target, params: {} });
    expect(written).toContain("factory.yaml");
    const check = loom("validate", target);
    expect(check.status, check.stdout).toBe(0);
    expect(check.stdout).toMatch(/instances: [1-9]\d* checked/);
  });
  it("wipLimit takes effect: the runtime reader sees wipLimits.totalInProgressOrders and the lifecycle state", () => {
    const root = fresh("root");
    const target = join(root, "factories", "demo-factory");
    instantiate({ templateDir: manualLite, target, params: { id: "demo-factory", wipLimit: "7" } });
    const snap = readSnapshot(root, "demo-factory");
    expect(snap.operations?.totalInProgressOrders).toBe(7);
    expect(snap.operations?.lifecycleState).toBe("Commissioning");
    expect(snap.operations?.unit).toBe("budget-unit");
    expect(snap.factory?.id).toBe("demo-factory");
    expect(snap.warnings.filter((w) => w.file === "operations.yaml")).toEqual([]);
  });
  it("leaves the template folder unchanged", () => {
    const before = hashTree(manualLite);
    instantiate({ templateDir: manualLite, target: fresh("conf"), params: { id: "other-factory" } });
    expect(hashTree(manualLite)).toBe(before);
  });
});

describe("the template code stays local (gate 6)", () => {
  it("imports no network or process module and uses no fetch", () => {
    const src = readFileSync(join(runtimeDir, "bin", "lib", "template.mjs"), "utf8");
    for (const m of ["http", "https", "http2", "net", "tls", "dgram", "dns", "child_process", "worker_threads", "cluster", "undici"]) {
      expect(src, m).not.toMatch(new RegExp(`from\\s+["'](node:)?${m}["']`));
      expect(src, m).not.toMatch(new RegExp(`require\\(["'](node:)?${m}["']\\)`));
    }
    expect(src).not.toMatch(/\bfetch\s*\(|WebSocket|import\s*\(/);
  });
  it("pins the approved dependency list (every addition is a deliberate, founder-approved change)", () => {
    const pkg = JSON.parse(readFileSync(join(runtimeDir, "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(["@cedar-policy/cedar-wasm", "@modelcontextprotocol/sdk", "ajv", "ajv-formats", "commander", "execa", "fastify", "hookable", "write-file-atomic", "xstate", "yaml"]);
  });
});
describe("template YAML parses before substitution (the factories-yaml CI gate, run locally)", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return walk(p);
      return /\.ya?ml$/.test(e.name) ? [p] : [];
    });

  it("every YAML file under factories/templates parses, as the factories-yaml CI gate requires", () => {
    const root = join(repoRoot, "factories", "templates");
    const files = walk(root);
    expect(files.length).toBeGreaterThan(0);
    const failures: string[] = [];
    for (const f of files) {
      try {
        parseYaml(readFileSync(f, "utf8"));
      } catch (e) {
        failures.push(`${f}: ${(e as Error).message.split("\n")[0]}`);
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("every instantiated YAML file parses too", () => {
    const target = fresh("parse");
    instantiate({ templateDir: manualLite, target });
    for (const f of walk(target)) expect(() => parseYaml(readFileSync(f, "utf8")), f).not.toThrow();
  });
});