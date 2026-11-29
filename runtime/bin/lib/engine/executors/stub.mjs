// Deterministic stand-in agent for tests and demos. Rejects in critique until `acceptOn`, costs a fixed amount per phase.
export function stubExecutor({ acceptOn = 2, unitsPerPhase = 0.5 } = {}) {
  const fn = async ({ phase, iteration }) => ({
    summary: `stub ${phase.name} (iteration ${iteration})`,
    costUnits: unitsPerPhase,
    verdict: phase.name === "critique" ? (iteration >= acceptOn ? "accept" : "reject") : undefined,
  });
  fn.label = "stub";
  return fn;
}
