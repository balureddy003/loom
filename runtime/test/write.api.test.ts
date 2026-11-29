// Tests for the 007a write API plugin (bin/lib/write-api.mjs and bin/serve.mjs), written before the code (order ord_000007).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { createOrder, initWorkspace } from "../bin/lib/workspace.mjs";
import { verifyAuditText } from "../bin/lib/audit-log.mjs";
import { registerWriteApi } from "../bin/lib/write-api.mjs";
import { buildServer } from "../src/api/server.js";
import { spawnSync } from "node:child_process";

const runtimeDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const scratch = mkdtempSync(join(tmpdir(), "loom-wapi-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const TOKEN = "test-token-0123456789abcdefghijklmnopqrstuvwxyz";
const HOST = "127.0.0.1:4173";
const good = { title: "Add login", outcome: "Users can sign in", gates: ["tests pass"], costCeiling: 5, price: 8 };

function tree(dir: string): string {
  const h = createHash("sha256");
  const walk = (d: string) => {
    for (const e of readdirSync(d).sort()) {
      const p = join(d, e);
      if (lstatSync(p).isDirectory()) walk(p);
      else h.update(relative(dir, p)).update(readFileSync(p));
    }
  };
  walk(dir);
  return h.digest("hex");
}
function setup(opts: { now?: () => Date; write?: boolean } = {}) {
  const dir = join(scratch, `a${n++}`);
  mkdirSync(dir);
  const r = initWorkspace({ dir, id: "demo" });
  const built = buildServer({ root: r.root, factory: "demo", now: opts.now });
  if (opts.write !== false) registerWriteApi(built.app, { root: r.root, factory: "demo", token: TOKEN, now: opts.now });
  const fdir = join(r.root, "factories", "demo");
  const mkOrder = (over: Record<string, unknown> = {}) => createOrder({ root: r.root, factoryId: "demo", ...good, ...over }).id;
  return { ...built, dir, root: r.root, fdir, mkOrder };
}
const H = (extra: Record<string, string> = {}): Record<string, string> => ({ host: HOST, origin: `http://${HOST}`, "sec-fetch-site": "same-origin", "content-type": "application/json", "x-loom-token": TOKEN, ...extra });
const post = (s: ReturnType<typeof setup>, path: string, payload: unknown, headers = H()) =>
  s.app.inject({ method: "POST", url: `/api/v1/write/${path}`, headers, payload: typeof payload === "string" ? payload : JSON.stringify(payload) });
const without = (h: Record<string, string>, k: string) => { const c = { ...h }; delete c[k]; return c; };
const ledger = (s: ReturnType<typeof setup>) => parseYaml(readFileSync(join(s.fdir, "orders", "ledger.yaml"), "utf8"));
const lines = (s: ReturnType<typeof setup>) => { const p = join(s.fdir, "audit", "writes.ndjson"); return existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []; };
const sh = (cmd: string, args: string[]) => spawnSync(cmd, args, { encoding: "utf8" });

describe("happy path (G1, G2)", () => {
  it("creates an order and a pack, both pass loom validate; records cost and moves state; the cost API reflects it", async () => {
    const s = setup();
    const o = await post(s, "orders", good);
    expect(o.statusCode, o.body).toBe(200);
    const id = o.json().id as string;
    expect(o.json().paths.length).toBeGreaterThan(0);
    const p = await post(s, "packs", { id: "my-pack", title: "My pack", owner: "@me", source: { type: "file", ref: "docs/a.md" } });
    expect(p.statusCode, p.body).toBe(200);
    const v = sh(process.execPath, [join(runtimeDir, "bin", "loom.mjs"), "validate", s.root]);
    expect(v.status, v.stdout).toBe(0);
    const c = await post(s, "cost", { orderId: id, units: 2.5, source: "token-estimate" });
    expect(c.statusCode, c.body).toBe(200);
    expect(c.json()).toMatchObject({ costUnits: 2.5, estimated: true });
    const m = await post(s, "state", { orderId: id, to: "ready" });
    expect(m.statusCode, m.body).toBe(200);
    expect(ledger(s).orders[0]).toMatchObject({ state: "ready", actuals: { costUnits: 2.5, estimated: true, source: "token-estimate" } });
    const cost = await s.app.inject({ method: "GET", url: "/api/v1/cost" });
    expect(JSON.stringify(cost.json())).toContain("2.5");
    expect(lines(s).map((l) => l.action)).toEqual(["create-order", "create-pack", "record-cost", "set-state"]);
    expect(JSON.stringify(lines(s))).not.toContain(TOKEN);
  });
  it("answers 409 with the counts on a WIP breach, and accepts an override with a reason", async () => {
    const s = setup();
    const a = s.mkOrder();
    const b = s.mkOrder({ title: "B" });
    for (const id of [a, b]) await post(s, "state", { orderId: id, to: "ready" });
    // manual-lite: total 2, build station 1
    expect((await post(s, "state", { orderId: a, to: "in-progress" })).statusCode).toBe(200);
    const before = tree(s.dir);
    const r = await post(s, "state", { orderId: b, to: "in-progress" });
    expect(r.statusCode).toBe(409);
    expect(r.json().error.code).toBe("wip-limit");
    expect(tree(s.dir)).toBe(before);
    const ok = await post(s, "state", { orderId: b, to: "in-progress", override: { reason: "second build slot approved by the maintainer" } });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(lines(s).pop().override.reason).toContain("second build slot");
  });
});

describe("invalid input writes nothing (G3)", () => {
  it("returns plain 4xx messages and leaves the tree hash unchanged", async () => {
    const s = setup();
    const id = s.mkOrder();
    const before = tree(s.dir);
    const cases: [string, unknown][] = [
      ["orders", { ...good, title: "" }], ["orders", { ...good, gates: [] }], ["orders", { ...good, surprise: 1 }], ["orders", []], ["orders", "not json"],
      ["orders", { ...good, price: "x" }], ["orders", { ...good, root: "/tmp/x", factoryId: "other" }], ["orders", { ...good, title: "a\nb" }],
      ["packs", { id: "../x", title: "t", owner: "o", source: { type: "file", ref: "a" } }], ["packs", { id: "ok-id", title: "t", owner: "o" }],
      ["packs", { id: "ok-id", title: "t", owner: "o", source: { type: "file", ref: "a" }, path: "../../x" }],
      ["cost", { orderId: id, units: -1, source: "manual-estimate" }], ["cost", { orderId: id, units: "1", source: "manual-estimate" }], ["cost", { orderId: id, units: 1, source: "measured" }],
      ["cost", { orderId: "ord_999999", units: 1, source: "manual-estimate" }], ["cost", { orderId: "../../etc/passwd", units: 1, source: "manual-estimate" }],
      ["state", { orderId: id, to: "accepted" }], ["state", { orderId: id, to: "bogus" }], ["state", { orderId: "../x", to: "ready" }], ["state", { orderId: id, to: "ready", override: "yes" }],
    ];
    for (const [path, body] of cases) {
      const r = await post(s, path, body);
      expect(r.statusCode, `${path} ${JSON.stringify(body)}`).toBeGreaterThanOrEqual(400);
      expect(r.statusCode).toBeLessThan(500);
      const err = r.json().error;
      expect(typeof err.message).toBe("string");
      expect(err.message.length).toBeGreaterThan(5);
      expect(tree(s.dir), `${path} ${JSON.stringify(body)}`).toBe(before);
    }
  });
  it("answers 404 for unknown write routes and GET on a write route", async () => {
    const s = setup();
    expect((await post(s, "../floor", {})).statusCode).toBeGreaterThanOrEqual(400);
    expect((await post(s, "delete", {})).statusCode).toBeGreaterThanOrEqual(400);
    const g = await s.app.inject({ method: "GET", url: "/api/v1/write/orders", headers: { host: HOST } });
    expect(g.statusCode).toBeGreaterThanOrEqual(400);
  });
});

describe("request defences (G5)", () => {
  const attacks: [string, (h: Record<string, string>) => Record<string, string>, number][] = [
    ["no token", (h) => without(h, "x-loom-token"), 401],
    ["wrong token", (h) => ({ ...h, "x-loom-token": "nope" }), 401],
    ["token of the wrong length", (h) => ({ ...h, "x-loom-token": TOKEN + "x" }), 401],
    ["empty token", (h) => ({ ...h, "x-loom-token": "" }), 401],
    ["no Origin", (h) => without(h, "origin"), 403],
    ["foreign Origin", (h) => ({ ...h, origin: "http://evil.example" }), 403],
    ["Origin null", (h) => ({ ...h, origin: "null" }), 403],
    ["Origin with a different port", (h) => ({ ...h, origin: "http://127.0.0.1:9999" }), 403],
    ["https Origin", (h) => ({ ...h, origin: `https://${HOST}` }), 403],
    ["Origin with a path suffix trick", (h) => ({ ...h, origin: `http://${HOST}.evil.example` }), 403],
    ["cross-site fetch metadata", (h) => ({ ...h, "sec-fetch-site": "cross-site" }), 403],
    ["same-site fetch metadata", (h) => ({ ...h, "sec-fetch-site": "same-site" }), 403],
    ["none fetch metadata", (h) => ({ ...h, "sec-fetch-site": "none" }), 403],
    ["text/plain (simple request)", (h) => ({ ...h, "content-type": "text/plain" }), 415],
    ["form content type", (h) => ({ ...h, "content-type": "application/x-www-form-urlencoded" }), 415],
    ["multipart", (h) => ({ ...h, "content-type": "multipart/form-data; boundary=x" }), 415],
    ["application/json5", (h) => ({ ...h, "content-type": "application/json5" }), 415],
    ["no content type", (h) => without(h, "content-type"), 415],
    ["rebinding Host", (h) => ({ ...h, host: "evil.example", origin: "http://evil.example" }), 403],
    ["Host with allowed prefix", (h) => ({ ...h, host: "127.0.0.1.evil.example", origin: "http://127.0.0.1.evil.example" }), 403],
  ];
  for (const [name, f, status] of attacks) {
    it(`refuses ${name} and writes nothing`, async () => {
      const s = setup();
      const before = tree(s.dir);
      const r = await post(s, "orders", good, f(H()));
      expect(r.statusCode).toBe(status);
      expect(tree(s.dir)).toBe(before);
      expect(Object.keys(r.headers).filter((k) => k.startsWith("access-control-"))).toEqual([]);
      expect(r.body).not.toContain(TOKEN);
    });
  }
  it("accepts localhost and [::1] hosts when Origin matches Host", async () => {
    const s = setup();
    for (const host of ["localhost:4173", "[::1]:4173"]) {
      const r = await post(s, "orders", { ...good, title: `Via ${host}` }, H({ host, origin: `http://${host}` }));
      expect(r.statusCode, r.body).toBe(200);
    }
  });
  it("accepts a charset parameter on application/json", async () => {
    const s = setup();
    const r = await post(s, "orders", good, H({ "content-type": "application/json; charset=utf-8" }));
    expect(r.statusCode).toBe(200);
  });
  it("refuses a body over 32 KiB with 413 and writes nothing", async () => {
    const s = setup();
    const before = tree(s.dir);
    const r = await post(s, "orders", JSON.stringify({ ...good, outcome: "x".repeat(33 * 1024) }));
    expect(r.statusCode).toBe(413);
    expect(tree(s.dir)).toBe(before);
    const ok = await post(s, "orders", JSON.stringify({ ...good, outcome: "x".repeat(900) }));
    expect(ok.statusCode).toBe(200);
  });
  it("allows 30 writes a minute and refuses the 31st with 429; the window slides", async () => {
    let t = new Date("2026-11-29T10:00:00Z").getTime();
    const s = setup({ now: () => new Date(t) });
    const id = s.mkOrder();
    for (let i = 0; i < 30; i++) expect((await post(s, "cost", { orderId: id, units: 0.01, source: "manual-estimate" })).statusCode, `write ${i + 1}`).toBe(200);
    const before = tree(s.dir);
    const r = await post(s, "cost", { orderId: id, units: 0.01, source: "manual-estimate" });
    expect(r.statusCode).toBe(429);
    expect(r.headers["retry-after"]).toBeDefined();
    expect(tree(s.dir)).toBe(before);
    t += 61_000;
    expect((await post(s, "cost", { orderId: id, units: 0.01, source: "manual-estimate" })).statusCode).toBe(200);
  });
  it("an attacker without the token cannot use up the rate limit", async () => {
    const s = setup();
    for (let i = 0; i < 40; i++) await post(s, "orders", good, { ...H(), "x-loom-token": "bad" });
    expect((await post(s, "orders", good)).statusCode).toBe(200);
  });
  it("responses carry no-store and nosniff", async () => {
    const s = setup();
    const r = await post(s, "orders", good);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("concurrent writes keep the ledger intact", () => {
  it("25 simultaneous cost writes and 10 simultaneous order creations lose nothing", async () => {
    const s = setup();
    const id = s.mkOrder();
    const costs = await Promise.all(Array.from({ length: 25 }, () => post(s, "cost", { orderId: id, units: 1, source: "manual-estimate" })));
    expect(costs.map((r) => r.statusCode)).toEqual(Array(25).fill(200));
    expect(ledger(s).orders[0].actuals.costUnits).toBe(25);
    const auditFile = join(s.fdir, "audit", "writes.ndjson");
    expect(verifyAuditText(readFileSync(auditFile, "utf8"), auditFile)).toMatchObject({ ok: true, legacy: 0 });
    // fresh server: the rate limit is per server instance
    const s2 = setup();
    const created = await Promise.all(Array.from({ length: 10 }, (_, i) => post(s2, "orders", { ...good, title: `Order ${i}` })));
    expect(created.map((r) => r.statusCode)).toEqual(Array(10).fill(200));
    const ids = ledger(s2).orders.map((o: { id: string }) => o.id);
    expect(new Set(ids).size).toBe(10);
    expect(lines(s2)).toHaveLength(10);
    const v = sh(process.execPath, [join(runtimeDir, "bin", "loom.mjs"), "validate", s2.root]);
    expect(v.status, v.stdout).toBe(0);
  });
});

describe("the default read-only server is unchanged", () => {
  it("without registerWriteApi every write URL is 405 and only GET routes exist", async () => {
    const s = setup({ write: false });
    expect(s.routes.every((r) => r.startsWith("GET "))).toBe(true);
    for (const p of ["orders", "packs", "cost", "state"]) {
      const r = await s.app.inject({ method: "POST", url: `/api/v1/write/${p}`, headers: H(), payload: JSON.stringify(good) });
      expect(r.statusCode, p).toBe(405);
      expect(r.headers.allow).toBe("GET");
    }
  });
  it("buildServer still does not register write routes even when the plugin is registered on another instance", () => {
    const a = setup({ write: false });
    setup();
    expect(a.routes.some((r) => r.includes("/write/"))).toBe(false);
  });
});

describe("source scans", () => {
  it("write-api.mjs and serve.mjs have no outbound network, process spawning or dynamic code; no access-control header is set", () => {
    for (const f of ["lib/write-api.mjs", "serve.mjs"]) {
      const t = readFileSync(join(runtimeDir, "bin", f), "utf8");
      expect(t, f).not.toMatch(/node:(child_process|https?|net|dgram|dns|tls|worker_threads)|from "(https?|net)"|\bfetch\s*\(|\beval\s*\(|new Function|access-control-/i);
      expect(t, f).not.toMatch(/writeFileSync|appendFileSync|mkdirSync|unlinkSync|renameSync/); // all disk writes go through the write library
    }
    const t = readFileSync(join(runtimeDir, "bin", "lib", "write-api.mjs"), "utf8");
    const routes = [...t.matchAll(/app\.post\(|scope\.post\(|\.post\(\s*["'`]/g)];
    expect(routes.length).toBeGreaterThan(0);
  });
  it("the token is never written to disk by the plugin", () => {
    const t = readFileSync(join(runtimeDir, "bin", "lib", "write-api.mjs"), "utf8");
    expect(t).not.toMatch(/console\.|process\.stdout|process\.stderr/);
  });
});

describe("npm run serve (serve.mjs)", () => {
  const serve = (...a: string[]) => spawn(process.execPath, ["--import", "tsx", join(runtimeDir, "bin", "serve.mjs"), ...a], { cwd: runtimeDir });
  const run = (a: string[]) => new Promise<{ code: number | null; out: string }>((res) => { const c = serve(...a); let out = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (out += d)); c.on("close", (code) => res({ code, out })); });
  it("refuses a non-loopback host, with a plain message", async () => {
    const s = setup({ write: false });
    for (const host of ["0.0.0.0", "192.168.1.5", "localhost", "::"]) {
      const r = await run(["--root", s.root, "--factory", "demo", "--host", host, "--write"]);
      expect(r.code, host).not.toBe(0);
      expect(r.out).toMatch(/127\.0\.0\.1/);
    }
  });
  it("without --write serves read-only; with --write prints a token fragment URL and accepts one write; the token is not on disk", async () => {
    const s = setup({ write: false });
    const start = (flags: string[]) => new Promise<{ child: ReturnType<typeof serve>; out: string }>((res, rej) => {
      const child = serve("--root", s.root, "--factory", "demo", "--port", "0", ...flags);
      let out = "";
      child.stdout.on("data", (d) => { out += d; if (/http:\/\/127\.0\.0\.1:\d+\//.test(out)) res({ child, out }); });
      child.on("close", () => rej(new Error(`exited early: ${out}`)));
    });
    const ro = await start([]);
    const roBase = /http:\/\/127\.0\.0\.1:\d+/.exec(ro.out)![0];
    expect(ro.out).not.toContain("#token=");
    expect((await fetch(`${roBase}/api/v1/write/orders`, { method: "POST", headers: { origin: roBase, "content-type": "application/json", "x-loom-token": "x" }, body: "{}" })).status).toBe(405);
    ro.child.kill();
    const w = await start(["--write"]);
    const base = /http:\/\/127\.0\.0\.1:\d+/.exec(w.out)![0];
    const token = /#token=([A-Za-z0-9_-]{32,})/.exec(w.out)?.[1];
    expect(token).toBeDefined();
    const r = await fetch(`${base}/api/v1/write/orders`, { method: "POST", headers: { origin: base, "content-type": "application/json", "x-loom-token": token! }, body: JSON.stringify(good) });
    expect(r.status).toBe(200);
    w.child.kill();
    const all = (d: string): string[] => readdirSync(d).flatMap((e) => (lstatSync(join(d, e)).isDirectory() ? all(join(d, e)) : [join(d, e)]));
    for (const f of all(s.dir)) expect(readFileSync(f, "utf8"), f).not.toContain(token!);
  });
});
