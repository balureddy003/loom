// Template validation and instantiation for `loom template ...` (order ord_000009).
// Lives in bin/lib, not src/, because instantiating writes files and runtime/src is read-only by rule.
// Imports only fs, path, ajv and yaml: no network, no process spawning, no dynamic code.
// Substitution is plain `{{ name }}` replacement of declared parameters. No logic, one pass, values are never rescanned.
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml } from "yaml";

export const MANIFEST_FILE = "template.yaml";
export const BODY_DIR = "files";
const SCHEMA_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../../../spec/schemas/template-manifest.schema.json");
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_VALUE_CHARS = 200;
const PLACEHOLDER = /\{\{([^{}]*)\}\}/g;
/** A placeholder that is the whole of a double-quoted scalar, e.g. paidOrdersAllowed: "{{ paidOrders }}". */
const QUOTED_PLACEHOLDER = /"\{\{\s*([A-Za-z][A-Za-z0-9]*)\s*\}\}"/g;
const PARAM_NAME = /^[a-z][a-zA-Z0-9]*$/;

export class TemplateError extends Error {
  constructor(problems) {
    super(problems.join("; "));
    this.name = "TemplateError";
    this.problems = problems;
  }
}

let compiled;
function schemaValidator() {
  if (!compiled) {
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    compiled = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, "utf8")));
  }
  return compiled;
}

const lstatOrNull = (p) => {
  try {
    return lstatSync(p);
  } catch (e) {
    if (e && e.code === "ENOENT") return null;
    throw e;
  }
};

/** A relative path with no empty, "." or ".." segment, no backslash, no NUL, not absolute. */
export function isSafeRelativePath(p) {
  if (typeof p !== "string" || p === "" || p.includes("\\") || p.includes("\0")) return false;
  if (isAbsolute(p) || /^[A-Za-z]:/.test(p)) return false;
  return p.split("/").every((s) => s !== "" && s !== "." && s !== "..");
}

/** A string parameter value must not be able to break out of a quoted YAML scalar or form a placeholder. */
function unsafeStringReason(v) {
  if (v.length > MAX_VALUE_CHARS) return `longer than ${MAX_VALUE_CHARS} characters`;
  if (/[\u0000-\u001f\u007f]/.test(v)) return "contains a control character or newline";
  if (/["\\]/.test(v)) return 'contains a double quote or backslash';
  if (v.includes("{{") || v.includes("}}")) return "contains {{ or }}";
  return null;
}

/** Read, parse and schema-check a manifest. Returns { manifest, problems }. */
function readManifest(templateDir) {
  const file = join(templateDir, MANIFEST_FILE);
  const st = lstatOrNull(file);
  if (!st) return { manifest: null, problems: [`${MANIFEST_FILE} is missing in ${templateDir}`] };
  if (!st.isFile()) return { manifest: null, problems: [`${MANIFEST_FILE} is not a regular file (symbolic links are not followed)`] };
  if (st.size > MAX_FILE_BYTES) return { manifest: null, problems: [`${MANIFEST_FILE} is larger than ${MAX_FILE_BYTES} bytes`] };
  let doc;
  try {
    doc = parseYaml(readFileSync(file, "utf8"));
  } catch (e) {
    return { manifest: null, problems: [`${MANIFEST_FILE} does not parse: ${String(e.message).split("\n")[0]}`] };
  }
  const validate = schemaValidator();
  if (!validate(doc)) {
    return { manifest: null, problems: validate.errors.map((e) => `manifest ${e.instancePath || "/"} ${e.message}`) };
  }
  return { manifest: doc, problems: [] };
}

/** Read one body file without following symbolic links. Returns { text } or { problem }. */
function readBodyFile(templateDir, rel) {
  const base = join(templateDir, BODY_DIR);
  let cur = base;
  for (const seg of rel.split("/")) {
    cur = join(cur, seg);
    const st = lstatOrNull(cur);
    if (!st) return { missing: true };
    if (st.isSymbolicLink()) return { problem: `referenced file "${rel}" is or sits under a symbolic link` };
    if (cur === join(base, rel)) {
      if (!st.isFile()) return { problem: `referenced file "${rel}" is not a regular file` };
      if (st.size > MAX_FILE_BYTES) return { problem: `referenced file "${rel}" is larger than ${MAX_FILE_BYTES} bytes` };
    }
  }
  const text = readFileSync(cur, "utf8");
  if (text.includes("\0")) return { problem: `referenced file "${rel}" is not a text file` };
  return { text };
}

/**
 * Validate a template folder: schema, parameter rules, file references and placeholders.
 * Returns { manifest, problems, texts } where texts maps each file to its content. Never writes.
 */
export function validateTemplate(templateDir) {
  const { manifest, problems } = readManifest(templateDir);
  const texts = new Map();
  if (!manifest) return { manifest: null, problems, texts };

  const declared = new Map();
  for (const p of manifest.parameters ?? []) {
    if (declared.has(p.name)) problems.push(`parameter "${p.name}" is declared more than once`);
    declared.set(p.name, p);
    if (p.type === "enum" && !p.values.includes(p.default)) problems.push(`parameter "${p.name}" default is not one of its values`);
    for (const v of p.type === "enum" ? p.values : p.type === "string" ? [p.default] : []) {
      const why = unsafeStringReason(v);
      if (why) problems.push(`parameter "${p.name}" ${p.type === "enum" ? "value" : "default"} ${JSON.stringify(v.slice(0, 40))} ${why}`);
    }
  }

  const used = new Set();
  const undeclared = new Set();
  let unreadable = false;
  for (const rel of manifest.files) {
    if (!isSafeRelativePath(rel)) {
      problems.push(`file ${JSON.stringify(rel)} is not a safe relative path`);
      unreadable = true;
      continue;
    }
    const got = readBodyFile(templateDir, rel);
    if (got.missing) {
      problems.push(`referenced file "${rel}" is missing`);
      unreadable = true;
      continue;
    }
    if (got.problem) {
      problems.push(got.problem);
      unreadable = true;
      continue;
    }
    texts.set(rel, got.text);
    for (const m of got.text.matchAll(PLACEHOLDER)) {
      const name = m[1].trim();
      if (!PARAM_NAME.test(name)) {
        problems.push(`placeholder ${JSON.stringify(m[0])} in "${rel}" is not a valid parameter name`);
        continue;
      }
      used.add(name);
      if (!declared.has(name)) undeclared.add(name);
    }
  }
  for (const name of undeclared) problems.push(`parameter "${name}" is used but not declared`);
  // Do not report "never used" when a file could not be read: the placeholder may be in it.
  if (!unreadable) {
    for (const name of declared.keys()) if (!used.has(name)) problems.push(`parameter "${name}" is declared but never used`);
  }
  return { manifest, problems, texts };
}

/** Turn given values (strings from the command line or typed values) into a Map of checked strings. */
function resolveParams(manifest, given) {
  const problems = [];
  const declared = new Map((manifest.parameters ?? []).map((p) => [p.name, p]));
  const out = new Map();
  for (const key of Object.keys(given)) if (!declared.has(key)) problems.push(`parameter "${key}" is not declared by this template`);
  for (const [name, p] of declared) {
    const has = Object.prototype.hasOwnProperty.call(given, name);
    const raw = has ? given[name] : p.default;
    if (raw === undefined || raw === null) {
      problems.push(`parameter "${name}" has no value`);
      continue;
    }
    if (p.type === "integer") {
      const ok = (typeof raw === "number" && Number.isSafeInteger(raw)) || (typeof raw === "string" && /^-?\d{1,15}$/.test(raw));
      if (ok) out.set(name, String(Number(raw)));
      else problems.push(`parameter "${name}" must be an integer`);
    } else if (p.type === "boolean") {
      if (raw === true || raw === "true") out.set(name, "true");
      else if (raw === false || raw === "false") out.set(name, "false");
      else problems.push(`parameter "${name}" must be true or false`);
    } else if (typeof raw !== "string") {
      problems.push(`parameter "${name}" must be a string`);
    } else if (p.type === "enum" && !p.values.includes(raw)) {
      problems.push(`parameter "${name}" must be one of: ${p.values.join(", ")}`);
    } else {
      const why = unsafeStringReason(raw);
      if (why) problems.push(`parameter "${name}" value ${why}`);
      else out.set(name, raw);
    }
  }
  return { values: out, problems };
}

/** Build the substitution function for a manifest and its checked values. An integer or boolean parameter inside quotes is emitted unquoted, so the YAML keeps its type. Strings keep their quotes. */
function makeSubstitute(manifest, values) {
  const types = new Map((manifest.parameters ?? []).map((p) => [p.name, p.type]));
  return (text) =>
    text
      .replace(QUOTED_PLACEHOLDER, (whole, name) => (types.get(name) === "integer" || types.get(name) === "boolean" ? String(values.get(name)) : whole))
      .replace(PLACEHOLDER, (_m, name) => values.get(name.trim()));
}

/**
 * Render ONE body file of a template to a string, with the same checks and substitution as instantiate (order ord_000007).
 * Writes nothing. Throws TemplateError for an invalid template, an undeclared or unsafe parameter, or a file the manifest does not list.
 */
export function renderTemplateFile({ templateDir, file, params = {} }) {
  const { manifest, problems, texts } = validateTemplate(resolve(templateDir));
  if (!manifest || problems.length) throw new TemplateError(problems);
  if (manifest.extends !== undefined) throw new TemplateError([`extends is reserved: template "${manifest.name}" sets extends "${manifest.extends}", which is not supported`]);
  const { values, problems: paramProblems } = resolveParams(manifest, params);
  if (paramProblems.length) throw new TemplateError(paramProblems);
  if (typeof file !== "string" || !texts.has(file)) throw new TemplateError([`template "${manifest.name}" has no file ${JSON.stringify(String(file).slice(0, 60))}`]);
  return makeSubstitute(manifest, values)(texts.get(file));
}

/**
 * Instantiate a template into a target folder. Returns the relative paths written (sorted).
 * Checks everything first, writes only if every check passes, never overwrites, never follows a symbolic link,
 * and never writes outside `target`. Throws TemplateError with a list of problems.
 */
export function instantiate({ templateDir, target, params = {}, allowNonEmpty = false }) {
  const root = resolve(templateDir);
  const { manifest, problems, texts } = validateTemplate(root);
  if (!manifest || problems.length) throw new TemplateError(problems);
  if (manifest.extends !== undefined) {
    throw new TemplateError([`extends is reserved: template "${manifest.name}" sets extends "${manifest.extends}", which is not supported until order ord_000013`]);
  }
  const { values, problems: paramProblems } = resolveParams(manifest, params);
  if (paramProblems.length) throw new TemplateError(paramProblems);

  const dest = resolve(target);
  const rel = relative(root, dest);
  if (rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))) throw new TemplateError([`target must not be inside the template folder`]);

  const targetStat = lstatOrNull(dest);
  if (targetStat) {
    if (targetStat.isSymbolicLink()) throw new TemplateError([`target ${dest} is a symbolic link`]);
    if (!targetStat.isDirectory()) throw new TemplateError([`target ${dest} exists and is not a folder`]);
    if (!allowNonEmpty && readdirSync(dest).length > 0) throw new TemplateError([`target ${dest} is not empty (pass allowNonEmpty to add files to it; existing files are still never overwritten)`]);
  }

  const substitute = makeSubstitute(manifest, values);

  const plan = [];
  const collisions = [];
  const linkProblems = [];
  for (const file of [...texts.keys()].sort()) {
    const out = resolve(dest, ...file.split("/"));
    if (!out.startsWith(dest + sep)) throw new TemplateError([`file ${JSON.stringify(file)} is not a safe relative path`]);
    let cur = dest;
    const segs = file.split("/");
    for (let i = 0; i < segs.length; i++) {
      cur = join(cur, segs[i]);
      const st = lstatOrNull(cur);
      if (!st) break;
      if (st.isSymbolicLink()) {
        linkProblems.push(`target path ${file} passes through a symbolic link`);
        break;
      }
      if (i === segs.length - 1) collisions.push(file);
      else if (!st.isDirectory()) {
        collisions.push(file);
        break;
      }
    }
    const text = substitute(texts.get(file));
    plan.push({ file, out, text });
  }
  if (linkProblems.length) throw new TemplateError(linkProblems);
  if (collisions.length) throw new TemplateError(collisions.map((f) => `target file already exists: ${f}`));

  for (const { out, text } of plan) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text, { flag: "wx" });
  }
  return plan.map((p) => p.file);
}