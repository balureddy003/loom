// Thin printers for `loom context ...`. All logic is in context.mjs; no command writes a pack.
import { ContextError } from "./context-pack.mjs";
import { ablateContext, checkContext, lintContext } from "./context.mjs";

function printError(error, out, err) {
  const code = error instanceof ContextError && error.code === "usage" ? 2 : 1;
  if (error instanceof ContextError) for (const problem of error.problems) err.write(`loom: ${problem}\n`);
  else err.write(`loom: ${error.message}\n`);
  return code;
}

export function contextCheckCmd(o, out = process.stdout, err = process.stderr) {
  try {
    const report = checkContext({ root: o.root, factory: o.factory, now: o.now, requireIndex: Boolean(o.requireIndex) });
    if (o.json) out.write(`${JSON.stringify(report, null, 2)}\n`);
    else {
      out.write(`context: ${report.packs.length} pack(s), ${report.problems.length} problem(s), ${report.warnings.length} warning(s)\n`);
      for (const warning of report.warnings) out.write(`  warning: ${warning}\n`);
      for (const problem of report.problems) out.write(`  FAIL ${problem}\n`);
      for (const pack of report.packs) out.write(`  ${pack.id}@${pack.version}  ${pack.dueSource ?? "?"} ${pack.due ?? "no due date"}  ${pack.file}\n`);
    }
    return report.ok ? 0 : 1;
  } catch (error) { return printError(error, out, err); }
}

export function contextLintCmd(o, out = process.stdout, err = process.stderr) {
  try {
    const report = lintContext({ root: o.root, factory: o.factory, base: o.base, diffFile: o.diffFile });
    if (o.json) out.write(`${JSON.stringify(report, null, 2)}\n`);
    else {
      out.write(`context lint: ${report.changed.length} changed pack(s), ${report.problems.length} problem(s), ${report.warnings.length} warning(s)\n`);
      for (const warning of report.warnings) out.write(`  warning: ${warning}\n`);
      for (const problem of report.problems) out.write(`  FAIL ${problem}\n`);
    }
    return report.ok ? 0 : 1;
  } catch (error) { return printError(error, out, err); }
}

export async function contextAblateCmd(o, out = process.stdout, err = process.stderr) {
  try {
    const report = await ablateContext({ root: o.root, factory: o.factory, casesPath: o.cases, baselinePath: o.baseline, packIds: o.pack });
    if (o.json) out.write(`${JSON.stringify(report, null, 2)}\n`);
    else if (!report.measured) out.write(`context ablate: ${report.status} (${report.reason})\n`);
    else {
      out.write(`context ablate: ${report.status}; ${report.summary.effect} effect, ${report.summary.inert} inert, ${report.summary.error} error\n`);
      for (const pack of report.packs) for (const line of pack.lines) out.write(`  ${line.status.padEnd(6)} ${pack.id}:${line.line}  ${line.text}\n`);
    }
    return 0;
  } catch (error) { return printError(error, out, err); }
}