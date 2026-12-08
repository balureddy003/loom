"use client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/loom/page-header";
import { Stat } from "@/components/loom/stat";
import { TodayNote } from "@/components/loom/today-note";
import { useLoom } from "@/lib/store";

export default function OperationsPage() {
  const { s } = useLoom();
  const evidence = s.work.flatMap((w) => w.evidence).filter((e) => e.source === "independent");
  const passRate = evidence.length ? Math.round((evidence.filter((e) => e.status === "pass").length / evidence.length) * 100) : null;
  const humanActs = s.audit.filter((e) => e.kind === "human").length;
  const agentActs = s.audit.filter((e) => e.kind === "agent").length;
  const accepted = s.work.filter((w) => w.stage === "accepted");
  const spend = s.work.reduce((n, w) => n + w.spent, 0);
  const blocked = s.scenarios.filter((x) => x.result === "fail").length;
  return (
    <>
      <PageHeader title="Operations" description="Two kinds of signal: the deployed software, and the factory itself." />
      <TodayNote level="none">Loom has no deployment or runtime telemetry. Factory signals below are computed from this session&apos;s events only. Software signals are shown as unknown, not healthy.</TodayNote>
      <Card>
        <CardHeader><CardTitle>Software signals</CardTitle><CardDescription>Availability, latency, errors, incidents, security events, deployment health.</CardDescription></CardHeader>
        <CardContent><div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Unknown. No runtime telemetry is connected and no deployment capability is commissioned. This is not the same as healthy.</div></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Factory signals</CardTitle><CardDescription>Observed in this session. Never used to rank agents by activity.</CardDescription></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            <Stat label="Verification pass rate" value={passRate === null ? "No data" : `${passRate}%`} sub="Independent checks only" />
            <Stat label="Human actions" value={humanActs} sub={`${agentActs} agent steps recorded`} />
            <Stat label="Cost per accepted change" value={accepted.length ? `${(accepted.reduce((n, w) => n + w.spent, 0) / accepted.length).toFixed(1)} units` : "No data"} sub={`${spend.toFixed(1)} units spent in total`} />
            <Stat label="Blocked actions seen" value={blocked} sub="Commissioning scenario failures" />
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
