"use client";
import Link from "next/link";
import { ShieldQuestion } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/loom/empty-state";
import { EvidenceList } from "@/components/loom/evidence-list";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { WorkStageBadge } from "@/components/loom/work-stage-badge";
import { useLoom } from "@/lib/store";

export default function QualityPage() {
  const { s } = useLoom();
  const withEv = s.work.filter((w) => w.evidence.length);
  const gaps = [
    ...(s.facts.some((f) => f.id === "f8") ? ["No contract tests for customer-events (observed)"] : []),
    ...(s.facts.some((f) => f.id === "f7") ? ["12 of 148 unit tests are flaky (observed)"] : []),
    ...(s.facts.some((f) => f.id === "f9") ? ["payment-sdk 2.x past end of support (observed)"] : []),
  ];
  return (
    <>
      <PageHeader title="Quality" description="What proves a change is safe enough to accept, and what evidence is still missing." />
      <TodayNote level="partial">Gates, an inspector verdict and per-order evidence exist. There is no estate-level quality view, behavioural comparison or security scan integration.</TodayNote>
      <Card>
        <CardHeader><CardTitle>Known quality gaps</CardTitle><CardDescription>From discovery. Each should become a foundation, a gate or an accepted risk.</CardDescription></CardHeader>
        <CardContent>{gaps.length ? <ul className="list-disc pl-5 text-sm">{gaps.map((g) => <li key={g}>{g}</li>)}</ul> : <p className="text-sm text-muted-foreground">Unknown. Quality is not assessed until discovery runs, and unknown is not the same as clean. <Link className="text-link underline-offset-4 hover:underline" href="/factory/setup">Run discovery</Link></p>}</CardContent>
      </Card>
      {withEv.length === 0 ? <EmptyState icon={ShieldQuestion} title="No change has been verified yet">Evidence appears here once a work item has run. Verification is independent of the agent&apos;s claim that it has finished.</EmptyState> : withEv.map((w) => (
        <Card key={w.id}>
          <CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle><Link className="hover:underline" href={`/work/${w.id}`}>#{w.id} {w.title}</Link></CardTitle><WorkStageBadge stage={w.stage} /></div>
            <CardDescription>Release readiness: {w.evidence.every((e) => e.status === "pass") ? <Badge variant="success">All gates pass</Badge> : <Badge variant="destructive">{w.evidence.filter((e) => e.status === "fail").length} failing</Badge>}</CardDescription></CardHeader>
          <CardContent><EvidenceList items={w.evidence} /></CardContent>
        </Card>
      ))}
    </>
  );
}
