/* Cost-to-outcome frontier: route work by difficulty and stakes.
   REAL: the routing rule, targets, totals, adoption checks. SCRIPTED: the per-task eval results below (no model was run). */
export type Tier = "rules" | "small" | "mid" | "frontier";
export const TIERS: { id: Tier; label: string; note: string }[] = [
  { id: "rules", label: "Rules", note: "Deterministic software, no model" },
  { id: "small", label: "Small model", note: "Routine, bounded work" },
  { id: "mid", label: "Mid model", note: "General engineering work" },
  { id: "frontier", label: "Frontier model", note: "Hard or high-stakes work" },
];
export interface Result { pass: number; cost: number } // pass rate over n eval runs, cost units per run
export interface RTask { id: string; name: string; difficulty: number; stakes: number; volume: number; n: number; res: Partial<Record<Tier, Result>> }
const R = (pass: number, cost: number): Result => ({ pass, cost });
export const RTASKS: RTask[] = [
  { id: "t1", name: "Lint and format fixes", difficulty: 0.2, stakes: 0.1, volume: 120, n: 40, res: { rules: R(0.99, 0.02), small: R(0.97, 0.1), mid: R(0.98, 0.4), frontier: R(0.99, 1.6) } },
  { id: "t2", name: "Documentation freshness check", difficulty: 0.3, stakes: 0.2, volume: 80, n: 40, res: { rules: R(0.9, 0.02), small: R(0.92, 0.1), mid: R(0.94, 0.4), frontier: R(0.95, 1.6) } },
  { id: "t3", name: "Changelog entry draft", difficulty: 0.2, stakes: 0.2, volume: 40, n: 30, res: { small: R(0.93, 0.1), mid: R(0.95, 0.4), frontier: R(0.96, 1.6) } },
  { id: "t4", name: "Test generation, pure functions", difficulty: 0.4, stakes: 0.3, volume: 60, n: 30, res: { small: R(0.78, 0.15), mid: R(0.91, 0.5), frontier: R(0.95, 2.0) } },
  { id: "t5", name: "Dependency bump with fixes", difficulty: 0.5, stakes: 0.4, volume: 30, n: 20, res: { small: R(0.55, 0.2), mid: R(0.82, 0.7), frontier: R(0.93, 2.4) } },
  { id: "t6", name: "API contract change", difficulty: 0.7, stakes: 0.8, volume: 15, n: 20, res: { small: R(0.4, 0.3), mid: R(0.7, 1.0), frontier: R(0.9, 3.5) } },
  { id: "t7", name: "Incident diagnosis", difficulty: 0.8, stakes: 0.7, volume: 6, n: 20, res: { small: R(0.3, 0.3), mid: R(0.62, 1.2), frontier: R(0.84, 4.5) } },
  { id: "t8", name: "Billing logic migration (Heritage)", difficulty: 0.9, stakes: 0.95, volume: 4, n: 20, res: { mid: R(0.55, 1.4), frontier: R(0.86, 6.0) } },
];
export type Mode = "reliable" | "cheapest";
export interface RouteState { mode: Mode; floor: number; adopted: boolean; was: { mode: Mode; floor: number } | null }
export const INITIAL_ROUTE: RouteState = { mode: "reliable", floor: 0.8, adopted: false, was: null };
export const targetFor = (t: RTask, floor: number) => Math.min(0.95, floor + 0.15 * t.stakes);
const perVerified = (r: Result) => r.cost / r.pass;
export interface Pick { task: RTask; tier: Tier; res: Result; target: number; met: boolean; review: boolean; reason: string }
export function route(mode: Mode, floor: number): Pick[] {
  return RTASKS.map((t) => {
    const target = targetFor(t, floor);
    const opts = (Object.entries(t.res) as [Tier, Result][]);
    const review = t.stakes >= 0.8;
    if (mode === "cheapest") {
      const [tier, res] = opts.reduce((a, b) => (perVerified(b[1]) < perVerified(a[1]) ? b : a));
      return { task: t, tier, res, target, met: res.pass >= target, review, reason: "Lowest cost per verified outcome, reliability ignored" };
    }
    const fit = opts.filter(([, r]) => r.pass >= target);
    if (fit.length) { const [tier, res] = fit.reduce((a, b) => (perVerified(b[1]) < perVerified(a[1]) ? b : a)); return { task: t, tier, res, target, met: true, review, reason: `Cheapest tier at or above ${Math.round(target * 100)}% pass rate` }; }
    const res = t.res.frontier!; return { task: t, tier: "frontier", res, target, met: res.pass >= target, review: true, reason: "No tier reaches the target: frontier with human review" };
  });
}
export interface Totals { cost: number; reliability: number; perVerified: number; failures: number }
export function totals(picks: { task: RTask; res: Result }[]): Totals {
  const runs = picks.reduce((a, p) => a + p.task.volume, 0);
  const cost = picks.reduce((a, p) => a + p.task.volume * p.res.cost, 0);
  const good = picks.reduce((a, p) => a + p.task.volume * p.res.pass, 0);
  return { cost, reliability: good / runs, perVerified: cost / good, failures: runs - good };
}
export const baseline = (): Totals => totals(RTASKS.map((t) => ({ task: t, res: t.res.frontier! })));
/** Adoption rules: no silent reliability regression on high-stakes work or overall. */
export function adoptionCheck(picks: Pick[]): string | null {
  const bad = picks.find((p) => p.task.stakes >= 0.7 && p.res.pass < p.task.res.frontier!.pass - 0.05);
  if (bad) return `“${bad.task.name}” is high-stakes and would drop from ${Math.round(bad.task.res.frontier!.pass * 100)}% to ${Math.round(bad.res.pass * 100)}% pass rate on the ${bad.tier} tier.`;
  const t = totals(picks), b = baseline();
  if (t.reliability < b.reliability - 0.03) return `Overall pass rate would fall from ${(b.reliability * 100).toFixed(1)}% to ${(t.reliability * 100).toFixed(1)}%.`;
  return null;
}
/** Which constraint to tackle next, from the routed plan. */
export function nextConstraint(picks: Pick[]) {
  const spend = picks.map((p) => ({ p, s: p.task.volume * p.res.cost })).sort((a, b) => b.s - a.s)[0];
  const gap = picks.filter((p) => !p.met).sort((a, b) => b.target - b.res.pass - (a.target - a.res.pass))[0];
  const total = picks.reduce((a, p) => a + p.task.volume * p.res.cost, 0);
  return { spend: { name: spend.p.task.name, share: spend.s / total }, gap: gap ? { name: gap.task.name, short: gap.target - gap.res.pass } : null };
}
