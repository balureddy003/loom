"use client";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/loom/empty-state";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { useLoom } from "@/lib/store";

export default function EconomicsPage() {
  const { s } = useLoom();
  const rows = s.work.filter((w) => w.plan);
  const done = rows.filter((w) => w.actual);
  return (
    <>
      <PageHeader title="Economics" description="Estimates against actuals, across human effort, agent spend, verification and rework. Accepted outcomes, not activity." />
      <TodayNote level="partial">Per-order cost events, ceilings and actuals exist. Comparing estimate with actual, and calibrating from it, is done by hand in a PR today. Human-effort figures here are illustrative.</TodayNote>
      {rows.length === 0 ? <EmptyState icon={BarChart3} title="Nothing to compare yet">Approve a plan to record an estimate. Accepting the change records the actuals.</EmptyState> : (
        <Card>
          <CardHeader><CardTitle>Estimate and actual</CardTitle><CardDescription>Ranges, with what actually happened once accepted. Units are about one US dollar of API spend each.</CardDescription></CardHeader>
          <CardContent className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Work item</th><th className="py-2 pr-3 font-medium">Human days</th><th className="py-2 pr-3 font-medium">Agent units</th><th className="py-2 pr-3 font-medium">Ceiling</th><th className="py-2 font-medium">Actual</th></tr></thead>
              <tbody>{rows.map((w) => (
                <tr key={w.id} className="border-t"><td className="py-2 pr-3">#{w.id} {w.title}</td>
                  <td className="py-2 pr-3 font-mono">{w.plan!.humanDays[0]} to {w.plan!.humanDays[1]}</td><td className="py-2 pr-3 font-mono">{w.plan!.agentUnits[0]} to {w.plan!.agentUnits[1]}</td><td className="py-2 pr-3 font-mono">{w.plan!.ceiling}</td>
                  <td className="py-2 font-mono">{w.actual ? `${w.actual.humanDays} d · ${w.actual.agentUnits.toFixed(1)} u · ${w.actual.loops} loops` : <span className="text-muted-foreground">Not accepted yet</span>}</td></tr>))}</tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {done.length > 0 && (
        <Card>
          <CardHeader><CardTitle>What the factory learns</CardTitle><CardDescription>Calibration is proposed, never applied silently.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {done.map((w) => <p key={w.id}>#{w.id}: agent spend {w.actual!.agentUnits.toFixed(1)} units against a {w.plan!.agentUnits[0]} to {w.plan!.agentUnits[1]} range, and {w.actual!.loops} loops. One repair loop was needed because a contract test was missing.</p>)}
            <p className="text-muted-foreground">With one accepted change this is a single data point. The next plan narrows its range slightly and says so in its confidence line. A person approves any change to estimates or ceilings.</p>
          </CardContent>
        </Card>
      )}
    </>
  );
}
