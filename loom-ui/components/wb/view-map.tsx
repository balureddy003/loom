"use client";
import { Map as MapIcon, MessageSquare, Radar, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { EDGES, IMPACT, NODES } from "@/lib/wb/data";
import { useWb } from "@/lib/wb/store";
import { Denied, Empty, MockNote } from "./atoms";
import type { NodeKind } from "@/lib/wb/types";

const W = 140, H = 46;
const KIND: Record<NodeKind, string> = { capability: "CAPABILITY", app: "APP", service: "SERVICE", api: "API", event: "EVENT", module: "MODULE", datastore: "DATA", test: "TEST", decision: "ADR", runtime: "RUNTIME" };

export function MapView() {
  const { dom, ws, act, can } = useWb();
  if (dom.analysis === "running") return <div className="space-y-3 p-8" aria-busy="true" aria-label="Building the software map"><Skeleton className="h-8 w-64" /><Skeleton className="h-[360px] w-full" /></div>;
  if (dom.analysis === "failed") return <Empty icon={MapIcon} title="The map could not be built" action={<Button variant="outline" size="sm" onClick={() => act.understand("customer-api")}>Analyse customer-api instead</Button>}>Loom was not allowed to read that repository. Nothing was read.</Empty>;
  if (dom.analysis !== "done") return <Empty icon={MapIcon} title="No software map yet" action={can("explore").allow ? <Button size="sm" onClick={() => act.send("Understand this repository")}>Understand this repository</Button> : <Denied reason={can("explore").reason} />}>Ask Loom to understand a repository. The map appears here, with the source and confidence of every fact.</Empty>;

  const impact = ws.impact ? IMPACT[ws.impact] : null;
  const hit = (id: string) => !!impact && (impact.affected.includes(id) || id === ws.impact);
  const learned = new Set(dom.learned ? ["list", "handlers", "tests"] : []);
  const node = (id: string) => NODES.find((n) => n.id === id)!;
  const fact = (id: string) => (dom.resolved.includes(id === "batch" ? "u1" : id === "evt" ? "u2" : "") ? { ...node(id).fact, state: "confirmed" as const, confidence: 0.95 } : node(id).fact);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 text-sm">
        <span className="font-medium">acme/customer-api</span>
        <span className="text-muted-foreground">13 elements · 13 relationships</span>
        <span className="ml-auto flex items-center gap-2">
          <Button size="sm" variant={impact ? "default" : "outline"} className="h-8" onClick={() => act.setImpact(impact ? null : "list")}>
            <Radar className="h-3.5 w-3.5" aria-hidden />{impact ? "Hide impact" : "What if GET /customers changes?"}
          </Button>
        </span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-auto bg-[radial-gradient(hsl(var(--border))_1px,transparent_1px)] [background-size:20px_20px]">
        <svg viewBox="0 0 760 450" className="mx-auto h-auto min-w-[640px] w-full max-w-4xl" role="group" aria-label="Software map">
          {EDGES.map((e) => {
            const a = node(e.from), b = node(e.to);
            const on = hit(e.from) && hit(e.to);
            const inferred = fact(e.from).state === "inferred" && e.fact.state === "inferred";
            return (
              <g key={e.from + e.to}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="hsl(var(--muted-foreground))" strokeOpacity={impact && !on ? 0.2 : 0.7} strokeWidth={on ? 2 : 1} strokeDasharray={e.fact.state === "inferred" || inferred ? "5 4" : undefined} className={on ? "stroke-warning" : ""} style={on ? { stroke: "hsl(var(--warning))" } : undefined} />
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 3} textAnchor="middle" className="fill-muted-foreground" fontSize="9">{e.label}</text>
              </g>
            );
          })}
          {NODES.map((n) => {
            const sel = ws.node === n.id; const f = fact(n.id); const dim = impact && !hit(n.id);
            return (
              <g key={n.id} transform={`translate(${n.x - W / 2} ${n.y - H / 2})`} role="button" tabIndex={0} aria-pressed={sel}
                aria-label={`${n.label}, ${n.sub}, ${f.state}${hit(n.id) ? ", affected" : ""}`} className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[hsl(var(--ring))] [&:focus-visible>rect]:stroke-2"
                onClick={() => act.selectNode(sel ? null : n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act.selectNode(sel ? null : n.id); } }} opacity={dim ? 0.35 : 1}>
                <rect width={W} height={H} rx="6" fill="hsl(var(--card))" stroke={hit(n.id) && impact ? "hsl(var(--warning))" : sel ? "hsl(var(--primary))" : "hsl(var(--border))"} strokeWidth={sel || hit(n.id) ? 2 : 1} strokeDasharray={n.external ? "4 3" : undefined} />
                <text x="8" y="14" fontSize="8" className="fill-muted-foreground font-mono" letterSpacing="0.8">{KIND[n.kind]}{n.external ? " · EXTERNAL" : ""}</text>
                <text x="8" y="29" fontSize="11.5" fontWeight="600" className="fill-foreground">{n.label}</text>
                <text x="8" y="40" fontSize="8.5" className="fill-muted-foreground">{n.sub}</text>
                <circle cx={W - 10} cy="11" r="4" fill={f.state === "observed" ? "hsl(var(--link))" : f.state === "confirmed" ? "hsl(var(--success))" : "none"} stroke={f.state === "inferred" ? "hsl(var(--warning))" : "none"} strokeWidth="1.5" strokeDasharray={f.state === "inferred" ? "2 1.5" : undefined}><title>{f.state}</title></circle>
                {learned.has(n.id) && <text x={W - 6} y={H - 6} textAnchor="end" fontSize="8" className="fill-success font-mono">+ LEARNED</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
        <span>● observed (solid)</span><span>◌ inferred (dashed)</span><span><span className="text-success">●</span> user-confirmed</span><span>Dashed box = outside this repository</span>
        <span className="ml-auto"><MockNote>Hand-built for this example. Impact is precomputed, not a live graph query.</MockNote></span>
      </div>
      {impact && (
        <div className="border-t bg-warning/5 px-4 py-3 text-sm" role="region" aria-label="Impact analysis">
          <div className="flex items-center gap-2"><b>Impact of changing GET /customers:</b><span>{impact.affected.length} elements affected</span>
            <Button size="icon" variant="ghost" className="ml-auto h-7 w-7" aria-label="Close impact" onClick={() => act.setImpact(null)}><X className="h-4 w-4" /></Button></div>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">{impact.risks.map((r) => <li key={r}>{r}</li>)}</ul>
          <Button size="sm" variant="outline" className="mt-2 h-8" onClick={() => act.send("Plan a small feature")}><MessageSquare className="h-3.5 w-3.5" aria-hidden />Plan a change from this</Button>
        </div>
      )}
    </div>
  );
}
