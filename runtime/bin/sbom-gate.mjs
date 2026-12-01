#!/usr/bin/env node
// SBOM gate wrapper. Syft (an external, version-pinned tool) builds the SBOM; this script only runs it and refuses a missing, malformed or empty
// result. It catalogs nothing itself. Usage: node runtime/bin/sbom-gate.mjs [--syft <bin>] [--out <file>] [--source <dir>]
import { execa } from "execa";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback; };
const syft = option("--syft", "syft");
const out = option("--out", null);
const source = option("--source", ".");

/** Judge a CycloneDX JSON document. Returns a list of problems; an empty list means the SBOM is usable. */
export function sbomProblems(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (error) { return [`SBOM is not JSON: ${error.message}`]; }
  const problems = [];
  if (doc?.bomFormat !== "CycloneDX") problems.push("bomFormat is not CycloneDX");
  if (typeof doc?.specVersion !== "string") problems.push("specVersion is missing");
  if (!Array.isArray(doc?.components) || doc.components.length === 0) problems.push("SBOM lists no components");
  return problems;
}

async function main() {
  const run = await execa(syft, [`dir:${source}`, "-o", "cyclonedx-json", "--quiet"], { reject: false, shell: false, timeout: 300_000 });
  if (run.code === "ENOENT") { process.stderr.write(`sbom: ${syft} is not installed\n`); return 1; }
  if (run.exitCode !== 0) { process.stderr.write(`sbom: syft exited ${run.exitCode}: ${(run.stderr || "").trim().slice(0, 240)}\n`); return 1; }
  const problems = sbomProblems(run.stdout);
  if (problems.length) { process.stderr.write(`sbom: ${problems.join("; ")}\n`); return 1; }
  if (out) { const file = resolve(out); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, run.stdout); }
  process.stdout.write(`sbom: ok, ${JSON.parse(run.stdout).components.length} component(s)\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(await main());
