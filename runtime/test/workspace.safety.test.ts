import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const lib = resolve(fileURLToPath(new URL("../bin/lib", import.meta.url)));

describe("G7: the order and init library makes no network call and starts no process", () => {
  for (const f of readdirSync(lib).filter((x) => /^workspace.*\.mjs$/.test(x))) {
    it(`${f} imports no network or process module and calls no fetch`, () => {
      const text = readFileSync(join(lib, f), "utf8");
      expect(text).not.toMatch(/from\s+["'](node:)?(http|https|http2|net|tls|dns|dgram|child_process|worker_threads|cluster)["']/);
      expect(text).not.toMatch(/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\beval\s*\(|new Function\s*\(/);
    });
  }
});
