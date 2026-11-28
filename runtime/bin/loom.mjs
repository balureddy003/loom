#!/usr/bin/env node
// loom — the pre-alpha command line. One command today: `loom validate <path>`.
// It is a thin front door over spec/validate.mjs, so there is one validator rather than two
// that drift. It lives in bin/ rather than src/ because the runtime source rules (eslint.config.js
// and runtime/test/safety.test.ts) forbid process and file-system APIs under src/: the HTTP server
// must stay read-only, and a command line is not the server.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const VALIDATOR = resolve(REPO_ROOT, "spec", "validate.mjs");

const USAGE = `Usage: loom validate <path>
       loom help

Validate every Loom schema and its embedded examples, then every factory, order
and ledger file under <path> (the --instances mode of spec/validate.mjs).

Examples:
  loom validate factories/loom-core     check this repository's factory
  loom validate .                       check everything under the current directory

Exit codes: 0 all valid, 1 validation failed, 2 bad usage.`;

const arg = process.argv.slice(2);
const command = arg[0];

function usage(stream, code) {
  stream.write(`${USAGE}\n`);
  process.exit(code);
}

function fail(message) {
  process.stderr.write(`loom: ${message}\nUsage: loom validate <path>\n`);
  process.exit(2);
}

if (command === undefined) usage(process.stderr, 2);
if (command === "help" || command === "--help" || command === "-h") usage(process.stdout, 0);
if (command !== "validate") fail(`unknown command "${command}". Run "loom help".`);

const target = arg[1];
if (target === undefined) fail("validate needs a path, for example: loom validate factories/loom-core");
if (arg.length > 2) fail(`validate takes one path, got ${arg.length - 1}.`);
if (!existsSync(VALIDATOR)) fail(`cannot find the validator at ${VALIDATOR}`);
if (!existsSync(target)) fail(`no such path: ${target}`);

const run = spawnSync(process.execPath, [VALIDATOR, "--instances", target], { stdio: "inherit" });
if (run.error) fail(`could not start the validator: ${run.error.message}`);
process.exit(run.status ?? 1);