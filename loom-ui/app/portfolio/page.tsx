"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { autonomySummary, nextStep, phaseLabel } from "@/lib/derive";
import { useLoom } from "@/lib/store";

const SAMPLES = [
  { name: "Payments Core", profile: "Heritage", phase: "Commissioned", mode: "3 capabilities · Supervised", note: "Behavioural baseline captured for 4 of 6 critical workflows" },
  { name: "Mobile App", profile: "Greenfield", phase: "Provisioned, not commissioned", mode: "No capabilities granted", note: "Reference architecture approved; commissioning scenarios not run" },
];

export default function PortfolioPage() {
  const { s } = useLoom();
  const next = nextStep(s);
  return (
    <>
      <PageHeader title="Portfolio" description="Every factory, the state of its foundations and what it is allowed to do. Autonomy is shown per capability, never as one factory-wide setting." />
      <TodayNote level="none">There is no portfolio, registry or multi-factory view today. Loom runs one local factory definition. These cards are example data; only Customer Platform is interactive.</TodayNote>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="border-foreground">
          <CardHeader>
            <div className="flex items-center justify-between gap-2"><CardTitle>{s.factory.name}</CardTitle><Badge variant="info">Interactive</Badge></div>
            <CardDescription>Brownfield · {s.repos.length} repositories</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">State</dt><dd>{phaseLabel[s.factory.phase]}</dd>
              <dt className="text-muted-foreground">Allowed</dt><dd>{autonomySummary(s)}</dd>
              <dt className="text-muted-foreground">Work</dt><dd>{s.work.length} items, {s.work.filter((w) => w.stage === "accepted").length} accepted</dd>
            </dl>
            <Button asChild><Link href={next.href}>{next.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
          </CardContent>
        </Card>
        {SAMPLES.map((x) => (
          <Card key={x.name} className="border-dashed">
            <CardHeader><div className="flex items-center justify-between gap-2"><CardTitle>{x.name}</CardTitle><Badge variant="dashed">Sample</Badge></div><CardDescription>{x.profile}</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-1 text-sm">
              <p>{x.phase}</p><p className="text-muted-foreground">{x.mode}</p><p className="text-muted-foreground">{x.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
