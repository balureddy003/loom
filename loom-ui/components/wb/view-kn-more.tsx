"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { claimsAt, REVS } from "@/lib/wb/knowledge-data";
import { useWb } from "@/lib/wb/store";
import { Empty, Eyebrow } from "./atoms";
import { Head, MockNote, Sect, Wrap } from "./lc-atoms";

/* ---------- Explorer ---------- */
const DOMAINS: { id: string; label: string; test: (type: string) => boolean }[] = [
  { id: "A", label: "Organisation", test: (t) => ["Security assessment"].includes(t) }, { id: "B", label: "Factory", test: (t) => t === "Commissioning report" },
  { id: "C", label: "Software estate", test: (t) => ["API documentation", "Architecture document", "Developer guide"].includes(t) }, { id: "D", label: "Project", test: (t) => t === "ADR" || t === "Release notes" },
  { id: "E", label: "Engineering", test: (t) => ["Test plan", "User guide"].includes(t) }, { id: "F", label: "Operational", test: (t) => t === "Runbook" || t === "Incident report" }, { id: "G", label: "Historical and heritage", test: (t) => t === "Historical knowledge" },
];
export function KnowledgeExplorer() {
  const { kn, lc, fac, act } = useWb();
  const [by, setBy] = useState<"domain" | "asset">("domain");
  const total = kn.docs.length;
  return (
    <Wrap>
      <Head eyebrow="Knowledge · explorer" title="Browse what is known, by where it belongs">Organisation, factory, project, asset and domain. Counts are of items in this session; nothing is counted that has not been ingested.</Head>
      <ul className="grid gap-px overflow-hidden rounded-md border bg-border text-sm sm:grid-cols-4" aria-label="Scope">
        {[["Organisation", "Acme", kn.docs.filter((d) => d.type === "Security assessment").length], ["Factory", fac.blueprints.length ? "customer-platform" : "not planned", fac.blueprints.length], ["Project", "limit validation", lc.reqs.length + lc.adrs.filter((a) => a.state === "approved").length], ["Software assets", "3 discovered of 4", lc.estate.discovered.length]].map(([a, b, n]) => <li key={String(a)} className="bg-background p-3"><span className="text-xs text-muted-foreground">{a}</span><br /><b>{b}</b><br /><span className="font-mono text-xs">{n} item(s)</span></li>)}</ul>
      <div className="flex gap-2" role="group" aria-label="Browse by"><Button size="sm" variant={by === "domain" ? "default" : "outline"} onClick={() => setBy("domain")}>By knowledge domain</Button><Button size="sm" variant={by === "asset" ? "default" : "outline"} onClick={() => setBy("asset")}>By software asset</Button></div>
      {!kn.ingested ? <Empty icon={() => null} title="Nothing ingested yet" action={<Button size="sm" onClick={() => act.setView("k-sources")}>Open sources</Button>}>Connect sources to see knowledge here.</Empty> : by === "domain" ? (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Knowledge domains">{DOMAINS.map((d) => { const docs = kn.docs.filter((x) => d.test(x.type)); const claims = d.id === "C" ? kn.claims.length : d.id === "G" ? kn.claims.filter((c) => c.section === "continuity").length : 0; return (
          <li key={d.id} className="space-y-1 rounded-md border p-3 text-sm"><div className="flex items-center gap-2"><b>{d.id}. {d.label}</b><span className="ml-auto font-mono text-xs">{docs.length} docs{claims ? ` · ${claims} claims` : ""}</span></div>
            {docs.length ? <ul className="space-y-0.5 text-xs">{docs.map((x) => <li key={x.id}><button className="text-left underline-offset-2 hover:underline" onClick={() => act.setView("k-docs")}>{x.title}</button> <span className="text-muted-foreground">· {x.state}</span></li>)}</ul> : <p className="text-xs text-muted-foreground">{d.id === "A" || d.id === "B" ? "Nothing ingested for this domain." : "Nothing here yet."} Missing, not empty.</p>}</li>);})}</ul>
      ) : (
        <ul className="space-y-2" aria-label="Software assets">{["customer-api", "customer-web", "billing-batch", "loyalty-service"].map((a) => { const docs = kn.docs.filter((d) => d.asset === a); const known = lc.estate.discovered.includes(a) || a === "customer-api" || a === "customer-web"; const inacc = kn.sources.some((x) => x.name.includes(a) && x.status === "inaccessible");
          return <li key={a} className="rounded-md border p-3 text-sm"><div className="flex items-center gap-2"><b>{a}</b>{a === "customer-api" && kn.ingested && <Button size="sm" variant="outline" className="h-7" onClick={() => act.setView("k-passport")}>Open passport</Button>}<span className="ml-auto text-xs text-muted-foreground">{docs.length} docs{!known ? " · no passport" : ""}</span></div>
            <p className="text-xs text-muted-foreground">{inacc ? "Its code and wiki source is inaccessible (no read grant): not empty, unknown. " : ""}{docs.length ? docs.map((d) => d.title).join("; ") : inacc ? "" : "No documents."}</p></li>;})}</ul>)}
      <MockNote>Built from this session's ingested example content. Domain placement is a simple rule on document type.</MockNote>
      <span className="hidden">{total}</span>
    </Wrap>
  );
}

/* ---------- Graph ---------- */
type N = { id: string; label: string; kind: string };
type E = { from: string; to: string; rel: string; state: "observed" | "inferred" | "declared" };
export function KnowledgeGraph() {
  const { kn, lc } = useWb();
  const [focus, setFocus] = useState("api"); const [depth, setDepth] = useState<1 | 2>(1); const [off, setOff] = useState<string[]>([]);
  const { nodes, edges } = useMemo(() => {
    const nodes: N[] = [{ id: "api", label: "GET /customers", kind: "api" }, { id: "customer-api", label: "customer-api", kind: "asset" }, { id: "customer-web", label: "customer-web", kind: "asset" }, { id: "billing-batch", label: "billing-batch", kind: "asset" }, { id: "db", label: "customers-db", kind: "store" }];
    const edges: E[] = [
      { from: "api", to: "customer-api", rel: "part of", state: "observed" }, { from: "customer-web", to: "api", rel: "consumes", state: "observed" }, { from: "billing-batch", to: "api", rel: "consumes", state: "inferred" },
      { from: "customer-api", to: "db", rel: "reads and writes", state: "observed" }, { from: "billing-batch", to: "db", rel: "reads", state: "observed" },
    ];
    for (const d of kn.docs.filter((x) => x.asset === "customer-api")) { nodes.push({ id: d.id, label: d.title, kind: "document" }); edges.push({ from: d.id, to: d.type === "API documentation" ? "api" : "customer-api", rel: "describes", state: d.state === "published" || d.state === "approved" ? "observed" : "declared" }); }
    for (const a of lc.adrs.filter((x) => x.state === "approved")) { nodes.push({ id: a.id, label: `${a.id} ${a.title}`.slice(0, 34), kind: "decision" }); edges.push({ from: a.id, to: a.area === "ux" ? "customer-web" : "api", rel: "decides", state: "declared" }); }
    for (const r of lc.reqs.filter((x) => x.status === "approved" && (x.id === "R2" || x.id === "R4"))) { nodes.push({ id: r.id, label: `${r.id} ${r.text}`.slice(0, 34) + "…", kind: "requirement" }); edges.push({ from: r.id, to: "api", rel: "changes", state: "declared" }); }
    const inc = lc.incidents.find((i) => i.id === "INC-2041"); if (inc) { nodes.push({ id: inc.id, label: inc.id, kind: "incident" }); edges.push({ from: inc.id, to: "billing-batch", rel: "caused by (inferred)", state: "inferred" }); }
    return { nodes, edges };
  }, [kn.docs, lc.adrs, lc.reqs, lc.incidents]);
  const rels = Array.from(new Set(edges.map((e) => e.rel)));
  const vis = edges.filter((e) => !off.includes(e.rel));
  const near = (id: string) => vis.filter((e) => e.from === id || e.to === id).map((e) => (e.from === id ? e.to : e.from));
  const ring1 = Array.from(new Set(near(focus))); const ring2 = depth === 2 ? Array.from(new Set(ring1.flatMap(near))).filter((x) => x !== focus && !ring1.includes(x)) : [];
  const pos: Record<string, { x: number; y: number }> = { [focus]: { x: 380, y: 170 } };
  ring1.forEach((id, i) => { const a = (i / Math.max(1, ring1.length)) * Math.PI * 2 - Math.PI / 2; pos[id] = { x: 380 + 215 * Math.cos(a), y: 170 + 105 * Math.sin(a) }; });
  ring2.forEach((id, i) => { const a = (i / Math.max(1, ring2.length)) * Math.PI * 2 - Math.PI / 4; pos[id] = { x: 380 + 320 * Math.cos(a), y: 170 + 150 * Math.sin(a) }; });
  const shown = Object.keys(pos); const label = (id: string) => nodes.find((n) => n.id === id)?.label ?? id; const kind = (id: string) => nodes.find((n) => n.id === id)?.kind ?? "";
  const list = vis.filter((e) => shown.includes(e.from) && shown.includes(e.to));
  return (
    <Wrap>
      <Head eyebrow="Knowledge · graph" title="How this thing relates to everything around it">A focused view, not a map of everything. Solid links are observed; dashed links are inferred or declared. Select a node to refocus.</Head>
      <div className="flex flex-wrap items-center gap-3 text-xs"><label className="flex items-center gap-1.5">Focus<select aria-label="Focus node" className="h-8 rounded-md border bg-background px-1.5" value={focus} onChange={(e) => setFocus(e.target.value)}>{nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
        <label className="flex items-center gap-1.5">Depth<select aria-label="Depth" className="h-8 rounded-md border bg-background px-1.5" value={depth} onChange={(e) => setDepth(Number(e.target.value) as 1 | 2)}><option value={1}>1 hop</option><option value={2}>2 hops</option></select></label>
        {rels.map((r) => <label key={r} className="flex items-center gap-1"><input type="checkbox" checked={!off.includes(r)} onChange={() => setOff(off.includes(r) ? off.filter((x) => x !== r) : [...off, r])} />{r}</label>)}</div>
      <div className="overflow-x-auto rounded-md border"><svg viewBox="0 0 760 340" className="h-auto min-w-[600px] w-full" role="img" aria-label={`Relationships around ${label(focus)}`}>
        {list.map((e, i) => <g key={i}><line x1={pos[e.from].x} y1={pos[e.from].y} x2={pos[e.to].x} y2={pos[e.to].y} stroke="hsl(var(--muted-foreground))" strokeOpacity="0.6" strokeDasharray={e.state === "observed" ? undefined : "4 3"} /><text x={(pos[e.from].x + pos[e.to].x) / 2} y={(pos[e.from].y + pos[e.to].y) / 2 - 3} fontSize="8" textAnchor="middle" className="fill-muted-foreground">{e.rel}</text></g>)}
        {shown.map((id) => <g key={id} transform={`translate(${pos[id].x - 52} ${pos[id].y - 13})`} tabIndex={0} role="button" aria-label={`Focus ${label(id)}`} className="cursor-pointer outline-none" onClick={() => setFocus(id)} onKeyDown={(e) => { if (e.key === "Enter") setFocus(id); }}>
          <rect width="104" height="26" rx="5" fill="hsl(var(--card))" stroke={id === focus ? "hsl(var(--foreground))" : "hsl(var(--border))"} strokeWidth={id === focus ? 1.6 : 1} /><text x="52" y="11" fontSize="8" textAnchor="middle" className="fill-foreground font-semibold">{label(id).slice(0, 18)}</text><text x="52" y="21" fontSize="7" textAnchor="middle" className="fill-muted-foreground">{kind(id)}</text></g>)}
      </svg></div>
      <Sect title="Relationships as a list"><ul className="divide-y rounded-md border text-sm" aria-label="Relationships">{list.map((e, i) => <li key={i} className="flex flex-wrap items-center gap-2 p-2"><span>{label(e.from)}</span><span className="text-muted-foreground">{e.rel}</span><span>{label(e.to)}</span><Badge variant={e.state === "observed" ? "success" : "warning"} className="ml-auto">{e.state}</Badge></li>)}{list.length === 0 && <li className="p-2 text-xs text-muted-foreground">No relationships for this focus with the current filters.</li>}</ul></Sect>
      <MockNote>The graph is built from this session's example data. Documents and decisions appear as they are ingested or approved. There is no graph database behind it.</MockNote>
    </Wrap>
  );
}

/* ---------- Timeline ---------- */
export function KnowledgeTimeline() {
  const { kn, lc } = useWb(); const [kind, setKind] = useState("all");
  const items = [
    ...kn.records.map((r) => ({ at: r.at, kind: "record", text: `Continuity record v${r.v} for ${r.rev}: ${r.note}`, by: r.by })),
    ...kn.events.map((e) => ({ at: e.at, kind: e.kind === "lifecycle" ? "release" : "event", text: e.text, by: "system" })),
    ...kn.trail.map((t) => ({ at: t.at, kind: "audit", text: t.action, by: t.by })),
    ...kn.docs.flatMap((d) => d.versions.filter((v) => v.v > 1).map((v) => ({ at: v.at, kind: "document", text: `${d.title} v${v.v} for ${v.rev}: ${v.note || "edited"}`, by: v.by }))),
    ...lc.log.filter((l) => /ADR|approved|Production|Canary|Incident|INC/.test(l.text)).map((l) => ({ at: l.at, kind: "decision", text: l.text, by: l.by })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const shown = kind === "all" ? items : items.filter((i) => i.kind === kind);
  const a = claimsAt(kn.claims, REVS[0]), b = claimsAt(kn.claims, REVS[1]);
  const added = b.filter((c) => !a.some((x) => x.id === c.id)); const gone = a.filter((c) => !b.some((x) => x.id === c.id));
  return (
    <Wrap>
      <Head eyebrow="Knowledge · timeline" title="How what we know has changed">Nothing is overwritten. Each change is a new version with who made it and for which revision.</Head>
      {!kn.ingested ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Nothing has happened yet. Ingest sources first.</p> : (<>
        <Sect title="What changed between 1.7.0 and 1.8.0"><div className="grid gap-3 text-sm md:grid-cols-2"><div className="rounded-md border p-3"><b>Now true at 1.8.0 ({added.length})</b><ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">{added.map((c) => <li key={c.id}>{c.statement}</li>)}{added.length === 0 && <li className="list-none text-muted-foreground">Nothing added yet.</li>}</ul></div>
          <div className="rounded-md border p-3"><b>No longer true at 1.8.0 ({gone.length})</b><ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">{gone.map((c) => <li key={c.id}>{c.statement}</li>)}{gone.length === 0 && <li className="list-none text-muted-foreground">Nothing removed yet.</li>}</ul></div></div></Sect>
        <div className="flex flex-wrap items-center gap-2 text-xs" role="group" aria-label="Filter">{["all", "record", "document", "decision", "release", "audit", "event"].map((k) => <Button key={k} size="sm" variant={kind === k ? "default" : "outline"} className="h-7" onClick={() => setKind(k)}>{k}</Button>)}</div>
        <ol className="space-y-1 rounded-md border p-3 text-sm" aria-label="Timeline">{shown.map((i, n) => <li key={n} className="flex flex-wrap gap-2"><span className="font-mono text-xs text-muted-foreground">{i.at}</span><Badge variant="outline">{i.kind}</Badge><span className="min-w-0 flex-1">{i.text}</span><span className="text-xs text-muted-foreground">{i.by}</span></li>)}{shown.length === 0 && <li className="text-xs text-muted-foreground">Nothing in this filter.</li>}</ol></>)}
      <MockNote>Merged from this session's records, document versions, decisions and audit trail. Times are session clock times.</MockNote>
      <span className="hidden"><Eyebrow>x</Eyebrow><span className={cn()} /></span>
    </Wrap>
  );
}
