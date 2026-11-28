#!/usr/bin/env node
// Generate TypeScript types from schemas/api/*.schema.json into src/generated/.
// Run by `npm run generate` (before typecheck, test and build). The output is gitignored;
// test/generated.test.ts fails when the files on disk differ from a fresh generation.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";

const here = dirname(fileURLToPath(import.meta.url));
const schemaDir = join(here, "..", "schemas", "api");
const outDir = join(here, "..", "src", "generated");

export async function generateAll() {
  const out = new Map();
  const files = readdirSync(schemaDir).filter((f) => f.endsWith(".schema.json") && f !== "common.schema.json").sort();
  for (const f of files) {
    const ts = await compile(JSON.parse(readFileSync(join(schemaDir, f), "utf8")), f, {
      cwd: schemaDir + "/",
      bannerComment: `/* GENERATED from schemas/api/${f} by scripts/generate.mjs. Do not edit. */`,
      additionalProperties: false,
      format: false,
      $refOptions: { resolve: { http: false, https: false } },
    });
    out.set(f.replace(".schema.json", ".ts"), ts);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  const out = await generateAll();
  for (const [name, text] of out) writeFileSync(join(outDir, name), text);
  console.log(`generated ${out.size} type files in src/generated`);
}
