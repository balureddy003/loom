// Thin CLI for the deterministic eval runner. All output is NDJSON; the verdict is the exit code.
import { runEval } from "./eval-runner.mjs";

export async function evalRunCmd(options = {}) {
  const repeat = Number(options.repeat ?? 2);
  try {
    const result = await runEval({
      root: options.root,
      casesPath: options.cases,
      baselinePath: options.baseline,
      repeat,
      updateBaseline: options.updateBaseline === true,
      policy: options.policy,
    });
    for (const line of result.lines) process.stdout.write(`${JSON.stringify(line)}\n`);
    for (const failure of result.failures) process.stderr.write(`loom eval: ${failure}\n`);
    return result.ok ? 0 : 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`loom eval: ${message}\n`);
    return 2;
  }
}
