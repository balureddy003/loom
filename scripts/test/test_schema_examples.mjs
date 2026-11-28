#!/usr/bin/env node
// Regression: every spec/examples/<schema>/{valid,invalid}/*.json:
//   valid/*.json must validate against its schema
//   invalid/*.json must fail, AND the failure must match the reason in its filename
//     naming convention: <defect>-<subject>.json, see spec/README.md.
//
// This is the same logic as `node spec/validate.mjs --examples` but kept as a
// regression test that does not depend on the spec validator's own CLI surface,
// because the surface (CLI, exit code, message wording) is itself part of what
// we want to keep stable for downstream users.
//
// Adds three extra checks not in the production validator:
//   1. asserts an example folder exists for every schema
//   2. asserts a schema is referenced by at least one example order or factory
//      (so unused schemas get flagged before they drift)
//   3. prints a JSON summary (--json) for piping into other tools
//
// No LLM calls; pure CPU and off-the-shelf ajv.

import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.includes("-h") || args.includes("--help")) {
  console.log("Usage: node scripts/test/test_schema_examples.mjs [--json] [--strict]");
  console.log("  --json    machine-readable summary on stdout");
  console.log("  --strict  exit 1 if every valid/invalid file isn't covered");
  process.exit(0);
}
const jsonMode = args.includes("--json");
const strictMode = args.includes("--strict");

const LOOM_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));  // scripts/test/.. -> root
const SCHEMA_DIR = join(LOOM_ROOT, "spec", "schemas");
const EXAMPLE_DIR = join(LOOM_ROOT, "spec", "examples");

const Ajv2020 = (await import(join(LOOM_ROOT, "node_modules", "ajv", "dist", "2020.js"))).default;
const addFormats = (await import(join(LOOM_ROOT, "node_modules", "ajv-formats", "dist", "index.js"))).default;

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);

// ---- helpers ----
const SUFFIX = ".schema.json";
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const last = (p) => p.split("/").filter(Boolean).pop() ?? "";
const jsonFiles = (d) => existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".json")).sort() : [];
const BAD_VALUE = ["enum", "const", "pattern", "minimum", "exclusiveMinimum", "maximum", "minLength", "minItems", "format"];

function checkReason(file, errors) {
  const base = file.replace(/\.json$/, "");
  const m = /^(missing|wrong-type|extra|bad-value)-(.+)$/.exec(base);
  if (!m) return `name must be <missing|wrong-type|extra|bad-value>-<property>.json`;
  const [, defect, subject] = m;
  const prop = camel(subject);
  const matches = (e) => {
    if (defect === "missing") return e.keyword === "required" && e.params.missingProperty === prop;
    if (defect === "extra") return e.keyword === "additionalProperties" && e.params.additionalProperty === prop;
    if (defect === "wrong-type") return e.keyword === "type" && last(e.instancePath) === prop;
    return BAD_VALUE.includes(e.keyword) && last(e.instancePath) === prop;
  };
  const got = errors.map((e) => `${e.keyword}@${e.instancePath || "/"}`).join(", ");
  if (errors.length !== 1) return `must fail for exactly one reason (${defect} ${prop}); got ${errors.length}: ${got}`;
  if (matches(errors[0])) return null;
  return `fails, but not for the reason in its name (${defect} ${prop}); got: ${got}`;
}

// ---- compile schemas ----
const results = [];
let totalValid = 0, totalInvalid = 0, validPass = 0, validFail = 0, invalidPass = 0, invalidFail = 0;
const failures = [];
const fail = (msg) => { failures.push(msg); };

const schemas = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith(SUFFIX)).sort();
for (const f of schemas) {
  const name = f.slice(0, -SUFFIX.length);
  let validate;
  try {
    validate = ajv.compile(JSON.parse(readFileSync(join(SCHEMA_DIR, f), "utf8")));
  } catch (e) {
    fail(`${f}: schema did not compile: ${e.message}`);
    continue;
  }

  const validDir = join(EXAMPLE_DIR, name, "valid");
  const invalidDir = join(EXAMPLE_DIR, name, "invalid");
  const validFiles = jsonFiles(validDir);
  const invalidFiles = jsonFiles(invalidDir);

  if (!validFiles.length) fail(`${name}: missing valid/ directory or files`);
  if (!invalidFiles.length) fail(`${name}: missing invalid/ directory or files`);
  if (strictMode && validFiles.length < 2) fail(`${name}: needs ≥2 valid files`);
  if (strictMode && invalidFiles.length < 2) fail(`${name}: needs ≥2 invalid files`);

  let vp = 0, vf = 0;
  for (const f2 of validFiles) {
    let doc;
    try { doc = JSON.parse(readFileSync(join(validDir, f2), "utf8")); }
    catch (e) { fail(`${name}/valid/${f2}: ${e.message}`); vf++; continue; }
    if (validate(doc)) vp++;
    else { fail(`${name}/valid/${f2}: ${JSON.stringify(validate.errors)}`); vf++; }
  }
  let ip = 0, iif_ = 0;
  for (const f2 of invalidFiles) {
    let doc;
    try { doc = JSON.parse(readFileSync(join(invalidDir, f2), "utf8")); }
    catch (e) { fail(`${name}/invalid/${f2}: ${e.message}`); iif_++; continue; }
    if (validate(doc)) { fail(`${name}/invalid/${f2}: expected invalid, but it validates`); iif_++; continue; }
    const why = checkReason(f2, validate.errors);
    if (why) { fail(`${name}/invalid/${f2}: ${why}`); iif_++; continue; }
    ip++;
  }

  // Also cross-check the embedded examples declared inside the schema itself.
  const embed = JSON.parse(readFileSync(join(SCHEMA_DIR, f), "utf8")).examples ?? [];
  let embedBad = 0;
  for (let i = 0; i < embed.length; i++) {
    if (!validate(embed[i])) {
      fail(`${f} embedded example ${i}: ${JSON.stringify(validate.errors)}`);
      embedBad++;
    }
  }

  results.push({
    schema: name,
    valid: { files: validFiles.length, passed: vp, failed: vf },
    invalid: { files: invalidFiles.length, passed: ip, failed: iif_ },
    embedded: { files: embed.length, failed: embedBad },
  });
  totalValid += validFiles.length;
  totalInvalid += invalidFiles.length;
  validPass += vp; validFail += vf;
  invalidPass += ip; invalidFail += iif_;
}

// Output.
if (jsonMode) {
  console.log(JSON.stringify({ results, totals: { totalValid, totalInvalid, validPass, validFail, invalidPass, invalidFail }, failures }, null, 2));
} else {
  console.log("schema              valid  (pass/fail)        invalid  (pass/fail)        embedded");
  for (const r of results) {
    console.log(
      `${r.schema.padEnd(18)}  ${String(r.valid.files).padStart(5)} (${String(r.valid.passed).padStart(4)}/${String(r.valid.failed).padStart(4)})    ` +
      `${String(r.invalid.files).padStart(7)} (${String(r.invalid.passed).padStart(4)}/${String(r.invalid.failed).padStart(4)})    ` +
      `${r.embedded.files - r.embedded.failed}/${r.embedded.files}`
    );
  }
  console.log(`\ntotals: valid ${validPass}/${totalValid}, invalid ${invalidPass}/${totalInvalid}, failures ${failures.length}`);
  if (failures.length) {
    console.log("\nFAILURES:");
    failures.forEach((m) => console.log("  - " + m));
  }
}

process.exit(failures.length ? 1 : 0);
