// Reads the static interface files (runtime/web) through the one module that touches node:fs. Read only, allowlisted names.
import { join } from "node:path";
import { listFiles, readText } from "./fs-util.js";

export interface WebAsset {
  body: string;
  contentType: string;
}

const JS_NAME = /^[a-z0-9-]+\.js$/;

/** index.html, app.css, or one compiled module from web/dist. Anything else is null. */
export function readWebAsset(webDir: string, kind: "index" | "css" | "js", name?: string): WebAsset | null {
  let path: string;
  let contentType: string;
  if (kind === "index") [path, contentType] = [join(webDir, "index.html"), "text/html; charset=utf-8"];
  else if (kind === "css") [path, contentType] = [join(webDir, "app.css"), "text/css; charset=utf-8"];
  else {
    if (!name || !JS_NAME.test(name) || !listFiles(join(webDir, "dist"), ".js").includes(name)) return null;
    [path, contentType] = [join(webDir, "dist", name), "text/javascript; charset=utf-8"];
  }
  const r = readText(path);
  return r.ok ? { body: r.value, contentType } : null;
}
