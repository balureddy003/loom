"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LifecycleRail } from "@/components/loom/lifecycle-rail";
import { PageHeader } from "@/components/loom/page-header";
import { Stat } from "@/components/loom/stat";
import { TodayNote } from "@/components/loom/today-note";
import { attention, autonomySummary, lifecycle, nextStep, phaseLabel } from "@/lib/derive";
import { requiredFoundations, useLoom } from "@/lib/store";

export default function FactoryHome() {
  const { s } = useLoom();
  const next = nextStep(s);
  const req = requiredFoundations(s);
  const ready = req.filter((f) => f.ready).length;
  const passed = s.scenarios.filter((x) => x.result === "pass").length;
  const att = attention(s);
  const latest = s.work[0];
  const evidence = s.work.flatMap((w) => w.evidence.filter((e) => e.source === "independent").map((e) => ({ ...e, w: w.id }))).slice(-4);
  return (
    <>
      <PageHeader title={`Factory: ${s.factory.name}`} description="What the factory understands, what it may do, what it is working on, what evidence is missing and what needs you."
        actions={<Button asChild><Link href={next.href}>{next.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>} />
      <TodayNote level="none">A factory home, discovery, foundations and commissioning do not exist today. Loom has orders, gates, a cost ceiling and receipts. Everything here is example data.</TodayNote>
      <div className="flex flex-wrap items-center gap-2 text-sm"><Badge variant={s.factory.phase === "commissioned" ? "success" : "warning"}>{phaseLabel[s.factory.phase]}</Badge><span className="text-muted-foreground">Allowed: {autonomySummary(s)}</span></div>

      <Card>
        <CardHeader><CardTitle>Lifecycle</CardTitle><CardDescription>Four factory stages, then six stages for each change.</CardDescription></CardHeader>
        <CardContent><LifecycleRail stages={lifecycle(s, latest)} /></CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <dl className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <Stat label="Understanding" value={s.facts.length ? `${s.facts.length} facts` : "Nothing yet"} sub={s.facts.length ? `${s.facts.filter((f) => f.prov === "verified").length} verified · ${s.unknowns.filter((u) => !u.resolution).length} unknowns open` : "Run discovery to find out"} />
            <Stat label="Foundations" value={s.factory.discoveredOnce ? `${ready} / ${req.length}` : "Unknown"} sub={s.factory.discoveredOnce ? `${req.filter((f) => f.hard && !f.ready).length} hard gates open` : "Not assessed"} />
            <Stat label="Commissioning" value={`${passed} / ${s.scenarios.length}`} sub={s.record ? `${s.record.capabilities.length} capabilities approved` : "Scenarios passed"} />
          </dl>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Current work</CardTitle></CardHeader>
          <CardContent>
            {s.work.length === 0 ? <p className="text-sm text-muted-foreground">No work yet. Work can be created now, but it only runs after commissioning.</p> : (
              <ul className="flex flex-col gap-2">{s.work.map((w) => (<li key={w.id}><Link className="flex items-center justify-between gap-3 rounded-md px-2 py-2 text-sm hover:bg-accent" href={`/work/${w.id}`}><span className="min-w-0 truncate">#{w.id} {w.title}</span><Badge variant="outline">{w.stage}</Badge></Link></li>))}</ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Attention</CardTitle></CardHeader>
          <CardContent>
            {att.length === 0 ? <p className="text-sm text-muted-foreground">Nothing needs you right now.</p> : (
              <ul className="flex flex-col gap-1">{att.map((a, i) => (<li key={i}><Link href={a.href} className="block rounded-md px-2 py-2 text-sm hover:bg-accent">{a.text}</Link></li>))}</ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent independent evidence</CardTitle></CardHeader>
        <CardContent>
          {evidence.length === 0 ? <p className="text-sm text-muted-foreground">No evidence yet. Agent claims never appear here.</p> : (
            <ul className="flex flex-col gap-1 text-sm">{evidence.map((e) => <li key={e.w + e.id}>#{e.w} · {e.label}: <span className={e.status === "pass" ? "text-success" : "text-destructive"}>{e.status === "pass" ? "passed" : "failed"}</span></li>)}</ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
