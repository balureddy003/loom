import { execaSync } from "execa";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GATE_PROTECTED_PATHS } from "./protected-snapshot.mjs";
import { formatProof, lintGateDiff, proveGates } from "./gate-hardening.mjs";

function fail(message) { process.stderr.write(`loom: ${message}\n`); return 2; }

export async function gateProveCmd(options = {}) {
  const root = resolve(options.root ?? process.cwd());
  const factoryId = options.factory ?? "loom-core";
  const heldOut = options.heldOut ? resolve(options.heldOut) : null;
  try {
    const proof = await proveGates({ root, factoryId, ref: options.ref ?? "HEAD", heldOut, keep: Boolean(options.keep) });
    process.stdout.write(`${formatProof(proof)}\n`);
    return proof.ok ? 0 : 1;
  } catch (error) {
    return fail(error.message);
  }
}

export function gateLintCmd(options = {}) {
  let diff;
  if (options.diffFile) {
    try { diff = readFileSync(resolve(options.diffFile), "utf8"); }
    catch (error) { return fail(`cannot read --diff-file: ${error.message}`); }
  } else {
    const base = options.base;
    if (!base) return fail("lint-diff needs --base <ref> or --diff-file <file>");
    const result = execaSync("git", ["diff", "--unified=0", base], { reject: false, cwd: process.cwd() });
    if (result.exitCode !== 0) return fail(`git diff ${base} failed: ${result.stderr}`);
    diff = result.stdout;
  }
  const verdict = lintGateDiff(diff, { protectedPaths: GATE_PROTECTED_PATHS });
  if (options.json) process.stdout.write(`${JSON.stringify(verdict, null, 2)}\n`);
  else if (!verdict.ok) {
    for (const finding of verdict.findings) process.stdout.write(`FAIL ${finding.kind}: ${finding.message}\n`);
    process.stdout.write(`FAILED: ${verdict.findings.length} weakening finding(s)\n`);
  } else process.stdout.write("OK: no removed assertions, new skip/only markers, snapshot updates or protected gate edits\n");
  return verdict.ok ? 0 : 1;
}
