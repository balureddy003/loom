"use client";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/loom/empty-state";
import { PageHeader } from "@/components/loom/page-header";
import { ProvBadge } from "@/components/loom/prov-badge";
import { TodayNote } from "@/components/loom/today-note";
import { useLoom } from "@/lib/store";
import type { Prov } from "@/lib/types";
import { Map as MapIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const FILTERS: ("all" | Prov)[] = ["all", "observed", "inferred", "declared", "verified"];

export default function MapPage() {
  const { s, A } = useLoom();
  const [f, setF] = useState<"all" | Prov>("all");
  if (!s.facts.length)
    return (<><PageHeader title="Software map" /><EmptyState icon={MapIcon} title="The factory knows nothing about this software yet" action={<Button asChild><Link href="/factory/setup">Run discovery</Link></Button>}>Discovery reads the repositories without changing them, then lists what it found and what it could not find out.</EmptyState></>);
  const shown = s.facts.filter((x) => f === "all" || x.prov === f);
  return (
    <>
      <PageHeader title="Software map" description="Everything the factory believes about this software, with where each fact came from and how sure it is." />
      <TodayNote level="none">Loom has no software maps. Context Packs are hand-written files. These facts are example data from a pretend discovery.</TodayNote>
      <div role="group" aria-label="Filter by provenance" className="inline-flex flex-wrap rounded-md border p-0.5">
        {FILTERS.map((x) => <button key={x} type="button" aria-pressed={f === x} onClick={() => setF(x)} className={cn("h-9 rounded-sm px-3 text-sm font-medium capitalize text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", f === x && "bg-accent text-foreground")}>{x} <span className="font-mono text-xs">{x === "all" ? s.facts.length : s.facts.filter((y) => y.prov === x).length}</span></button>)}
      </div>
      {shown.length === 0 ? <p className="text-sm text-muted-foreground">No facts with that provenance yet.</p> : (
        <ul className="flex flex-col gap-2">
          {shown.map((x) => (
            <li key={x.id} className="grid gap-2 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="min-w-0"><p className="text-sm font-medium">{x.text}</p><p className="text-xs text-muted-foreground"><span className="capitalize">{x.kind}</span> · {x.source} · confidence {Math.round(x.confidence * 100)}%{x.verifiedBy ? ` · verified by ${x.verifiedBy}` : ""}</p></div>
              <div className="flex items-center gap-2"><ProvBadge prov={x.prov} />{x.prov !== "verified" && <Button size="sm" variant="outline" onClick={() => A.verifyFact(x.id)}>Verify</Button>}</div>
            </li>
          ))}
        </ul>
      )}
      <Card>
        <CardHeader><CardTitle>Open unknowns</CardTitle><CardDescription>What the factory could not find out. Unknown is never shown as fine.</CardDescription></CardHeader>
        <CardContent>{s.unknowns.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : <ul className="flex flex-col gap-1.5 text-sm">{s.unknowns.map((u) => <li key={u.id}>{u.resolution ? <span className="text-muted-foreground line-through">{u.text}</span> : u.text}{u.resolution && <span className="text-muted-foreground"> · declared</span>}</li>)}</ul>}</CardContent>
      </Card>
      {s.proposals.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Learned from finished work</CardTitle><CardDescription>Proposed by the factory from evidence. Nothing joins the map until a person accepts it.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {s.proposals.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 text-sm"><div className="min-w-0"><p>{p.text}</p><p className="text-xs text-muted-foreground">{p.source} · confidence {Math.round(p.confidence * 100)}%</p></div>
                <div className="flex gap-2"><Button size="sm" onClick={() => A.decideProposal(p.id, true)}>Accept as verified</Button><Button size="sm" variant="outline" onClick={() => A.decideProposal(p.id, false)}>Reject</Button></div></div>
            ))}
          </CardContent>
        </Card>
      )}
      {s.work.some((w) => w.stage === "accepted") && <Alert><AlertTitle>The map changes only through evidence and approval</AlertTitle><AlertDescription>Accepted learnings are stored with their source and who verified them.</AlertDescription></Alert>}
    </>
  );
}
