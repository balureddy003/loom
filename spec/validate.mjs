#!/usr/bin/env node
// Validate every Loom schema, its embedded examples, and (with --examples) the
// valid/invalid fixture files. Needs: npm install (ajv, ajv-formats).
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml } from "yaml";

const USAGE = `Usage: node spec/validate.mjs [--examples] [--instances <path>]
  (no flag)            compile every schema and validate its embedded examples
  --examples           also check spec/examples/<schema>/{valid,invalid}/*.json
  --instances <path>   walk <path>; validate every .yaml/.yml/.json file (and .md
                       frontmatter) that has a top-level "kind" against the schema
                       for that kind. x- kinds are skipped and listed; any other
                       kind without a schema is a failure.`;

const args = process.argv.slice(2);
let examplesMode = false;
let instancesPath = null;
const unknown = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--examples") examplesMode = true;
  else if (args[i] === "--instances") {
    const v = args[i + 1];
    if (v === undefined || v.startsWith("--") || !existsSync(v)) {
      console.error(`--instances requires a path that exists${v ? ` (got: ${v})` : ""}\n${USAGE}`);
      process.exit(1);
    }
    instancesPath = v;
    i++;
  } else unknown.push(args[i]);
}
if (unknown.length) {
  console.error(`Unknown argument: ${unknown.join(" ")}\n${USAGE}`);
  process.exit(1);
}

const specDir = dirname(fileURLToPath(import.meta.url));
const schemaDir = join(specDir, "schemas");
const exampleDir = join(specDir, "examples");
const SUFFIX = ".schema.json";

let failures = 0;
const fail = (msg) => {
  failures++;
  console.log(`  FAIL ${msg}`);
};
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const jsonFiles = (d) =>
  existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".json")).sort() : [];

function newAjv() {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  return ajv;
}

// Mode (a): compile schemas and check embedded examples.
const validators = new Map(); // schema name -> compiled validate fn
const byKind = new Map(); // kind const -> { name, validate }
const schemaFiles = readdirSync(schemaDir).filter((f) => f.endsWith(SUFFIX)).sort();
for (const f of schemaFiles) {
  const name = f.slice(0, -SUFFIX.length);
  let validate;
  try {
    validate = newAjv().compile(readJson(join(schemaDir, f)));
  } catch (e) {
    console.log(`${name}: schema invalid`);
    fail(`${f}: ${e.message}`);
    continue;
  }
  validators.set(name, validate);
  const schemaDoc = readJson(join(schemaDir, f));
  const kindConst = schemaDoc.properties?.kind?.const;
  if (kindConst !== undefined) byKind.set(kindConst, { name, validate });
  const embedded = schemaDoc.examples ?? [];
  let bad = 0;
  embedded.forEach((ex, i) => {
    if (!validate(ex)) {
      bad++;
      fail(`${f} embedded example ${i}: ${JSON.stringify(validate.errors)}`);
    }
  });
  console.log(`${name}: schema ok, ${embedded.length} embedded example(s)${bad ? `, ${bad} failing` : ""}`);
}

// Mode (b): fixture files.
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const last = (p) => p.split("/").filter(Boolean).pop() ?? "";
const BAD_VALUE = ["enum", "const", "pattern", "minimum", "exclusiveMinimum", "maximum", "minLength", "minItems", "format"];

// Returns null when the errors match the reason in the filename, else a message.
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
  // One defect per file: the file must fail for exactly the stated reason and nothing else.
  if (errors.length !== 1) return `must fail for exactly one reason (${defect} ${prop}); got ${errors.length}: ${got}`;
  if (matches(errors[0])) return null;
  return `fails, but not for the reason in its name (${defect} ${prop}); got: ${got}`;
}

if (examplesMode) {
  console.log("");
  const names = new Set(validators.keys());
  const folders = existsSync(exampleDir)
    ? readdirSync(exampleDir).filter((f) => statSync(join(exampleDir, f)).isDirectory()).sort()
    : [];
  if (!folders.length) fail(`no example folders found in ${exampleDir}`);
  for (const d of folders) {
    if (!names.has(d)) fail(`folder examples/${d} does not match any <name>${SUFFIX}`);
  }
  let totalValid = 0;
  let totalInvalid = 0;
  for (const name of [...names].sort()) {
    const validate = validators.get(name);
    const validFiles = jsonFiles(join(exampleDir, name, "valid"));
    const invalidFiles = jsonFiles(join(exampleDir, name, "invalid"));
    const before = failures;
    for (const f of validFiles) {
      let doc;
      try {
        doc = readJson(join(exampleDir, name, "valid", f));
      } catch (e) {
        fail(`${name}/valid/${f}: not parseable JSON (${e.message})`);
        continue;
      }
      if (!validate(doc)) fail(`${name}/valid/${f}: expected valid, got ${JSON.stringify(validate.errors)}`);
    }
    for (const f of invalidFiles) {
      let doc;
      try {
        doc = readJson(join(exampleDir, name, "invalid", f));
      } catch (e) {
        fail(`${name}/invalid/${f}: not parseable JSON (${e.message})`);
        continue;
      }
      if (validate(doc)) {
        fail(`${name}/invalid/${f}: expected invalid, but it validates`);
        continue;
      }
      const why = checkReason(f, validate.errors);
      if (why) fail(`${name}/invalid/${f}: ${why}`);
    }
    if (validFiles.length < 2) fail(`${name}: needs at least 2 valid files, has ${validFiles.length}`);
    if (invalidFiles.length < 2) fail(`${name}: needs at least 2 invalid files, has ${invalidFiles.length}`);
    totalValid += validFiles.length;
    totalInvalid += invalidFiles.length;
    console.log(`${name}: valid ${validFiles.length}, invalid ${invalidFiles.length}${failures > before ? "  (FAILING)" : ""}`);
  }
  console.log(`\nexamples: ${names.size} schemas, ${totalValid} valid, ${totalInvalid} invalid`);
}

// Mode (c): validate real instance documents.
if (instancesPath) {
  console.log("");
  const SKIP_DIRS = new Set([".git", "node_modules"]);
  const walk = (d) => {
    if (!statSync(d).isDirectory()) return [d];
    const out = [];
    for (const e of readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) out.push(...walk(join(d, e.name)));
      } else out.push(join(d, e.name));
    }
    return out;
  };
  let checked = 0;
  let noKind = 0;
  let parseable = 0;
  const skipped = [];
  for (const file of walk(instancesPath)) {
    const ext = extname(file).toLowerCase();
    if (![".yaml", ".yml", ".json", ".md"].includes(ext)) continue;
    const rel = relative(process.cwd(), file) || file;
    let doc;
    try {
      const text = readFileSync(file, "utf8");
      if (ext === ".json") doc = JSON.parse(text);
      else if (ext === ".md") {
        const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
        if (!m) continue; // markdown without frontmatter is not an instance
        doc = parseYaml(m[1]);
      } else doc = parseYaml(text);
    } catch (e) {
      fail(`${rel}: parse error (${e.message.split("\n")[0]})`);
      continue;
    }
    parseable++;
    if (doc === null || typeof doc !== "object" || Array.isArray(doc) || !("kind" in doc)) {
      noKind++;
      continue;
    }
    const kind = doc.kind;
    if (typeof kind === "string" && kind.startsWith("x-")) {
      skipped.push({ rel, kind });
      continue;
    }
    const entry = byKind.get(kind);
    if (!entry) {
      fail(`${rel}: unknown kind ${JSON.stringify(kind)} (no schema)`);
      continue;
    }
    checked++;
    if (entry.validate(doc)) console.log(`  OK   ${rel} (${kind})`);
    else fail(`${rel} (${kind}): ${JSON.stringify(entry.validate.errors)}`);
  }
  console.log(`\nignored (no kind): ${noKind}`);
  console.log("skipped x- kinds:");
  if (!skipped.length) console.log("  (none)");
  for (const s of skipped) console.log(`  ${s.rel}  ${s.kind}`);
  console.log(`\ninstances: ${checked} checked, ${skipped.length} skipped, ${failures} failure(s)`);
}

console.log(failures ? `\nFAILED: ${failures} problem(s)` : "\nOK");
process.exit(failures ? 1 : 0);
