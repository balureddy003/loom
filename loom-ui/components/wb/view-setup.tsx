"use client";
import { useState } from "react";
import { Ban, Check, ChevronDown, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LEVELS, PROV, provLayers, type ProvLevel } from "@/lib/wb/factory-data";
import { useWb } from "@/lib/wb/store";
import { Denied, Eyebrow, MockNote } from "./atoms";

const LABEL: Record<string, string> = { configured: "Configured", provisioned: "Provisioned", connected: "Connected", validated: "Validated" };
const rank = (l: ProvLevel) => (l === "failed" || l === "not-configured" ? -1 : LEVELS.indexOf(l));

function Steps({ level, busy }: { level: ProvLevel; busy: boolean }) {
  const r = rank(level);
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs" aria-label={`Level: ${level}`}>
      {LEVELS.map((l, i) => {
        const done = i <= r; const next = i === r + 1 && busy;
        return (
          <li key={l} className={cn("flex items-center gap-1 rounded border px-1.5 py-0.5", done ? "border-success/40 text-success" : "text-muted-foreground border-dashed", level === "failed" && i === r + 1 && "border-destructive/50 text-destructive")}>
            {done ? <Check className="h-3 w-3" aria-hidden /> : next ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : level === "failed" && i === r + 1 ? <X className="h-3 w-3" aria-hidden /> : <span className="h-3 w-3" aria-hidden>○</span>}{LABEL[l]}</li>);
      })}
    </ol>
  );
}

function DepMap() {
  const { fac } = useWb();
  const depth = provLayers(); const cols = Math.max(...Object.values(depth)) + 1;
  const rows: Record<number, string[]> = {}; PROV.forEach((p) => (rows[depth[p.id]] ??= []).push(p.id));
  const pos: Record<string, { x: number; y: number }> = {};
  Object.entries(rows).forEach(([d, ids]) => ids.forEach((id, i) => (pos[id] = { x: 70 + Number(d) * 150, y: 30 + i * 48 })));
  const H = Math.max(...Object.values(rows).map((r) => r.length)) * 48 + 20;
  return (
    <div className="overflow-x-auto rounded-md border" role="group" aria-label="Provisioning dependency map">
      <svg viewBox={`0 0 ${cols * 150 + 20} ${H}`} className="h-auto min-w-[560px] w-full">
        {PROV.flatMap((p) => p.deps.map((d) => <line key={p.id + d} x1={pos[d].x + 60} y1={pos[d].y} x2={pos[p.id].x - 60} y2={pos[p.id].y} stroke="hsl(var(--muted-foreground))" strokeOpacity="0.5" />))}
        {PROV.map((p) => { const l = fac.prov[p.id].level; return (
          <g key={p.id} transform={`translate(${pos[p.id].x - 60} ${pos[p.id].y - 14})`}>
            <rect width="120" height="28" rx="5" fill="hsl(var(--card))" stroke={l === "validated" ? "hsl(var(--success))" : l === "failed" ? "hsl(var(--destructive))" : "hsl(var(--border))"} strokeDasharray={l === "configured" ? "4 3" : undefined} />
            <text x="6" y="12" fontSize="8.5" fontWeight="600" className="fill-foreground">{p.label.length > 22 ? p.label.slice(0, 21) + "…" : p.label}</text>
            <text x="6" y="23" fontSize="8" className="fill-muted-foreground">{l === "failed" ? "✕ failed" : l}</text></g>); })}
      </svg>
    </div>
  );
}

export function FactorySetup() {
  const { fac, act, can, gates } = useWb();
  const [open, setOpen] = useState<string | null>(null);
  const ok = can("factory.provision");
  const validated = Object.values(fac.prov).filter((p) => p.level === "validated").length;
  const changed = fac.acceptance && fac.acceptance.provVersion !== fac.provVersion;
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Factory setup · development environment</Eyebrow><h2 className="mt-1 text-xl font-semibold">{validated} of 12 items validated</h2>
        <p className="mt-1 text-sm text-muted-foreground"><b>Configured</b> means we wrote it down. <b>Provisioned</b> means it exists. <b>Connected</b> means Loom can reach it. <b>Validated</b> means a check proved it works. Only validated counts.</p></div>
        <div className="flex flex-col items-end gap-1">{validated === 12 && !fac.busy ? <Button onClick={() => act.setView("f-commission")}>Continue to commissioning</Button> : <Button disabled={!ok.allow || !!fac.busy} loading={!!fac.busy} onClick={() => act.provision("all")}>Provision all</Button>}</div></header>
      {!ok.allow && <Denied reason={ok.reason} />}
      {changed && <p role="status" className="rounded-md border border-warning/50 bg-warning/10 p-3 text-sm text-warning">Configuration changed since the factory was accepted. Commissioning is stale (gates: {gates.filter((g) => g.status === "stale").map((g) => g.env).join(", ") || "none"}). Re-commission to reopen them.</p>}
      {!fac.blueprints.length && <Denied reason="No blueprint yet. Provisioning follows a chosen blueprint." />}
      <nav aria-label="Environment profiles" className="flex flex-wrap gap-2 text-xs">{["dev", "test", "staging", "prod"].map((e) => (
        <span key={e} className={cn("rounded border px-2 py-1", e === "dev" ? "border-foreground" : "border-dashed text-muted-foreground")}>{e}{e === "dev" ? ` · ${validated}/12` : e === "prod" ? " · needs approval, not provisioned here" : " · configured from blueprint only"}</span>))}</nav>
      <ul className="divide-y rounded-md border">{PROV.map((p) => {
        const s = fac.prov[p.id]; const isOpen = open === p.id;
        return (
          <li key={p.id} className="space-y-2 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b>{p.label}</b><span className="text-xs text-muted-foreground">→ {p.target}</span>
              <span className="ml-auto flex items-center gap-2"><Button size="sm" variant={s.level === "failed" ? "outline" : "default"} disabled={!ok.allow || !!fac.busy || s.level === "validated" || !fac.blueprints.length} onClick={() => act.provision(p.id)}>{s.level === "failed" ? "Retry" : s.level === "validated" ? "Validated" : "Provision"}</Button>
                <button aria-expanded={isOpen} aria-label={`Details for ${p.label}`} onClick={() => setOpen(isOpen ? null : p.id)}><ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} /></button></span></div>
            <Steps level={s.level} busy={fac.busy === p.id} />
            {s.error && <div role="alert" className="space-y-1 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs"><p className="font-medium text-destructive">{s.error}</p><p className="text-muted-foreground">Recovery: {s.recovery}</p>
              {p.id === "repos" && <Button size="sm" variant="outline" disabled={!ok.allow} onClick={() => act.descope()}>Descope billing-batch (record as a limitation)</Button>}</div>}
            {s.limitation && <p className="text-xs text-warning">Limitation recorded: {s.limitation}</p>}
            {isOpen && (
              <div className="space-y-2 border-t pt-2">
                <div className="flex flex-wrap gap-3">{p.cfg.map((c) => (
                  <label key={c.key} className="flex items-center gap-1.5 text-xs">{c.label}<select className="h-8 rounded-md border bg-background px-1.5" value={s.config[c.key]} disabled={!ok.allow || !!fac.busy} onChange={(e) => act.setProvConfig(p.id, c.key, e.target.value)}>{c.options.map((o) => <option key={o}>{o}</option>)}</select></label>))}</div>
                <p className="text-xs text-muted-foreground">Needs permission <span className="font-mono">{p.permission}</span> · depends on {p.deps.length ? p.deps.map((d) => PROV.find((q) => q.id === d)!.label).join(", ") : "nothing"}. Changing a setting resets this item to Configured.</p>
                <ul className="space-y-0.5 font-mono text-[11px]" aria-label="Execution record">{s.records.length === 0 && <li className="text-muted-foreground">No execution yet.</li>}{s.records.map((r, i) => <li key={i} className={r.ok ? "" : "text-destructive"}>{r.at} {r.ok ? "ok " : "FAIL"} {r.step}: {r.detail}</li>)}</ul>
              </div>)}
          </li>);})}</ul>
      <section className="space-y-2"><Eyebrow>Dependency map</Eyebrow><DepMap /></section>
      <MockNote>Provisioning is simulated. Targets are not touched. The failures and their fixes follow real rules over your configuration. Infrastructure-as-code export is not built.</MockNote>
      <span className="hidden"><Ban /></span>
    </div>
  );
}
