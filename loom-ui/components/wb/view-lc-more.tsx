"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/wb/lifecycle-data";
import { useWb } from "@/lib/wb/store";
import { Head, LcNote, MockNote, Sect, Wrap } from "./lc-atoms";

const JOURNEY = [["Open the app", "Home shows balance and a reward nudge"], ["See balance", "Points, tier, expiry date"], ["Pick a reward", "List with filters, 3 per row on tablet"], ["Confirm", "One screen, undo for 10 seconds"], ["Receipt", "Share or save, plain-text version"]];
const A11Y = [["contrast", "Colour contrast, text and controls (4.5:1)"], ["keyboard", "Every action reachable by keyboard"], ["labels", "Screen-reader names on all controls"], ["touch", "Touch targets at least 44 px"], ["motion", "Respects reduced motion"]];

export function UxDesign() {
  const { lc, act, can } = useWb(); const ed = can("arch.edit").allow, rv = can("arch.review").allow, run = can("verify.run").allow;
  const ux = lc.adrs.filter((a) => a.area === "ux"); const done = A11Y.filter(([id]) => lc.a11y[id] === "passed").length;
  const base = lc.adrs.find((a) => a.id === "adr-3");
  const sys = base?.state === "approved" ? (base.chosen === "a" ? "acme-ds 2.4 reused as is" : base.chosen === "b" ? "acme-ds 2.4 extended" : "a new design system") : null;
  return (
    <Wrap>
      <Head eyebrow="Design · UX design" title="Design for the loyalty app, before any code" need="arch.edit">UX decisions use the same review flow as architecture: alternatives, a choice, and a different reviewer. Accessibility is audited against an approved design.</Head>
      <LcNote />
      <p className="text-xs text-muted-foreground">The customer-platform work item has no UI change. This workspace shows the Greenfield loyalty-service, which has nothing built yet.</p>
      {ux.map((a) => (
        <section key={a.id} className="space-y-3 rounded-md border p-3" aria-label={`Decision ${a.id}`}>
          <div className="flex flex-wrap items-center gap-2"><b>{a.id}: {a.title}</b><Badge variant={a.state === "approved" ? "success" : "secondary"}>{a.state}</Badge></div>
          <p className="text-xs text-muted-foreground">Constraints: {a.constraints.join("; ")}</p>
          {a.state === "open" && <Button size="sm" disabled={!ed} onClick={() => act.lc("adr.propose", { id: a.id })}>Ask the design agent for alternatives</Button>}
          {a.opts.length > 0 && <div className="grid gap-2 md:grid-cols-3">{a.opts.map((o) => <div key={o.id} className={cn("space-y-1.5 rounded-md border p-2.5 text-xs", a.chosen === o.id && "border-foreground")}><b className="text-sm">{o.name}</b><p className="text-success">+ {o.pros.join("; ")}</p><p className="text-warning">− {o.cons.join("; ")}</p><p className="font-mono text-muted-foreground">cost {o.cost}/5 · risk {o.risk}/5</p>
            {(a.state === "proposed" || a.state === "chosen") && <Button size="sm" variant={a.chosen === o.id ? "default" : "outline"} className="h-7" disabled={!ed} onClick={() => act.lc("adr.choose", { id: a.id, opt: o.id })}>{a.chosen === o.id ? "Chosen" : "Choose"}</Button>}</div>)}</div>}
          <div className="flex flex-wrap items-center gap-2">{a.state === "chosen" && <Button size="sm" disabled={!ed} onClick={() => act.lc("adr.submit", { id: a.id })}>Submit for review</Button>}
            {a.state === "in-review" && <><Button size="sm" disabled={!rv} onClick={() => act.lc("adr.decide", { id: a.id, ok: true })}>Approve</Button><Button size="sm" variant="outline" disabled={!rv} onClick={() => act.lc("adr.decide", { id: a.id, ok: false })}>Reject</Button></>}
            {a.chosenBy && <span className="text-xs text-muted-foreground">Chosen by {a.chosenBy}{a.decidedBy ? ` · decided by ${a.decidedBy}` : ""}</span>}</div></section>))}
      <Sect title="Design system foundation">{sys ? <p className="text-sm">Using <b>{sys}</b>. Tokens for colour, type and spacing are {sys.startsWith("a new") ? "to be created and proven accessible" : "inherited from the brand team's source of truth"}.</p> : <p className="text-sm text-muted-foreground">Not decided. Approve adr-3 first.</p>}</Sect>
      <Sect title="User journey: redeem a reward"><ol className="grid gap-2 sm:grid-cols-5" aria-label="Journey">{JOURNEY.map(([t, d], i) => <li key={t} className="rounded-md border p-2 text-xs"><b className="block text-sm">{i + 1}. {t}</b><span className="text-muted-foreground">{d}</span></li>)}</ol></Sect>
      <Sect title="Accessibility audit">
        <p className="text-sm">{done} of {A11Y.length} checks pass.</p>
        <ul className="divide-y rounded-md border text-sm" aria-label="Accessibility checks">{A11Y.map(([id, l]) => <li key={id} className="flex flex-wrap items-center gap-2 p-2.5"><span className="min-w-0 flex-1">{l}</span>{lc.a11y[id] ? <Badge variant={lc.a11y[id] === "passed" ? "success" : "destructive"}>{lc.a11y[id]}</Badge> : <Badge variant="secondary">not run</Badge>}
          <Button size="sm" variant="outline" className="h-7" disabled={!run} onClick={() => act.lc("ux.a11y", { id })}>Run</Button>{id === "contrast" && lc.a11y.contrast === "failed" && <Button size="sm" className="h-7" disabled={!ed} onClick={() => act.lc("ux.fix")}>Darken the accent token</Button>}</li>)}</ul></Sect>
      <MockNote>Alternatives, the journey and the audit results are scripted. There are no real screens or design files. The ordering rule (no audit without an approved design), segregation of duty and the fix-and-recheck loop are real.</MockNote>
    </Wrap>
  );
}

const STATES = ["Designed", "Commissioning", "Pilot batch", "In production", "Maintenance", "Decommissioned"] as const;
const PROFILES: Profile[] = ["Greenfield", "Brownfield", "Heritage"];
export function FactoryRegistry() {
  const { lc, act, can, gates, fac } = useWb(); const reg = can("factory.plan").allow, ret = can("factory.accept").allow, sw = can("factory.switch").allow;
  const [name, setName] = useState(""); const [picked, setPicked] = useState<Profile[]>([]); const [why, setWhy] = useState<Record<string, string>>({});
  const live = (f: (typeof lc.factories)[number]) => (f.id !== lc.active ? f.state : gates[0].status === "open" ? "Pilot batch" : f.id === "fac-cp" || fac.assessedWith || Object.keys(fac.results).length ? "Commissioning" : "Designed");
  return (
    <Wrap>
      <Head eyebrow="Factory registry" title="Every factory, its profiles and where it is in its life" need="factory.plan">One platform core, several factories. A project can combine profiles. A factory's state follows its evidence, not a label.</Head>
      <LcNote />
      <ul className="space-y-2" aria-label="Factories">{lc.factories.map((f) => { const st = live(f); return (
        <li key={f.id} className="space-y-2 rounded-md border p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><b>{f.name}</b>{f.profiles.map((p) => <Badge key={p} variant="outline">{p}</Badge>)}<span className="font-mono text-xs text-muted-foreground">blueprint {f.blueprint}</span></div>
          <ol className="flex flex-wrap gap-1 text-[11px]" aria-label="Lifecycle">{STATES.map((x) => <li key={x} className={cn("rounded border px-1.5 py-0.5", x === st ? "border-foreground bg-accent font-medium" : "text-muted-foreground")} aria-current={x === st ? "step" : undefined}>{x}</li>)}</ol>
          <p className="text-xs text-muted-foreground">{f.note}{f.reason ? ` Reason: ${f.reason}.` : ""}{f.id === lc.active ? ` Development gate: ${gates[0].status}. Production can never open in this prototype.` : ""}</p>
          {f.id === lc.active ? <p className="text-xs font-medium text-success" data-testid="fac-active">Active factory</p> : st !== "Decommissioned" && <Button size="sm" variant="outline" disabled={!sw} onClick={() => act.switchFactory(f.id)}>Switch to {f.name}</Button>}
          {st !== "Decommissioned" && f.id !== lc.active && <div className="flex flex-wrap items-center gap-2"><input aria-label={`Reason to decommission ${f.name}`} placeholder="Reason" className="h-8 rounded-md border bg-background px-2 text-xs" value={why[f.id] ?? ""} onChange={(e) => setWhy({ ...why, [f.id]: e.target.value })} /><Button size="sm" variant="outline" disabled={!ret} onClick={() => act.lc("reg.retire", { id: f.id, reason: why[f.id] })}>Decommission</Button></div>}</li>);})}</ul>
      <Sect title="Register a new factory">
        <form className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm" onSubmit={(e) => { e.preventDefault(); act.lc("reg.create", { name, profiles: picked }); setName(""); }}>
          <input aria-label="Factory name" placeholder="Name" className="h-9 rounded-md border bg-background px-2" value={name} onChange={(e) => setName(e.target.value)} />
          {PROFILES.map((p) => <label key={p} className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={picked.includes(p)} onChange={() => setPicked(picked.includes(p) ? picked.filter((x) => x !== p) : [...picked, p])} />{p}</label>)}
          <Button type="submit" disabled={!reg}>Register</Button></form>
        <p className="text-xs text-muted-foreground">A new factory starts as Designed. Its discovery, assessment and commissioning are separate work. One factory is active at a time. Switching keeps each factory\u2019s own state and is refused while a run is in progress or waiting on an approval. A newly registered factory uses the same example discovery and setup content.</p></Sect>
      <MockNote>The registry is in memory. The lifecycle path is the real vocabulary from the factory definition. Every factory runs the same example discovery and setup content.</MockNote>
    </Wrap>
  );
}
