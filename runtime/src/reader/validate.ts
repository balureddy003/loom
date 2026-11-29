// Ajv setup copied from spec/validate.mjs (a script, so it is copied and not imported).
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import { default as addFormats } from "ajv-formats";
import { listFiles, readJson } from "./fs-util.js";

const here = dirname(fileURLToPath(import.meta.url));
export const runtimeDir = join(here, "..", "..");
// In a clone the repo's own spec/ wins, so a stale copy left behind by a failed `npm pack` cannot shadow it.
const inClone = existsSync(join(runtimeDir, "..", "spec", "schemas")) && existsSync(join(runtimeDir, "..", "factories", "templates"));
export const specSchemaDir = inClone ? join(runtimeDir, "..", "spec", "schemas") : join(runtimeDir, "spec", "schemas");
export const runtimeSchemaDir = join(runtimeDir, "schemas");
export const apiSchemaDir = join(runtimeSchemaDir, "api");

export function newAjv(): Ajv2020 {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  (addFormats as unknown as (a: Ajv2020) => void)(ajv);
  return ajv;
}

type Check = (doc: unknown) => string[];
export interface Validators {
  order: Check;
  factory: Check;
  contextPack: Check;
  ledger: Check;
  ledgerEntry: Check;
  view: Check;
}

function checker(ajv: Ajv2020, schema: object): Check {
  const v = ajv.compile(schema);
  return (doc) => {
    if (v(doc)) return [];
    return (v.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message ?? "invalid"}`);
  };
}

let cached: Validators | undefined;
export function validators(): Validators {
  if (cached) return cached;
  const spec = (name: string) => readJson(join(specSchemaDir, `${name}.schema.json`)) as object;
  const rt = (name: string) => readJson(join(runtimeSchemaDir, `${name}.schema.json`)) as { $defs: { entry: object } };
  const ledger = rt("ledger");
  cached = {
    order: checker(newAjv(), spec("outcome-order")),
    factory: checker(newAjv(), spec("factory-template")),
    contextPack: checker(newAjv(), spec("context-pack")),
    ledger: checker(newAjv(), ledger),
    ledgerEntry: checker(newAjv(), { $schema: "https://json-schema.org/draft/2020-12/schema", ...ledger.$defs.entry }),
    view: checker(newAjv(), rt("view")),
  };
  return cached;
}

/** All response schemas by file base name (for example "floor"), common included. */
export function apiSchemas(): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>();
  for (const f of listFiles(apiSchemaDir, ".schema.json")) {
    out.set(f.replace(".schema.json", ""), readJson(join(apiSchemaDir, f)) as Record<string, unknown>);
  }
  return out;
}

/** An Ajv with every API schema registered, so $refs to common.schema.json resolve. */
export function apiAjv(): Ajv2020 {
  const ajv = newAjv();
  for (const s of apiSchemas().values()) ajv.addSchema(s);
  return ajv;
}
