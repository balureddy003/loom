#!/usr/bin/env node
// loom — the pre-alpha command line. Commands: `loom validate <path>`, `loom template validate|instantiate`.
// It is a thin front door over spec/validate.mjs, so there is one validator rather than two
// that drift. It lives in bin/ rather than src/ because the runtime source rules (eslint.config.js
// and runtime/test/safety.test.ts) forbid process and file-system APIs under src/: the HTTP server
// must stay read-only, and a command line is not the server.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInit, runOrder } from "./lib/workspace-cli.mjs";
import { runEngineCommand } from "./lib/engine-cli.mjs";
import { instantiate, TemplateError, validateTemplate } from "./lib/template.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const VALIDATOR = resolve(REPO_ROOT, "spec", "validate.mjs");

const TEMPLATES_DIR = resolve(REPO_ROOT, "factories", "templates");

const USAGE = `Usage: loom validate <path>
       loom template validate <template-dir>
       loom template instantiate <template> <target> [--param key=value]... [--allow-non-empty]
       loom init [dir] [--id <factory-id>] [--name <text>] [--template <name>]
       loom order new --title <t> --outcome <o> --gate <g>... --ceiling <n> --price <n> [options]
       loom order list [--json]
       loom order show <id> [--json]
       loom help

Validate every Loom schema and its embedded examples, then every factory, order
and ledger file under <path> (the --instances mode of spec/validate.mjs).

A template is a folder with a template.yaml manifest and a files/ folder. <template> is a name under
factories/templates/ or a path. Instantiate writes only new files inside <target>, never overwrites,
and refuses a non-empty <target> unless --allow-non-empty is given.

init writes <dir>/.loom/factories/<id>/ from the manual-lite template and refuses an existing .loom. The order commands
read and write <root>/factories/<id>/orders (--root defaults to ./.loom; --factory to the only factory found), never
overwrite, and write nothing when the input is invalid.

Examples:
  loom validate factories/loom-core     check this repository's factory
  loom validate .                       check everything under the current directory
  loom template validate factories/templates/manual-lite
  loom init ./my-project --id my-factory
  loom order new --title "Add login" --outcome "Users can sign in" --gate "tests pass" --ceiling 5 --price 8
  loom order list
  loom order show ord_000001
  loom state ord_000001 ready           move an order (WIP and cost rules apply)
  loom run ord_000001 [--executor stub] run a ready order through its loop (SPIKE: stub agent only)
  loom template instantiate manual-lite ./my-factory --param id=my-factory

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

function runTemplate(rest) {
  const sub = rest[0];
  if (sub === "validate") {
    if (rest.length !== 2) fail("template validate takes one folder, for example: loom template validate factories/templates/manual-lite");
    if (!existsSync(rest[1])) fail(`no such path: ${rest[1]}`);
    const { problems } = validateTemplate(rest[1]);
    for (const p of problems) process.stdout.write(`  FAIL ${p}\n`);
    process.stdout.write(problems.length ? `\nFAILED: ${problems.length} problem(s)\n` : "OK\n");
    process.exit(problems.length ? 1 : 0);
  }
  if (sub !== "instantiate") fail(`template needs a subcommand: validate or instantiate. Got ${sub === undefined ? "none" : `"${sub}"`}.`);
  const positional = [];
  const params = Object.create(null);
  let allowNonEmpty = false;
  for (let i = 1; i < rest.length; i++) {
    let a = rest[i];
    if (a === "--allow-non-empty") allowNonEmpty = true;
    else if (a === "--param" || a.startsWith("--param=")) {
      if (a === "--param") a = rest[++i];
      else a = a.slice("--param=".length);
      const eq = typeof a === "string" ? a.indexOf("=") : -1;
      if (eq < 1) fail("--param needs key=value");
      const key = a.slice(0, eq);
      if (key in params) fail(`--param ${key} given twice`);
      params[key] = a.slice(eq + 1);
    } else if (a.startsWith("--")) fail(`unknown option ${a}`);
    else positional.push(a);
  }
  if (positional.length !== 2) fail("template instantiate needs <template> and <target>, for example: loom template instantiate manual-lite ./my-factory --param id=my-factory");
  const [template, target] = positional;
  const byName = /^[a-z][a-z0-9-]*$/.test(template) ? resolve(TEMPLATES_DIR, template) : null;
  const templateDir = byName && existsSync(byName) ? byName : template;
  if (!existsSync(templateDir)) fail(`no such template: ${template}`);
  try {
    const written = instantiate({ templateDir, target, params: { ...params }, allowNonEmpty });
    for (const f of written) process.stdout.write(`  wrote ${f}\n`);
    process.stdout.write(`\n${written.length} file(s) written to ${target}. Next: loom validate ${target}\n`);
    process.exit(0);
  } catch (e) {
    if (!(e instanceof TemplateError)) throw e;
    for (const p of e.problems) process.stderr.write(`loom: ${p}\n`);
    process.stderr.write("loom: nothing was written.\n");
    process.exit(1);
  }
}

if (command === undefined) usage(process.stderr, 2);
if (command === "help" || command === "--help" || command === "-h") usage(process.stdout, 0);
if (command === "template") runTemplate(arg.slice(1));
if (command === "init") process.exit(runInit(arg.slice(1)));
if (command === "order") process.exit(runOrder(arg.slice(1)));
if (command === "run" || command === "state") process.exit(await runEngineCommand(command, arg.slice(1)));
if (command !== "validate") fail(`unknown command "${command}". Run "loom help".`);

const target = arg[1];
if (target === undefined) fail("validate needs a path, for example: loom validate factories/loom-core");
if (arg.length > 2) fail(`validate takes one path, got ${arg.length - 1}.`);
if (!existsSync(VALIDATOR)) fail(`cannot find the validator at ${VALIDATOR}`);
if (!existsSync(target)) fail(`no such path: ${target}`);

const run = spawnSync(process.execPath, [VALIDATOR, "--instances", target], { stdio: "inherit" });
if (run.error) fail(`could not start the validator: ${run.error.message}`);
process.exit(run.status ?? 1);