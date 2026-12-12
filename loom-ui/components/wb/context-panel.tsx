"use client";
import { tabKeys } from "@/lib/wb/tab-keys";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { AGENTS, DIFF, EDGES, IMPACT, NODES, UNKNOWNS } from "@/lib/wb/data";
import { ACTION_LABEL, decide, ROLES } from "@/lib/wb/policy";
import { useWb } from "@/lib/wb/store";
import type { Action } from "@/lib/wb/types";
import { ExtensionSlot } from "./view-misc";
import { Eyebrow, Prov, StatusPill, TaskPill } from "./atoms";

const LABEL: Record<string, string> = { context: "Context", evidence: "Evidence", decisions: "Decisions", risks: "Risks", permissions: "Permissions", artefacts: "Artefacts" };
/** Which tab matters most for the current canvas. The panel adapts; the user can still pick any tab. */
const RELEVANT: Record<string, string> = { map: "context", plan: "risks", execution: "context", code: "artefacts", verify: "evidence", delivery: "evidence", agents: "permissions", extensions: "permissions" };

export function useRightTabs() {
  const { layout, extensions, dom, ws } = useWb();
  const core = layout.rightTabs.filter((t) => LABEL[t]);
  const ext = extensions.filter((e) => dom.ext.includes(e.id)).flatMap((e) => (e.contributes.panels ?? []).map((p) => ({ id: p.id, label: p.label, comp: p.component, ext: e.id })));
  const rel = RELEVANT[ws.view];
  const ordered = rel && core.includes(rel) ? [rel, ...core.filter((t) => t !== rel)] : core;
  return { core: ordered, ext };
}

export function ContextPanel() {
  const { ws, act, dom, rt, prefs } = useWb();
  const { core, ext } = useRightTabs();
  const tab = ws.rightTab;
  const current = core.includes(tab) || ext.some((e) => e.id === tab) ? tab : core[0];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="tablist" aria-label="Context panel" className="flex shrink-0 overflow-x-auto border-b" onKeyDown={tabKeys}>
        {core.map((t) => (
          <button key={t} role="tab" id={`ctx-tab-${t}`} aria-selected={current === t} aria-controls="ctx-body" onClick={() => act.setRightTab(t)}
            className={cn("relative h-10 shrink-0 px-3 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", current === t && "text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-foreground")}>
            {LABEL[t]}{t === "evidence" && dom.evidence.some((e) => e.state === "needs-review" || e.state === "failed") && <span className="ml-1 text-warning" aria-label="needs attention">●</span>}
          </button>))}
        {ext.map((e) => (
          <button key={e.id} role="tab" aria-selected={current === e.id} onClick={() => act.setRightTab(e.id)} className={cn("relative h-10 shrink-0 px-3 text-xs font-medium text-muted-foreground hover:text-foreground", current === e.id && "text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-foreground")}>{e.label}<span className="ml-1 font-mono text-[9px] text-muted-foreground">ext</span></button>))}
      </div>
      <div id="ctx-body" role="tabpanel" className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 text-sm">
        {current === "context" && <ContextTab />}
        {current === "evidence" && <EvidenceTab />}
        {current === "decisions" && <DecisionsTab />}
        {current === "risks" && <RisksTab />}
        {current === "permissions" && <PermissionsTab />}
        {current === "artefacts" && <ArtefactsTab />}
        {ext.filter((e) => e.id === current).map((e) => <ExtensionSlot key={e.id} componentId={e.comp} extId={e.ext} />)}
      </div>
      <p className="shrink-0 border-t px-4 py-2 text-[11px] text-muted-foreground">{ROLES[prefs.role].label} · {rt.status === "idle" ? "no agents running" : `agents ${rt.status}`}</p>
    </div>
  );
}

function ContextTab() {
  const { ws, dom, rt, act } = useWb();
  const [asking, setAsking] = useState<string | null>(null);
  const n = NODES.find((x) => x.id === ws.node);
  const edges = n ? EDGES.filter((e) => e.from === n.id || e.to === n.id) : [];
  const open = UNKNOWNS.filter((u) => !dom.resolved.includes(u.id));
  const active = Object.entries(rt.tasks).filter(([, t]) => t.state === "running" || t.state === "claimed" || t.state === "failed");
  return (
    <>
      {n ? (
        <section className="space-y-2"><Eyebrow>Selected</Eyebrow><p className="text-base font-semibold">{n.label}</p><p className="text-muted-foreground">{n.sub}</p>
          <Prov fact={n.fact} full />
          {n.fact.note && <p className="text-xs text-muted-foreground">{n.fact.note}</p>}
          <ul className="space-y-1 pt-1 text-xs">{edges.map((e) => <li key={e.from + e.to} className="flex gap-1.5"><span className="font-mono text-muted-foreground">{e.from === n.id ? "→" : "←"}</span><span>{e.label} {NODES.find((x) => x.id === (e.from === n.id ? e.to : e.from))?.label}</span></li>)}</ul>
          <div className="flex flex-wrap gap-2 pt-1">
            {IMPACT[n.id] && <Button size="sm" variant="outline" className="h-8" onClick={() => act.setImpact(n.id)}>Show impact</Button>}
            <Button size="sm" variant="outline" className="h-8" onClick={() => act.setInput(`What do we know about ${n.label}? `)}>Ask about this</Button></div></section>
      ) : <section><Eyebrow>Project</Eyebrow><p className="mt-1">acme/customer-api</p><p className="text-muted-foreground">{dom.analysis === "done" ? "Select an element on the map to see its provenance." : "Not analysed yet."}</p></section>}

      {dom.analysis === "done" && (
        <section className="space-y-2"><Eyebrow>Open unknowns · {open.length}</Eyebrow>
          {open.length === 0 && <p className="text-muted-foreground">All resolved.</p>}
          <ul className="space-y-3">{open.map((u) => (<li key={u.id} className="space-y-1.5"><p>{u.question}</p>
            {asking === u.id ? <div className="space-y-1.5 rounded-md border p-2"><p className="text-xs text-muted-foreground">You would be recording this as true, under your role:</p><p className="text-xs">{u.resolvesTo}</p>
              <div className="flex flex-wrap gap-2"><Button size="sm" className="h-8" onClick={() => { act.confirmUnknown(u.id); setAsking(null); }}>Yes, record it</Button><Button size="sm" variant="outline" className="h-8" onClick={() => setAsking(null)}>Cancel</Button></div></div>
              : <Button size="sm" variant="outline" className="h-8" onClick={() => setAsking(u.id)}>Review proposed answer</Button>}</li>))}</ul>
          {dom.resolved.length > 0 && <p className="text-xs text-success">✓ {dom.resolved.length} confirmed by a person</p>}</section>
      )}
      {active.length > 0 && (
        <section className="space-y-2"><Eyebrow>Current tasks</Eyebrow><ul className="space-y-1.5">{active.map(([id, t]) => <li key={id} className="flex items-center gap-2"><span className="font-mono text-xs">{id}</span><span className="flex-1 text-muted-foreground">{AGENTS.find((a) => a.id === t.agent)?.name}</span><TaskPill state={t.state} /></li>)}</ul></section>
      )}
      {dom.learned && <section className="space-y-1"><Eyebrow>Learned from this work item</Eyebrow><ul className="list-disc space-y-1 pl-5 text-xs"><li>GET /customers rejects limit outside 1–100 (verified by contract test).</li><li>customer-web pact now covers the missing-limit default.</li><li>api/handlers has validation tests.</li></ul></section>}
    </>
  );
}

function EvidenceTab() {
  const { dom, act } = useWb();
  return (
    <section className="space-y-2"><Eyebrow>Evidence</Eyebrow>
      <ul className="space-y-2">{dom.evidence.map((e) => <li key={e.id}><button className="flex w-full items-center gap-2 text-left hover:underline" onClick={() => { act.openEvidence(e.id); act.setView("verify"); }}><span className="min-w-0 flex-1 truncate">{e.label}</span><StatusPill state={e.state} /></button></li>)}</ul>
      <p className="text-xs text-muted-foreground">Required by organisation policy. This tab cannot be hidden.</p></section>
  );
}

function DecisionsTab() {
  const { dom, act, can } = useWb();
  const [t, setT] = useState(""); const ok = can("remember");
  return (
    <section className="space-y-3"><Eyebrow>Decisions</Eyebrow>
      <ul className="space-y-3">{dom.decisions.map((d) => <li key={d.id}><p className="font-medium">{d.title}</p><p className="text-xs text-muted-foreground">{d.why} · {d.by} · {d.at}</p></li>)}</ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act.remember(t, ""); setT(""); }}>
        <Input aria-label="Record a decision" placeholder="Record a decision…" value={t} onChange={(e) => setT(e.target.value)} disabled={!ok.allow} /><Button size="sm" type="submit" variant="outline" disabled={!ok.allow || !t.trim()}>Remember</Button></form>
      {!ok.allow && <p className="text-xs text-warning">{ok.reason}</p>}</section>
  );
}

function RisksTab() {
  const { dom, ws } = useWb();
  const impact = IMPACT[ws.impact ?? "list"];
  return (
    <>
      <section className="space-y-2"><Eyebrow>Change risks (map)</Eyebrow><ul className="list-disc space-y-1.5 pl-5">{impact.risks.map((r) => <li key={r}>{r}</li>)}</ul></section>
      {dom.plan && <section className="space-y-2"><Eyebrow>Plan risks</Eyebrow><ul className="space-y-2">{dom.plan.risks.map((r) => <li key={r.id}><b className="capitalize">{r.level}</b>: {r.text}<span className="block text-xs text-muted-foreground">{r.mitigation}</span></li>)}</ul></section>}
    </>
  );
}

function PermissionsTab() {
  const { prefs } = useWb();
  const all = Object.keys(ACTION_LABEL) as Action[];
  return (
    <>
      <section className="space-y-2"><Eyebrow>You · {ROLES[prefs.role].label}</Eyebrow>
        <ul className="space-y-1">{all.map((a) => { const ok = decide(prefs.role, a).allow; return <li key={a} className="flex items-center gap-2 text-xs"><span aria-hidden className={ok ? "text-success" : "text-muted-foreground"}>{ok ? "✓" : "✕"}</span><span className={ok ? "" : "text-muted-foreground"}>{ACTION_LABEL[a]}</span><span className="ml-auto text-muted-foreground">{ok ? "allowed" : "not allowed"}</span></li>; })}</ul>
        <p className="text-xs text-muted-foreground">Decided by the policy service. This screen only displays the answer.</p></section>
      <section className="space-y-2"><Eyebrow>Agents</Eyebrow><ul className="space-y-2 text-xs">{AGENTS.map((a) => <li key={a.id}><b>{a.name}</b>: may {a.tools.join(", ")}. <span className="text-muted-foreground">Not: {a.denied.join(", ")}.</span></li>)}</ul></section>
    </>
  );
}

function ArtefactsTab() {
  const { dom, act } = useWb();
  return (
    <section className="space-y-2"><Eyebrow>Related artefacts</Eyebrow>
      <ul className="space-y-1.5">
        <li><button className="hover:underline" onClick={() => act.setView("map")}>Software map {dom.analysis === "done" ? "" : "(not built)"}</button></li>
        <li><button className="hover:underline" onClick={() => act.setView("plan")}>Plan {dom.plan ? `(${dom.planStatus})` : "(none)"}</button></li>
        {DIFF.map((d) => <li key={d.path}><button className="break-all text-left font-mono text-xs hover:underline" onClick={() => act.setView("code")}>{d.path}</button></li>)}
        <li><button className="hover:underline" onClick={() => act.setView("delivery")}>Delivery package {dom.delivery === "none" ? "(not ready)" : `(${dom.delivery})`}</button></li>
      </ul></section>
  );
}
