#!/usr/bin/env node
// `npm run serve`: the local server, optionally with the write API (order ord_000007). Without --write it is exactly the read-only server.
// Run through tsx (node --import tsx) so the TypeScript buildServer can be imported, like `npm start`.
// With --write: loopback only, a random per-session token held in memory and printed ONCE to this terminal as a URL fragment.
// The token is never written to a file. Restarting invalidates it. Local-user trust only, not authentication of people.
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { registerWriteApi } from "./lib/write-api.mjs";
import { listFactories } from "./lib/workspace.mjs";

const USAGE = `Usage: npm run serve -- [--root <dir>] [--factory <id>] [--port <n>] [--write]
  --root     workspace folder that contains factories/ (default: ./.loom)
  --factory  factory id (default: the only factory found)
  --port     port on 127.0.0.1 (default: 4173; 0 picks a free one)
  --host     only 127.0.0.1 is accepted
  --write    turn on the local write API (create order and Context Pack, record cost, move state)`;

const out = (s) => process.stdout.write(`${s}\n`);
const bail = (s, code = 1) => {
  process.stderr.write(`${s}\n`);
  process.exit(code);
};

let root = resolve(".loom");
let factory;
let port = 4173;
let write = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const v = argv[i + 1];
  if (a === "--help" || a === "-h") bail(USAGE, 0);
  else if (a === "--write") write = true;
  else if (a === "--root" && v) {
    root = resolve(v);
    i++;
  }
  else if (a === "--factory" && v) {
    factory = v;
    i++;
  }
  else if (a === "--host" && v) {
    if (v !== "127.0.0.1") bail(`Refused: the server only listens on 127.0.0.1 (got ${v}). A write-enabled server is never exposed to the network.`);
    i++;
  } else if (a === "--port" && v) {
    port = Number(v);
    i++;
    if (!Number.isInteger(port) || port < 0 || port > 65535) bail(`Bad port: ${v}\n${USAGE}`);
  } else bail(`Unknown or incomplete argument: ${a}\n${USAGE}`);
}
const found = listFactories(root);
factory ??= found.length === 1 ? found[0] : undefined;
if (!factory || !found.includes(factory)) bail(`No factory to serve under ${root}/factories (found: ${found.join(", ") || "none"}). Pass --factory <id> or run loom init first.`);

const { DIST_SERVER } = await import("./lib/paths.mjs");
const { existsSync } = await import("node:fs");
const { buildServer } = existsSync(DIST_SERVER) ? await import(DIST_SERVER) : await import("../src/api/server.ts");
const { app } = buildServer({ root, factory });
const token = write ? randomBytes(32).toString("base64url") : null;
if (token) registerWriteApi(app, { root, factory, token });
const address = await app.listen({ host: "127.0.0.1", port });
if (token) {
  out(`WRITE MODE IS ON for factory ${factory}. Changes are written to files under ${root}/factories/${factory}/ (orders, context, audit).`);
  out("Open this address (the part after # is the session token; keep it private, it is not saved anywhere):");
  out(`${address}/ui/#token=${token}`);
} else {
  out(`Read-only server for factory ${factory}. No write API (start with --write to enable it).`);
  out(`${address}/ui/`);
}
