// Where the spec, templates and runtime schemas live. In a published package (loom-factory) `prepack` copies spec/ and
// templates/ next to bin/; in a clone they are the repo's own spec/ and factories/templates/.
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
// In a clone the repo's own spec/ and factories/templates/ win, so a stale copy left behind by a failed `npm pack` can never shadow them.
const inClone = existsSync(join(PKG_DIR, "..", "spec", "schemas")) && existsSync(join(PKG_DIR, "..", "factories", "templates"));
export const SPEC_DIR = inClone ? join(PKG_DIR, "..", "spec") : join(PKG_DIR, "spec");
export const TEMPLATES_DIR = inClone ? join(PKG_DIR, "..", "factories", "templates") : join(PKG_DIR, "templates");
export const SCHEMAS_DIR = join(PKG_DIR, "schemas");
export const DIST_SERVER = join(PKG_DIR, "dist", "api", "server.js");
