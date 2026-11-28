import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { ROUTES } from "../src/api/routes.js";
import { isLocalHost } from "../src/api/server.js";
import { fixture, hashTree, ROUTE_URLS, runtimeDir, server } from "./helpers.js";
import { generateAll } from "../scripts/generate.mjs";

const srcDir = join(runtimeDir, "src");
const sourceFiles = (d: string): string[] =>
  readdirSync(d).flatMap((e) => (statSync(join(d, e)).isDirectory() ? sourceFiles(join(d, e)) : e.endsWith(".ts") ? [join(d, e)] : []));

describe("read-only and local-only (acceptance 7)", () => {
  it("only GET routes exist (enumerated from Fastify)", () => {
    const { routes } = server(fixture("factory-b"), "factory-b");
    expect(routes.every((r) => r.startsWith("GET "))).toBe(true);
    const api = routes.filter((r) => r.startsWith("GET /api/v1"));
    expect(api.sort()).toEqual(ROUTES.map((r) => `GET /api/v1${r.path}`).sort());
    // The interface (order ord_000011) is served by the same process: GET only, an allowlist of paths.
    const ui = routes.filter((r) => !r.startsWith("GET /api/v1"));
    expect(ui.sort()).toEqual(["GET /", "GET /ui", "GET /ui/", "GET /ui/app.css", "GET /ui/js/:file"]);
  });

  it("POST, PUT, PATCH, DELETE and HEAD are refused and OPTIONS sends no CORS headers", async () => {
    const { app } = server(fixture("factory-b"), "factory-b");
    for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
      const res = await app.inject({ method, url: "/api/v1/orders", payload: {} });
      expect(res.statusCode, method).toBe(405);
      expect(res.headers.allow).toBe("GET");
    }
    const head = await app.inject({ method: "HEAD", url: "/api/v1/orders" });
    expect(head.statusCode).toBe(405);
    const opt = await app.inject({ method: "OPTIONS", url: "/api/v1/orders", headers: { origin: "http://evil.example" } });
    expect(opt.statusCode).toBe(405);
    const uiPost = await app.inject({ method: "POST", url: "/ui/", payload: {} });
    expect(uiPost.statusCode).toBe(405);
  });

  it("sends no CORS headers on any route", async () => {
    const { app } = server(fixture("factory-b"), "factory-b");
    for (const r of ROUTE_URLS) {
      const res = await app.inject({ method: "GET", url: `/api/v1${r.url}`, headers: { origin: "http://evil.example" } });
      expect(Object.keys(res.headers).filter((h) => h.startsWith("access-control-"))).toEqual([]);
    }
  });

  it("rejects a non-local Host header and accepts local ones", async () => {
    const { app } = server(fixture("factory-b"), "factory-b");
    for (const host of ["evil.example", "evil.example:4173", "127.0.0.1.evil.example", "192.168.1.5", "localhost.evil.com", "[::2]"]) {
      const res = await app.inject({ method: "GET", url: "/api/v1/floor", headers: { host } });
      expect(res.statusCode, host).toBe(403);
      expect(res.json()).toMatchObject({ error: { code: "host-not-allowed" } });
    }
    for (const host of ["localhost", "localhost:4173", "127.0.0.1:4173", "[::1]:4173"]) {
      const res = await app.inject({ method: "GET", url: "/api/v1/health", headers: { host } });
      expect(res.statusCode, host).toBe(200);
    }
    expect(isLocalHost(undefined)).toBe(false);
  });

  it("leaves the fixture tree byte-identical after requests on every route", async () => {
    for (const [name, factory] of [["loom-core-annotated", "loom-core"], ["wip-breach", "wip-demo"], ["factory-b", "factory-b"], ["broken-order", "broken-demo"]] as const) {
      const root = fixture(name);
      const before = hashTree(root);
      const { app } = server(root, factory);
      for (const r of ROUTE_URLS) await app.inject({ method: "GET", url: `/api/v1${r.url}` });
      await app.inject({ method: "POST", url: "/api/v1/orders", payload: { id: "x" } });
      await app.inject({ method: "DELETE", url: "/api/v1/orders/ord_000001" });
      expect(hashTree(root), name).toBe(before);
    }
  });

  it("binds to 127.0.0.1 only and answers over a real socket", async () => {
    const { app } = server(fixture("factory-b"), "factory-b");
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    try {
      expect(address).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      const res = await fetch(`${address}/api/v1/health`);
      expect(await res.json()).toMatchObject({ status: "ok", readOnly: true });
    } finally {
      await app.close();
    }
  });
});

describe("one reader module reads the files (acceptance 3)", () => {
  it("only src/reader imports node:fs, and nothing under src writes or uses the network", () => {
    for (const f of sourceFiles(srcDir)) {
      const text = readFileSync(f, "utf8");
      const rel = relative(srcDir, f);
      if (!rel.startsWith("reader/")) expect(text, rel).not.toMatch(/from "(node:)?fs(\/promises)?"/);
      expect(text, rel).not.toMatch(/from "(node:)?(https?|http2|net|tls|dgram|dns|child_process)"/);
      expect(text, rel).not.toMatch(/\b(writeFile|appendFile|createWriteStream|mkdir|unlink|rmSync|renameSync|copyFile)\w*\s*\(/);
      expect(text, rel).not.toMatch(/\bfetch\s*\(/);
    }
    // The reader itself only imports read functions.
    const fsUtil = readFileSync(join(srcDir, "reader", "fs-util.ts"), "utf8");
    expect(fsUtil).toMatch(/import \{ existsSync, readFileSync, readdirSync, statSync \} from "node:fs";/);
  });

  it("the ESLint restrictions in eslint.config.js fire on forbidden code", async () => {
    const eslint = new ESLint({ cwd: runtimeDir });
    const bad = [
      'import { writeFileSync } from "node:fs";\nwriteFileSync("x", "y");\n',
      'import http from "node:http";\nexport const h = http;\n',
      'import { request } from "https";\nexport const r = request;\n',
      'export const f = () => fetch("http://example.com");\n',
      'import * as cp from "node:child_process";\nexport const c = cp;\n',
      'import fs from "node:fs";\nfs.rmSync("x");\n',
    ];
    for (const code of bad) {
      const [res] = await eslint.lintText(code, { filePath: join(srcDir, "reader", "probe.ts") });
      const ids = res?.messages.map((m) => m.ruleId) ?? [];
      expect(ids.some((i) => i === "no-restricted-imports" || i === "no-restricted-globals" || i === "no-restricted-syntax"), code).toBe(true);
    }
    const [ok] = await eslint.lintText('import { readFileSync } from "node:fs";\nexport const r = readFileSync;\n', { filePath: join(srcDir, "reader", "probe.ts") });
    expect(ok?.messages ?? []).toEqual([]);
  });
});

describe("generated types", () => {
  it("are not stale: src/generated matches a fresh generation from the schemas", async () => {
    const fresh = await generateAll();
    const dir = join(runtimeDir, "src", "generated");
    expect([...fresh.keys()].sort()).toEqual(readdirSync(dir).sort());
    for (const [name, text] of fresh) expect(readFileSync(join(dir, name), "utf8"), name).toBe(text);
  });
});

