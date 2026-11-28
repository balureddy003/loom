#!/usr/bin/env node
// `npm run tower`: serve the read-only API for one factory on 127.0.0.1.
import { resolve } from "node:path";
import { buildServer } from "../api/server.js";
import { listFactories } from "../reader/index.js";

const USAGE = `Usage: npm run tower -- [--root <dir>] [--factory <id>] [--port <n>]
  --root     folder that contains factories/ (default: current directory)
  --factory  factory id (default: loom-core, or the only factory found)
  --port     port on 127.0.0.1 (default: 4173)`;

function parse(argv: string[]): { root: string; factory?: string; port: number } | string {
  let root = process.cwd();
  let factory: string | undefined;
  let port = 4173;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = argv[i + 1];
    if (a === "--help" || a === "-h") return USAGE;
    if (a === "--root" && v) {
      root = resolve(v);
      i++;
    } else if (a === "--factory" && v) {
      factory = v;
      i++;
    } else if (a === "--port" && v) {
      port = Number(v);
      i++;
      if (!Number.isInteger(port) || port < 0 || port > 65535) return `Bad port: ${v}\n${USAGE}`;
    } else return `Unknown or incomplete argument: ${a}\n${USAGE}`;
  }
  return { root, factory, port };
}

const args = parse(process.argv.slice(2));
if (typeof args === "string") {
  console.error(args);
  process.exit(args === USAGE ? 0 : 1);
}
const found = listFactories(args.root);
const factory = args.factory ?? (found.includes("loom-core") ? "loom-core" : found.length === 1 ? found[0] : undefined);
if (!factory || !found.includes(factory)) {
  console.error(`No such factory${factory ? `: ${factory}` : ""}. Found under ${args.root}/factories: ${found.join(", ") || "(none)"}`);
  process.exit(1);
}
const { app } = buildServer({ root: args.root, factory });
const address = await app.listen({ host: "127.0.0.1", port: args.port });
console.log(`Loom control tower API for "${factory}" (read-only, local only)`);
console.log(`  ${address}/api/v1/floor   ${address}/api/v1/openapi.json`);
