import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import { buildServer } from "../src/api/server.js";
import { ROUTES } from "../src/api/routes.js";
import { apiAjv, apiSchemas } from "../src/reader/index.js";

const here = dirname(fileURLToPath(import.meta.url));
export const runtimeDir = join(here, "..");
export const repoRoot = join(runtimeDir, "..");
export const fixture = (name: string): string => join(here, "fixtures", name);
export const NOW = new Date("2026-11-28T12:00:00Z");

const ajv = apiAjv();

/** Validate a body against the response schema file (for example "floor"). */
export function expectValid(schemaName: string, body: unknown): void {
  const schema = apiSchemas().get(schemaName);
  if (!schema) throw new Error(`no schema ${schemaName}`);
  const v = ajv.getSchema(String(schema.$id));
  if (!v) throw new Error(`schema ${schemaName} did not compile`);
  const ok = v(body);
  expect(ok, JSON.stringify(v.errors, null, 1)).toBe(true);
}

export function server(root: string, factory: string) {
  return buildServer({ root, factory, now: () => NOW });
}

/** GET a route, check status and that the body validates against the route's schema. */
export async function getValid(built: ReturnType<typeof server>, path: string, schemaName: string, status = 200) {
  const res = await built.app.inject({ method: "GET", url: `/api/v1${path}` });
  expect(res.statusCode).toBe(status);
  const body = res.json() as unknown;
  expectValid(schemaName, body);
  return body;
}

export const ROUTE_URLS: { url: string; schema: string }[] = ROUTES.map((r) => ({ url: r.path.replace(":id", "ord_NONE"), schema: r.schema }))
  .filter((r) => r.schema !== "order");

/** SHA-256 over every file path and content under a directory. */
export function hashTree(dir: string): string {
  const h = createHash("sha256");
  const walk = (d: string) => {
    for (const e of readdirSync(d).sort()) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else h.update(relative(dir, p)).update(readFileSync(p));
    }
  };
  walk(dir);
  return h.digest("hex");
}

export const listAllValues = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => listAllValues(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      out.push(k);
      listAllValues(x, out);
    }
  }
  return out;
};
