"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { COST_CATS, costOf, DELIVERED, HOURLY, LEVELS, lrank, maxFor, fromApproved, wfStats, type Env, type Wf } from "@/lib/wb/lifecycle-data";
import { PROV } from "@/lib/wb/factory-data";
import { ROLES, ACTION_LABEL } from "@/lib/wb/policy";
import { useWb } from "@/lib/wb/store";
import type { Action, RoleId } from "@/lib/wb/types";
import { Eyebrow } from "./atoms";
import { Head, LcNote, MockNote, money, Sect, Wrap } from "./lc-atoms";

export function FactoryOps() {
  const { fac, rt, dom, lc, act, can, kn } = useWb(); const run = can("factory.commission").allow;
  const [lvl, setLvl] = useState<"factory" | "project">("factory");
  const denied = dom.audit.filter((a) => !a.allowed).length;
  const validated = Object.values(fac.prov).filter((p) => p.level === "validated").length;
  const delivered = DELIVERED.filter((d) => d.wf !== "traditional"); const ok = delivered.filter((d) => d.success).length;
  const tiles = [
    ["Infrastructure items validated", `${validated} of 12`, validated === 12], ["Model provider", lc.outage ? "Unavailable" : "Available", !lc.outage], ["Agents", rt.status === "running" ? "Running" : rt.status === "blocked" ? "Blocked" : "Idle", rt.status !== "blocked"],
    ["Knowledge sources", kn.ingested ? `${kn.sources.filter((s) => s.status.startsWith("connected") || s.status === "synced").length} connected` : "None connected", kn.ingested],
  ] as const;
  return (
    <Wrap>
      <Head eyebrow="Factory operations centre" title="Is the factory healthy, and what is it costing?">Factory-level and project-level views. Policy violations and audit history are counted from this session's real policy checks; the throughput numbers are examples.</Head>
      <LcNote />
      <div className="flex gap-2" role="group" aria-label="Scope"><Button size="sm" variant={lvl === "factory" ? "default" : "outline"} onClick={() => setLvl("factory")}>Factory</Button><Button size="sm" variant={lvl === "project" ? "default" : "outline"} onClick={() => setLvl("project")}>Project: customer-platform</Button></div>
      <ul className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-2 lg:grid-cols-4" aria-label="Health">{tiles.map(([n, v, good]) => <li key={n} className="bg-background p-3 text-sm"><span className="text-xs text-muted-foreground">{n}</span><br /><b className={good ? "" : "text-warning"}>{v}</b></li>)}</ul>
      {lc.alerts.length > 0 && <Sect title="Alerts"><ul className="space-y-1">{lc.alerts.map((a) => <li key={a} role="alert" className="flex flex-wrap items-center gap-2 rounded-md border border-warning/50 bg-warning/10 p-2 text-sm"><span className="min-w-0 flex-1">{a}</span><Button size="sm" variant="outline" disabled={!run} onClick={() => act.lc("fops.ack", { alert: a })}>Acknowledge</Button></li>)}</ul></Sect>}
      <Sect title="Measures">
        <dl className="grid gap-px overflow-hidden rounded-md border bg-border text-sm sm:grid-cols-3">
          {[["Cost per task", "4.1 units (example)"], ["Cost per successful delivery", `${money(delivered.reduce((a, d) => a + costOf(d), 0) / Math.max(1, ok))} (example)`], ["Failure rate", `${Math.round((1 - ok / delivered.length) * 100)}% (example)`],
            ["Human intervention", `${(delivered.reduce((a, d) => a + d.interventions, 0) / delivered.length).toFixed(1)} steps per task (example)`], ["Token use, 7 days", lvl === "factory" ? "1.9M (example)" : "0.7M (example)"], ["Policy violations this session", `${denied} (real: refused actions)`],
            ["Security events", "0 (example)"], ["Queue", lvl === "factory" ? "3 queued, 1 running (example)" : "1 queued, 0 running (example)"], ["Capacity", "2 of 4 runner slots in use (example)"]].map(([k, v]) => <div key={k} className="bg-background p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}</dl></Sect>
      <Sect title="Dependency health (from provisioning)"><ul className="flex flex-wrap gap-1.5 text-xs">{PROV.map((p) => <li key={p.id} className={cn("rounded border px-2 py-0.5", fac.prov[p.id].level === "validated" ? "border-success/40 text-success" : fac.prov[p.id].level === "failed" ? "border-destructive/40 text-destructive" : "text-muted-foreground")}>{p.label}: {fac.prov[p.id].level}</li>)}</ul></Sect>
      <Sect title="Failure drill">
        <div className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm"><Button size="sm" variant="outline" disabled={!run} onClick={() => act.lc("fops.outage")}>{lc.outage ? "Restore model provider" : "Simulate a model outage"}</Button>
          <span className="text-xs text-muted-foreground">The outcome follows your gateway configuration: {fac.prov.gateway.config.fallback === "secondary model" ? "a fallback route exists, so work continues at higher cost" : "no fallback route is configured, so agent work stops"}.</span></div></Sect>
      <Sect title="Audit history"><ol className="max-h-56 space-y-0.5 overflow-y-auto rounded-md border p-2 font-mono text-[11px]" aria-label="Audit history">{[...dom.audit.map((a) => `${a.at} ${a.who}: ${a.action} ${a.allowed ? "allowed" : "REFUSED"}`), ...lc.log.map((l) => `${l.at} ${l.by}: ${l.text}`)].slice(0, 30).map((t, i) => <li key={i}>{t}</li>)}{dom.audit.length + lc.log.length === 0 && <li className="text-muted-foreground">Nothing yet.</li>}</ol></Sect>
      <MockNote>Throughput, token and queue figures are examples. Provisioning health, the outage outcome, policy violations and audit history come from this session's state.</MockNote>
      <span className="hidden">{HOURLY}</span>
    </Wrap>
  );
}

export function FactoryEvolve() {
  const { lc, act, can } = useWb(); const run = can("factory.commission").allow, ap = can("evolve.approve").allow;
  return (
    <Wrap>
      <Head eyebrow="Factory evolution" title="Improve the factory with measured, reversible changes">Each change is measured before it is approved, versioned, and can be rolled back. Autonomy levels never change silently.</Head>
      <LcNote />
      <p className="text-sm">Current configuration: <b className="font-mono">{lc.version}</b></p>
      {lc.exps.map((x) => (
        <section key={x.id} className="space-y-2 rounded-md border p-3 text-sm" aria-label={x.title}>
          <div className="flex flex-wrap items-center gap-2"><b>{x.title}</b><Badge variant="outline">{x.area}</Badge><Badge variant={x.state === "approved" ? "success" : x.state === "rolled-back" ? "secondary" : "warning"}>{x.state}</Badge>{x.verdict && <Badge variant={x.verdict === "improved" ? "success" : x.verdict === "regressed" ? "destructive" : "warning"}>{x.verdict}</Badge>}{x.version && <span className="font-mono text-xs">{x.version}</span>}</div>
          <p className="text-xs text-muted-foreground">Hypothesis: {x.hypothesis}.{x.touchesAutonomy ? " Changes an approved autonomy level: needs re-commissioning." : ""}{x.touchesModel ? " Changes a model route: needs re-commissioning." : ""}</p>
          {x.state !== "proposed" && x.metrics.length > 0 && <table className="w-full text-xs" aria-label="Before and after"><thead className="text-left text-muted-foreground"><tr><th className="py-1 font-medium">Measure</th><th className="font-medium">Before</th><th className="font-medium">After</th></tr></thead><tbody>{x.metrics.map((m) => <tr key={m.n} className="border-t"><td className="py-1">{m.n}</td><td className="font-mono">{m.before}</td><td className={cn("font-mono", m.better === true ? "text-success" : m.better === false ? "text-destructive" : "")}>{m.after}</td></tr>)}</tbody></table>}
          <div className="flex flex-wrap gap-2">{x.state === "proposed" && <Button size="sm" disabled={!run} onClick={() => act.lc("fev.run", { id: x.id })}>Run controlled comparison</Button>}
            {x.state === "measured" && <Button size="sm" disabled={!ap} onClick={() => act.lc("fev.approve", { id: x.id })}>Approve{x.touchesAutonomy ? " and mark commissioning stale" : ""}</Button>}
            {x.state === "approved" && <Button size="sm" variant="outline" disabled={!ap} onClick={() => act.lc("fev.rollback", { id: x.id })}>Roll back</Button>}{(x.state === "measured") && !ap && <span className="text-xs text-warning">Your role cannot approve factory changes.</span>}</div>
        </section>))}
      <MockNote>Measurements are scripted comparisons on past tasks. Versioning, the no-regression rule, rollback and the automatic stale-commissioning effect for autonomy and model changes are real.</MockNote>
    </Wrap>
  );
}

const WF: Wf[] = ["traditional", "assisted", "autonomous"]; const WFL = { traditional: "Traditional", assisted: "AI-assisted", autonomous: "Autonomous" };
export function Economics() {
  const stats = WF.map(wfStats);
  const best = [...stats].sort((a, b) => b.qap - a.qap)[0];
  return (
    <Wrap>
      <Head eyebrow="Economics" title="The full cost of delivering a verified change">Success is verified, sustainable outcomes. Lines of code and the number of agent runs are not measured.</Head>
      <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[560px] text-sm" aria-label="Workflow comparison"><thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2 font-medium">Measure (example data, 4 deliveries each)</th>{stats.map((s) => <th key={s.wf} className="p-2 font-medium">{WFL[s.wf]}</th>)}</tr></thead>
        <tbody>{([["Cost per task", (s: typeof stats[0]) => money(s.perTask)], ["Cost per verified change", (s) => money(s.perVerified)], ["Lead time (days)", (s) => s.lead.toFixed(1)], ["Cycle time (days)", (s) => s.cycle.toFixed(1)], ["Rework rate", (s) => `${Math.round(s.reworkRate * 100)}%`], ["Defect escape rate", (s) => `${Math.round(s.escapeRate * 100)}%`], ["Human interventions per task", (s) => s.interventions.toFixed(1)], ["Agent success rate", (s) => s.wf === "traditional" ? "n/a" : `${Math.round(s.success * 100)}%`], ["Quality-adjusted productivity", (s) => s.qap.toFixed(2)]] as [string, (s: typeof stats[0]) => string][]).map(([l, f]) => <tr key={l} className="border-t"><td className="p-2">{l}</td>{stats.map((s) => <td key={s.wf} className="p-2 font-mono text-xs">{f(s)}</td>)}</tr>)}</tbody></table></div>
      <p className="text-sm">Highest quality-adjusted productivity here: <b>{WFL[best.wf]}</b>. Quality-adjusted productivity is verified changes without an escaped defect, divided by total cost, times 10,000. Defect escapes and rework are counted, so cheap and wrong scores low.</p>
      <Sect title="Where the cost goes (all deliveries)">
        <ul className="space-y-1" aria-label="Cost by category">{(() => { const tot = DELIVERED.reduce((a, d) => a + costOf(d), 0); return COST_CATS.map((c) => { const v = DELIVERED.reduce((a, d) => a + c.f(d), 0); return <li key={c.k} className="flex items-center gap-2 text-xs"><span className="w-44 shrink-0">{c.label}</span><span className="h-2 flex-1 overflow-hidden rounded bg-muted"><span className="block h-full bg-foreground/60" style={{ width: `${(v / tot) * 100}%` }} /></span><span className="w-20 text-right font-mono">{Math.round((v / tot) * 100)}%</span></li>; }); })()}</ul></Sect>
      <p className="text-xs text-muted-foreground">Human time is priced at {HOURLY} units per hour: an assumption. The sample is twelve scripted deliveries, far too small to conclude anything about a real organisation.</p>
      <MockNote>All delivery history is scripted. The metric definitions and arithmetic are real and are the ones an actual feed would use.</MockNote>
    </Wrap>
  );
}

export function Governance() {
  const { lc, act, can, autonomyRows, prefs, dom, kn } = useWb(); const ed = can("policy.edit").allow;
  const gov = lc.gov ?? fromApproved(autonomyRows);
  const envs: Env[] = ["development", "staging", "production"];
  const pending = [
    ...lc.adrs.filter((a) => a.state === "in-review").map((a) => ({ t: `${a.area === "ux" ? "UX" : "Architecture"} decision ${a.id} awaits review`, v: a.area === "ux" ? "l-ux" : "l-arch" })),
    ...lc.incidents.flatMap((i) => i.actions.filter((a) => a.state === "pending-approval").map((a) => ({ t: `Operations action awaits approval: ${a.text}`, v: "l-ops" }))),
    ...lc.exps.filter((x) => x.state === "measured").map((x) => ({ t: `Factory change awaits approval: ${x.title}`, v: "f-evolve" })),
    ...kn.docs.filter((d) => d.state === "under-review").map((d) => ({ t: `Document under review: ${d.title}`, v: "k-docs" })),
    ...lc.reqs.filter((r) => r.status === "draft").slice(0, 3).map((r) => ({ t: `Requirement ${r.id} awaits approval`, v: "l-req" })),
  ];
  const keyActions: Action[] = ["plan.approve", "execute", "delivery.approve", "release.prepare", "release.prod", "req.approve", "arch.review", "ops.approve", "evolve.approve", "policy.edit", "factory.accept"];
  return (
    <Wrap>
      <Head eyebrow="Governance" title="Who may do what, and how far agents may go" need="policy.edit">The server-side policy decides. This screen shows the decision; hiding a button is never the control.</Head>
      <LcNote />
      <Sect title="Autonomy by capability and environment">
        <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[640px] text-xs" aria-label="Autonomy policy"><thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2 font-medium">Capability</th>{envs.map((e) => <th key={e} className="p-2 font-medium capitalize">{e}</th>)}</tr></thead>
          <tbody>{autonomyRows.map((r) => <tr key={r.cap} className="border-t"><td className="p-2">{r.cap}</td>{envs.map((e) => { const max = maxFor(r, e); const cur = gov[r.cap]?.[e] ?? "Not approved"; return (
            <td key={e} className="p-2"><select aria-label={`${r.cap} in ${e}`} className="h-7 rounded border bg-background px-1" value={cur} disabled={!ed || max === "Prohibited"} onChange={(ev) => act.lc("gov.set", { cap: r.cap, env: e, level: ev.target.value })}>{(LEVELS as string[]).map((l) => <option key={l} value={l}>{l}</option>)}</select><span className="mt-0.5 block text-muted-foreground">ceiling {max}</span></td>);})}</tr>)}</tbody></table></div>
        <p className="text-xs text-muted-foreground">Levels: Assisted (agents recommend), Supervised (agents act with approval), Autonomous (agents act within bounds), Continuous (pre-authorised low-risk monitoring, development only). A level above the commissioning ceiling is refused.</p></Sect>
      <Sect title="Waiting for a decision">{pending.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is waiting.</p> : <ul className="divide-y rounded-md border text-sm" aria-label="Approvals queue">{pending.map((p) => <li key={p.t} className="flex items-center gap-2 p-2.5"><span className="min-w-0 flex-1">{p.t}</span><Button size="sm" variant="outline" onClick={() => act.setView(p.v)}>Open</Button></li>)}</ul>}</Sect>
      <Sect title="Roles and permissions">
        <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[720px] text-[11px]" aria-label="Role permissions"><thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2 font-medium">Role</th>{keyActions.map((a) => <th key={a} className="p-1.5 font-medium" title={ACTION_LABEL[a]}>{a}</th>)}</tr></thead>
          <tbody>{(Object.keys(ROLES) as RoleId[]).map((r) => <tr key={r} className={cn("border-t", r === prefs.role && "bg-accent")}><td className="p-2">{ROLES[r].label}{r === prefs.role ? " (you)" : ""}</td>{keyActions.map((a) => <td key={a} className="p-1.5 text-center">{ROLES[r].allow.includes(a) ? "✓" : "·"}</td>)}</tr>)}</tbody></table></div></Sect>
      <Sect title="Protections in force"><ul className="list-disc space-y-0.5 pl-5 text-sm"><li>The person who chooses an architecture option cannot approve it.</li><li>Production release needs an authorised person; agents do not deploy.</li><li>Destructive database changes are Prohibited at every level.</li><li>Changing autonomy or a model route marks commissioning stale.</li><li>{dom.audit.filter((a) => !a.allowed).length} action(s) were refused this session and are in the audit history.</li></ul></Sect>
      <MockNote>The policy service is a local mock with the same shape a server would have. Secrets management, data protection and environment isolation appear only as commissioning checks here.</MockNote>
      <span className="hidden"><Eyebrow>x</Eyebrow></span>
    </Wrap>
  );
}
