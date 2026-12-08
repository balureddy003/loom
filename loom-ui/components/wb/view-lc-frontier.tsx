"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWb } from "@/lib/wb/store";
import { baseline, nextConstraint, route, TIERS, totals, adoptionCheck, type Mode } from "@/lib/wb/frontier";
import { Head, LcNote, MockNote, Sect, Wrap } from "./lc-atoms";

const pct = (n: number) => `${(n * 100).toFixed(n >= 0.995 ? 0 : 1)}%`;
export function Frontier() {
  const { lc, act, can } = useWb(); const ap = can("evolve.approve").allow;
  const [mode, setMode] = useState<Mode>(lc.route.mode); const [floor, setFloor] = useState(lc.route.floor);
  const picks = useMemo(() => route(mode, floor), [mode, floor]);
  const t = useMemo(() => totals(picks), [picks]); const b = useMemo(() => baseline(), []);
  const nc = useMemo(() => nextConstraint(picks), [picks]); const block = useMemo(() => adoptionCheck(picks), [picks]);
  const saving = 1 - t.cost / b.cost; const live = lc.route.adopted;
  const tile = (l: string, v: string, s: string, bad?: boolean) => <div className={cn("rounded-lg border p-3", bad && "border-destructive/50")}><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-semibold tabular-nums">{v}</p><p className="text-[11px] text-muted-foreground">{s}</p></div>;
  return (
    <Wrap>
      <Head eyebrow="Cost frontier" title="Spend intelligence where outcomes vary and stakes are high" need="evolve.approve">Each kind of work is routed to the cheapest tier whose measured pass rate meets a target set by its stakes. Hard or high-stakes work stays on the frontier tier. Routine work moves down, and some of it needs no model at all.</Head>
      <LcNote />
      <div className="flex flex-wrap items-end gap-4 rounded-lg border p-3 text-sm">
        <label className="space-y-1"><span className="block text-xs text-muted-foreground">Routing mode</span>
          <select aria-label="Routing mode" value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="h-9 rounded-md border bg-background px-2">
            <option value="reliable">Reliable: cheapest tier that meets the target</option><option value="cheapest">Cheapest: ignore the target</option></select></label>
        <label className="space-y-1"><span className="block text-xs text-muted-foreground">Minimum pass rate: {Math.round(floor * 100)}% (raised for high stakes)</span>
          <input aria-label="Minimum pass rate" type="range" min={70} max={90} value={Math.round(floor * 100)} onChange={(e) => setFloor(Number(e.target.value) / 100)} className="w-56" /></label>
        <div className="flex gap-2"><Button size="sm" disabled={!ap} onClick={() => act.lc("fr.adopt", { mode, floor })}>Adopt this routing policy</Button>
          {live && <Button size="sm" variant="outline" disabled={!ap} onClick={() => act.lc("fr.rollback")}>Roll back to frontier-only</Button>}</div>
        {!ap && <span className="text-xs text-muted-foreground">Adopting needs the CTO role.</span>}
        <p className="w-full text-xs text-muted-foreground">Current policy: <b>{live ? `adopted (${lc.route.mode}, ${Math.round(lc.route.floor * 100)}%)` : "frontier-only baseline"}</b> in <span className="font-mono">{lc.version}</span>.{block && <span className="text-destructive"> This preview would be refused: {block}</span>}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="fr-tiles">
        {tile("Cost per month", `${Math.round(t.cost)}`, `units, vs ${Math.round(b.cost)} frontier-only (${saving >= 0 ? "-" : "+"}${Math.abs(Math.round(saving * 100))}%)`)}
        {tile("Pass rate", pct(t.reliability), `vs ${pct(b.reliability)} frontier-only`, t.reliability < b.reliability - 0.03)}
        {tile("Cost per verified outcome", t.perVerified.toFixed(2), `units, vs ${b.perVerified.toFixed(2)}`)}
        {tile("Expected failed runs", `${Math.round(t.failures)}`, `of ${picks.reduce((a, p) => a + p.task.volume, 0)} runs, vs ${Math.round(b.failures)}`)}
      </div>
      <Sect title="Routing by task">
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm" aria-label="Routing by task" data-testid="fr-table"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 font-medium">Work</th><th className="font-medium">Difficulty / stakes</th><th className="font-medium">Routed to</th><th className="font-medium">Pass / target</th><th className="font-medium">Cost per run</th><th className="font-medium">Gate</th></tr></thead>
          <tbody>{picks.map((p) => (
            <tr key={p.task.id} className="border-t align-top"><td className="py-2 pr-2">{p.task.name}<span className="block text-[11px] text-muted-foreground">{p.task.volume} runs a month, {p.task.n} eval runs</span></td>
              <td className="pr-2 text-xs tabular-nums">{p.task.difficulty.toFixed(1)} / {p.task.stakes.toFixed(2)}</td>
              <td className="pr-2"><span className={cn("rounded border px-1.5 py-px text-xs", p.tier === "frontier" ? "border-primary/50" : "border-success/50 text-success")}>{TIERS.find((x) => x.id === p.tier)!.label}</span><span className="block text-[11px] text-muted-foreground">{p.reason}</span></td>
              <td className={cn("pr-2 tabular-nums", !p.met && "text-destructive")}>{pct(p.res.pass)} / {pct(p.target)}</td>
              <td className="pr-2 tabular-nums">{p.res.cost.toFixed(2)} <span className="text-[11px] text-muted-foreground">(frontier {p.task.res.frontier!.cost.toFixed(2)})</span></td>
              <td className="text-xs">{p.review ? "Human review required" : "Automated gates"}</td></tr>))}</tbody></table></div>
      </Sect>
      <Sect title="Next constraint to tackle">
        <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="fr-next">
          <li>Largest remaining spend: <b>{nc.spend.name}</b> ({Math.round(nc.spend.share * 100)}% of routed cost). Better context or a tuned model here pays most.</li>
          {nc.gap ? <li>Furthest below its pass-rate target: <b>{nc.gap.name}</b> by {Math.round(nc.gap.short * 100)} points. Improve evals, tools or context before routing it down.</li> : <li>Every routed task meets its target.</li>}
        </ul>
      </Sect>
      <MockNote>The per-task pass rates and costs are scripted results of imagined eval runs, because no model was run or measured. The routing rule, targets, totals, adoption checks and the refusal are real. Prices are placeholder units.</MockNote>
    </Wrap>
  );
}
