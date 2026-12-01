#!/usr/bin/env node
// loom — the pre-alpha command line. Commands: `loom validate <path>`, `loom template validate|instantiate`.
// It is a thin front door over spec/validate.mjs, so there is one validator rather than two
// that drift. It lives in bin/ rather than src/ because the runtime source rules (eslint.config.js
// and runtime/test/safety.test.ts) forbid process and file-system APIs under src/: the HTTP server
// must stay read-only, and a command line is not the server.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Command, CommanderError } from "commander";
import { auditVerifyCmd } from "./lib/audit-cli.mjs";
import { initCmd, orderListCmd, orderNewCmd, orderShowCmd } from "./lib/workspace-cli.mjs";
import { harnessCheckCmd, resumeCmd, runCmd, stateCmd } from "./lib/engine-cli.mjs";
import { gateLintCmd, gateProveCmd } from "./lib/gate-hardening-cli.mjs";
import { evalRunCmd } from "./lib/eval-cli.mjs";
import { contextAblateCmd, contextCheckCmd, contextLintCmd } from "./lib/context-cli.mjs";
import { mcpCmd } from "./lib/mcp-cli.mjs";
import { receiptKeygenCmd, receiptListCmd, receiptShowCmd, receiptSignCmd, receiptVerifyCmd } from "./lib/receipt-cli.mjs";
import { DIST_SERVER, PKG_DIR, SPEC_DIR, TEMPLATES_DIR } from "./lib/paths.mjs";
import { instantiate, TemplateError, validateTemplate } from "./lib/template.mjs";

const VALIDATOR = resolve(SPEC_DIR, "validate.mjs");

const USAGE = `Usage: loom validate <path>
       loom template validate <template-dir>
       loom template instantiate <template> <target> [--param key=value]... [--allow-non-empty]
       loom init [dir] [--id <factory-id>] [--name <text>] [--owner <handle>] [--test-command <cmd>] [--template <name>] [--no-git]
       loom order new --title <t> --outcome <o> --gate <g>... --ceiling <n> --price <n> [--sla <hours>] [--warranty <days>] [--context <pack>]... [options]
       loom order list [--json]
       loom order show <id> [--json]
       loom audit verify [path]
       loom gates prove [--ref <ref>] [--held-out <dir>] [--keep] [--root <dir>] [--factory <id>]
       loom gates lint-diff --base <ref> [--diff-file <file>] [--json]
       loom context check [--now <date-time>] [--require-index] [--json]
       loom context lint --base <ref> [--diff-file <file>] [--json]
       loom context ablate [--pack <id>]... [--cases <file>] [--baseline <file>] [--json]
       loom eval run [--cases <file|dir>] [--baseline <file>] [--repeat <n>] [--update-baseline] [--policy <file>]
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
  loom harness check <action> <target> [--policy <file>]   exit 0 allow, 1 deny, 3 ask (Cedar)
  loom mcp [--root <dir>] [--factory <id>]   serve orders and cost to an MCP client over stdio (read-only)
  loom state ord_000001 ready           move an order (WIP and cost rules apply)
  loom receipt keygen --out ~/.loom/keys/receipt.pem
  loom receipt sign <statement> --key <key> --out <envelope>
  loom receipt verify <envelope> --trust factories/loom-core/trust/receipt-keys.yaml
  loom audit verify factories/loom-core  check every audit hash chain under a factory
  loom gates prove                     prove every gate rejects its seeded defect in a clean checkout
  loom gates lint-diff --base origin/main   reject removed assertions, new skips and snapshot updates
  loom eval run                         deterministic harness cases vs committed baseline (NDJSON)
  loom eval run --repeat 3              run each case three times; unstable cases fail
  loom eval run --update-baseline       rewrite the baseline explicitly (review the diff)
  loom run ord_000001 --executor claude-code   run a ready order with Claude Code (your own login) under the harness
  loom run ord_000001 --executor claude-code --sandbox   also ask for Claude Code's built-in Bash sandbox (opt-in)
  loom run ord_000001 [--executor stub|command]  stub agent (tests, demos) or any command-line agent
  loom resume ord_000001 --executor command --agent-cmd "<cmd>"   replay a killed run; needs the same executor
  loom serve [--root <dir>] [--port <n>] [--write]  the factory floor UI for this workspace
  loom template instantiate manual-lite ./my-factory --param id=my-factory

Exit codes: 0 all valid, 1 validation failed, 2 bad usage.`;


function fail(message) {
  process.stderr.write(`loom: ${message}\nUsage: loom validate <path>\n`);
  process.exit(2);
}

// Command line, parsed by commander (MIT). Handlers are thin: they call the libraries and print. Exit codes: 0 ok, 1 refused, 2 bad usage.
const collect = (v, acc) => [...acc, v];
const program = new Command("loom");
program.exitOverride().allowExcessArguments(false).helpOption(false).helpCommand(false);
program.configureOutput({ outputError: (str, write) => { if (!/^error: unknown command/.test(str)) write(`loom: ${str.replace(/^error: /, "")}`); } });
program.helpInformation = () => `${USAGE}\n`;
const exit = (code) => process.exit(code);

program.command("help").action(() => { process.stdout.write(`${USAGE}\n`); exit(0); });

program.command("validate").argument("[path...]").action((paths) => {
  if (paths.length === 0) fail("validate needs a path, for example: loom validate factories/loom-core");
  if (paths.length > 1) fail(`validate takes one path, got ${paths.length}.`);
  const [target] = paths;
  if (!existsSync(VALIDATOR)) fail(`cannot find the validator at ${VALIDATOR}`);
  if (!existsSync(target)) fail(`no such path: ${target}`);
  const run = spawnSync(process.execPath, [VALIDATOR, "--instances", target], { stdio: "inherit" });
  if (run.error) fail(`could not start the validator: ${run.error.message}`);
  exit(run.status ?? 1);
});

const tpl = program.command("template");
tpl.command("validate").argument("<dir>").action((dir) => {
  if (!existsSync(dir)) fail(`no such path: ${dir}`);
  const { problems } = validateTemplate(dir);
  for (const p of problems) process.stdout.write(`  FAIL ${p}\n`);
  process.stdout.write(problems.length ? `\nFAILED: ${problems.length} problem(s)\n` : "OK\n");
  exit(problems.length ? 1 : 0);
});
tpl.command("instantiate").argument("<template>").argument("<target>").option("--param <kv>", "key=value (repeatable)", collect, []).option("--allow-non-empty").action((template, target, opts) => {
  const params = Object.create(null);
  for (const kv of opts.param) {
    const eq = kv.indexOf("=");
    if (eq < 1) fail("--param needs key=value");
    const key = kv.slice(0, eq);
    if (key in params) fail(`--param ${key} given twice`);
    params[key] = kv.slice(eq + 1);
  }
  const byName = /^[a-z][a-z0-9-]*$/.test(template) ? resolve(TEMPLATES_DIR, template) : null;
  const templateDir = byName && existsSync(byName) ? byName : template;
  if (!existsSync(templateDir)) fail(`no such template: ${template}`);
  try {
    const written = instantiate({ templateDir, target, params: { ...params }, allowNonEmpty: Boolean(opts.allowNonEmpty) });
    for (const f of written) process.stdout.write(`  wrote ${f}\n`);
    process.stdout.write(`\n${written.length} file(s) written to ${target}. Next: loom validate ${target}\n`);
    exit(0);
  } catch (e) {
    if (!(e instanceof TemplateError)) throw e;
    for (const p of e.problems) process.stderr.write(`loom: ${p}\n`);
    process.stderr.write("loom: nothing was written.\n");
    exit(1);
  }
});

const common = (c) => c.option("--root <dir>").option("--factory <id>");
program.command("init").argument("[dir]").option("--id <id>").option("--name <text>").option("--owner <handle>").option("--test-command <cmd>", "exit gate for loom run (default: npm test)").option("--template <name>").option("--no-git", "do not write .gitignore or create a repository").action((dir, o) => exit(initCmd(dir, o)));
const ord = program.command("order");
common(ord.command("new")).option("--title <t>").option("--outcome <o>").option("--gate <g>", "acceptance gate (repeatable)", collect, []).option("--ceiling <n>").option("--price <n>").option("--currency <c>").option("--depends-on <id>", "repeatable", collect, []).option("--catalog-item <i>").option("--loop <l>").option("--sla <hours>", "maximum cycle time in hours").option("--warranty <days>", "warranty length in days").option("--remedy <r>", "rework, refund or credit (default rework when --warranty is set)").option("--context <pack[@version]>", "context pack the order may use (repeatable; version defaults to the pack's own)", collect, []).action((o) => exit(orderNewCmd(o)));
common(ord.command("list")).option("--json").action((o) => exit(orderListCmd(o)));
common(ord.command("show")).argument("<id>").option("--json").action((id, o) => exit(orderShowCmd(id, o)));
common(program.command("state")).argument("<id>").argument("<to>").option("--override-reason <text>").option("--by <name>", "who accepts (recorded in the receipt; self-declared)").option("--receipt-key <file>", "Ed25519 private key outside the repo; signs the receipt").option("--model <name>", "model recorded in the receipt tooling block").action((id, to, o) => exit(stateCmd(id, to, o)));
const receipt = program.command("receipt");
receipt.command("keygen").requiredOption("--out <file>").option("--repo <dir>", "repository root the key must stay outside of", process.cwd()).option("--owner <name>", "trust-entry owner", "maintainer").option("--json").action((o) => exit(receiptKeygenCmd(o)));
receipt.command("sign").argument("<statement>").requiredOption("--key <file>").requiredOption("--out <file>").option("--json").action((statement, o) => exit(receiptSignCmd(statement, o)));
receipt.command("verify").argument("<receipt>").requiredOption("--trust <file>").option("--repo <dir>", "repository root", process.cwd()).option("--audit <file>").option("--checkpoint <file>").option("--json").action((r, o) => exit(receiptVerifyCmd(r, o)));
receipt.command("list").argument("[path]").option("--root <dir>", "workspace root when no path is given", "./.loom").option("--json").action((path, o) => exit(receiptListCmd(path, o)));
receipt.command("show").argument("<path>").option("--json").action((path, o) => exit(receiptShowCmd(path, o)));
program.command("audit").command("verify").argument("[path]").action((path) => exit(auditVerifyCmd(path)));
const gates = program.command("gates");
common(gates.command("prove")).option("--ref <ref>", "clean checkout ref", "HEAD").option("--held-out <dir>", "case directory outside the repo").option("--keep", "keep the clean checkout and print its path").action(async (o) => exit(await gateProveCmd(o)));
common(gates.command("lint-diff")).option("--base <ref>", "git diff base").option("--diff-file <file>", "read a saved diff instead of git").option("--json").action((o) => exit(gateLintCmd(o)));
const context = program.command("context");
common(context.command("check")).option("--now <date-time>", "check against this time instead of now").option("--require-index", "fail when context/index.yaml is missing").option("--json").action((o) => exit(contextCheckCmd(o)));
common(context.command("lint")).option("--base <ref>", "git diff base", "origin/main").option("--diff-file <file>", "read a saved diff instead of git").option("--json").action((o) => exit(contextLintCmd(o)));
common(context.command("ablate")).option("--pack <id>", "pack to ablate (repeatable; default all)", collect, []).option("--cases <path>", "YAML case file").option("--baseline <file>", "NDJSON baseline").option("--json").action(async (o) => exit(await contextAblateCmd(o)));
const evaluation = program.command("eval");
common(evaluation.command("run")).option("--cases <path>", "YAML case file or directory").option("--baseline <file>", "NDJSON baseline").option("--repeat <n>", "runs per case (1-10)", "2").option("--update-baseline", "write the baseline explicitly").option("--policy <file>", "override the policy for every Cedar case").action(async (o) => exit(await evalRunCmd(o)));
common(program.command("run")).argument("<id>").option("--executor <kind>").option("--agent-cmd <cmd>").option("--accept-on <n>").option("--harness [file]", "check reported actions against the harness policy").option("--sandbox", "opt in to Claude Code's built-in Bash sandbox (claude-code only)").action(async (id, o) => exit(await runCmd(id, o)));
common(program.command("resume")).argument("<id>").option("--executor <kind>").option("--agent-cmd <cmd>").option("--accept-on <n>").option("--harness [file]", "check reported actions against the harness policy").option("--sandbox", "opt in to Claude Code's built-in Bash sandbox (claude-code only)").action(async (id, o) => exit(await resumeCmd(id, o)));

common(program.command("harness").command("check")).argument("<action>").argument("<target>").option("--policy <file>").action((a, t, o) => exit(harnessCheckCmd(a, t, o)));
program.command("serve").option("--root <dir>").option("--factory <id>").option("--port <n>").option("--write").action((o) => {
  const runtimeDir = PKG_DIR;
  const packaged = existsSync(DIST_SERVER);
  const forward = ["--root", resolve(o.root ?? ".loom"), ...(o.factory ? ["--factory", o.factory] : []), ...(o.port ? ["--port", o.port] : []), ...(o.write ? ["--write"] : [])];
  const build = packaged ? { status: 0 } : spawnSync("npm", ["run", "build:web", "--silent"], { cwd: runtimeDir, stdio: "inherit" });
  if (build.status !== 0) fail("could not build the web interface (npm run build:web in runtime/). Installed from npm, the floor is prebuilt, so this means the package is incomplete (reinstall it). From a clone, run npm install in runtime/ first.");
  const r = spawnSync(process.execPath, [...(packaged ? [] : ["--import", "tsx"]), resolve(runtimeDir, "bin", "serve.mjs"), ...forward], { cwd: runtimeDir, stdio: "inherit" });
  exit(r.status ?? 1);
});
common(program.command("mcp")).action(async (o) => exit(await mcpCmd(o)));

const enableHelp = (c) => { c.helpOption("-h, --help", "show help"); c.commands.forEach(enableHelp); };
program.commands.forEach(enableHelp);

const argv = process.argv.slice(2);
if (argv.length === 0) { process.stderr.write(`${USAGE}\n`); exit(2); }
if (argv[0] === "--help" || argv[0] === "-h") { process.stdout.write(`${USAGE}\n`); exit(0); }
try {
  await program.parseAsync(process.argv);
} catch (e) {
  if (!(e instanceof CommanderError)) throw e;
  if (e.code === "commander.helpDisplayed" || e.code === "commander.help") exit(argv.includes("--help") || argv.includes("-h") ? 0 : 2); // a command with subcommands and none given is a usage error
  if (e.code === "commander.unknownCommand") fail(`unknown command "${argv[0]}". Run "loom help".`);
  if (e.code === "commander.excessArguments" || e.code === "commander.missingArgument" || e.code === "commander.unknownOption" || e.code === "commander.optionMissingArgument") {
    process.stderr.write(`Run "loom help".\n`);
    exit(2);
  }
  exit(2);
}
