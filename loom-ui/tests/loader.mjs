import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tryExt = (base) => [".ts", ".tsx", "/index.ts", "/index.tsx"].map((e) => base + e).find(existsSync);

export async function resolve(specifier, context, next) {
  let base = null;
  if (specifier.startsWith("@/")) base = path.join(root, specifier.slice(2));
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  if (base && !path.extname(base)) { const hit = tryExt(base); if (hit) return next(pathToFileURL(hit).href, context); }
  return next(specifier, context);
}
