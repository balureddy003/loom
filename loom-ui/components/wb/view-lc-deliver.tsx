"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { canaryMetrics, CANARY, EFFORT_DAYS, HERITAGE_SCENARIOS, PRESERVE_THRESHOLD, gateBlock, relChecks, SLI, type Env } from "@/lib/wb/lifecycle-data";
import { useWb } from "@/lib/wb/store";
import { IMPACT } from "@/lib/wb/data";
import { Head, LcNote, MockNote, Sect, Wrap } from "./lc-atoms";

const ENVS: Env[] = ["development", "staging", "production"];
export function Release() {
  const { lc, lcc, act, can } = useWb(); const prep = can("release.prepare").allow, appr = can("delivery.approve").allow, prod = can("release.prod").allow;
  const r = lc.rel; const checks = relChecks(r, lcc);
  const next = CANARY.find((x) => x > r.canary); const live = r.started && !r.deployed.includes("production") && !r.halted;
  const impact = IMPACT["list"] ?? IMPACT[Object.keys(IMPACT)[0]];
  return (
    <Wrap>
      <Head eyebrow="Release · customer-api 1.8.0" title="Promote one environment at a time, with evidence" need="release.prepare">Production needs an explicit approval from an authorised person. The pipeline deploys on that approval. Agents recommend; they do not deploy.</Head>
      <LcNote />
      <Sect title="Prerequisites">
        <ul className="divide-y rounded-md border text-sm" aria-label="Release prerequisites">{checks.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 p-2.5"><span className={c.ok ? "text-success" : "text-muted-foreground"} aria-hidden>{c.ok ? "✓" : "○"}</span><span className="min-w-0 flex-1">{c.label}<span className="block text-xs text-muted-foreground">{c.why}</span></span>
          {c.id === "impact" && !c.ok && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.prepare", { step: "impact" })}>Assess impact</Button>}
          {c.id === "notes" && r.notes === "none" && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.prepare", { step: "notes" })}>Draft notes</Button>}
          {c.id === "notes" && r.notes === "draft" && <Button size="sm" disabled={!appr} onClick={() => act.lc("rel.notes")}>Approve notes</Button>}
          {c.id === "build" && !c.ok && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.prepare", { step: "build" })}>Build</Button>}
          {c.id === "rollback" && !c.ok && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.prepare", { step: "rollback" })}>Record plan</Button>}</li>)}</ul></Sect>
      {r.impact && <Sect title="Change impact"><ul className="list-disc space-y-0.5 pl-5 text-sm"><li>customer-web: verified consumer; its contract tests pass.</li><li>billing-batch: inferred consumer. It may send a limit above 100 and would receive 422. Tell its steward before production.</li>{impact?.risks.slice(0, 1).map((x) => <li key={x}>{x}</li>)}</ul></Sect>}
      <Sect title="Environments">
        <ul className="grid gap-3 md:grid-cols-3">{ENVS.map((e) => {
          const dep = r.deployed.includes(e), apd = r.approved.includes(e), shut = gateBlock(r, lcc, e);
          return (
            <li key={e} className="space-y-2 rounded-md border p-3 text-sm"><div className="flex items-center gap-2"><b className="capitalize">{e}</b><Badge variant={dep ? "success" : "secondary"}>{dep ? "Running 1.8.0" : "Not deployed"}</Badge></div>
              <p className="text-xs text-muted-foreground">{e === "development" ? "Pipeline deploys when the build exists." : e === "staging" ? "Needs approval and a development deployment." : "Needs approval by an authorised person, staging first, then a canary."}</p>
              <div className="flex flex-wrap gap-1.5">
                {e !== "development" && !apd && !dep && <Button size="sm" variant="outline" disabled={!!shut || (e === "production" ? !prod : !appr)} onClick={() => act.lc("rel.approve", { env: e })}>Approve {e}</Button>}
                {apd && !dep && <Badge variant="outline">Approved</Badge>}
                {!dep && !(e === "production" && live) && <Button size="sm" disabled={!!shut || !prep || (e !== "development" && !apd)} onClick={() => act.lc("rel.deploy", { env: e })}>{e === "production" ? "Start canary" : "Deploy"}</Button>}
                {dep && !r.post.includes(e) && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.post", { env: e })}>Validate after deploy</Button>}{dep && r.post.includes(e) && <Badge variant="success">Validated</Badge>}
                {e === "production" && dep && <Button size="sm" variant="outline" disabled={!prod} onClick={() => act.lc("rel.rollback")}>Roll back</Button>}</div>
              {shut && !dep && <p className="text-xs text-warning">Factory gate closed: {shut}</p>}
              {e === "production" && lcc.gates.production && <label className="flex items-start gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={r.gateSim} disabled={!prod} onChange={() => act.lc("rel.gatesim")} />Simulation control: treat the production gate as open</label>}
              {e === "production" && !prod && <p className="text-xs text-warning">Your role cannot authorise production.</p>}</li>);})}</ul></Sect>
      {(r.approved.includes("production") || r.started || r.halted) && <Sect title="Progressive deployment (canary)">
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <ol className="flex gap-2 text-xs" aria-label="Canary steps">{CANARY.map((p) => <li key={p} className={cn("rounded border px-2 py-1", r.canary >= p && !r.halted ? "border-success/50 text-success" : r.halted && r.canary === p ? "border-destructive/50 text-destructive" : "text-muted-foreground")}>{p}%{r.canary >= p ? ` · ${canaryMetrics(p, r.fault).errorRate.toFixed(1)}% errors` : ""}</li>)}</ol>
          {r.halted && <p role="alert" className="text-sm text-destructive">{r.halted}</p>}
          <div className="flex flex-wrap items-center gap-2">{!r.deployed.includes("production") && !r.halted && live && next && <Button size="sm" disabled={!prep} onClick={() => act.lc("rel.canary")}>Advance to {next}%</Button>}{r.halted && <Button size="sm" variant="outline" disabled={!prep} onClick={() => act.lc("rel.reset")}>Reset canary</Button>}
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={r.fault} onChange={() => act.lc("rel.fault")} />Simulation control: inject a fault into the canary</label></div></div></Sect>}
      <Sect title="Release evidence"><p className="text-sm text-muted-foreground">{checks.filter((c) => c.ok).length} of {checks.length} prerequisites met. {r.deployed.length ? `Deployed: ${r.deployed.join(", ")}.` : "Nothing deployed."} {r.rolledBack ? "A rollback happened." : ""}</p></Sect>
      <MockNote>Deployments, metrics and canary results are simulated. The prerequisite rules, ordering of environments, explicit production authorisation and automatic halt are real. No real pipeline is called.</MockNote>
      <span className="hidden">{HERITAGE_SCENARIOS}{PRESERVE_THRESHOLD}{EFFORT_DAYS.S}</span>
    </Wrap>
  );
}

export function SoftwareOps() {
  const { lc, act, can, journey } = useWb(); const run = can("ops.act").allow, appr = can("ops.approve").allow;
  return (
    <Wrap>
      <Head eyebrow={`Operate · customer-api ${lc.rel.deployed.includes("production") ? "1.8.0" : "1.7.0"} in production`} title="Health, incidents and what to do about them" need="ops.act">Agents investigate and recommend. Medium and high-impact actions wait for a person with approval rights.</Head>
      <LcNote />
      {journey && <section aria-label="Linked accepted change" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Accepted change · {journey.factoryName} ({journey.factoryPhase})</p><p className="mt-1 font-medium">#{journey.id} · {journey.title}</p><p className="text-muted-foreground">{journey.outcome}</p>{journey.receipt && <p className="mt-1 text-xs text-muted-foreground">Example receipt {journey.receipt} · local demo record</p>}</section>}
      <Sect title="Service indicators (example)"><ul className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-3">{SLI.map((s) => <li key={s.n} className="bg-background p-3 text-sm"><b>{s.n}</b><br /><span className="font-mono">{s.v}</span> <span className="text-xs text-muted-foreground">objective {s.slo}</span></li>)}</ul></Sect>
      <Sect title="Incidents">
        {lc.incidents.map((i) => (
          <article key={i.id} className="space-y-2 rounded-md border p-3 text-sm" aria-label={`Incident ${i.id}`}>
            <div className="flex flex-wrap items-center gap-2"><b>{i.id}</b><Badge variant="outline">{i.sev}</Badge><Badge variant={i.state === "resolved" ? "success" : "warning"}>{i.state}</Badge><span className="min-w-0 flex-1">{i.title}</span>
              {(i.state === "open") && <Button size="sm" disabled={!run} onClick={() => act.lc("ops.investigate", { id: i.id })}>Investigate</Button>}</div>
            {i.hyps.length > 0 && <ul className="space-y-1 text-xs">{i.hyps.map((h) => <li key={h.id}><span className={cn("mr-1 font-medium", h.status === "inferred" ? "text-warning" : "text-muted-foreground")}>{h.status}</span>{h.text}<span className="block text-muted-foreground">{h.evidence}</span></li>)}</ul>}
            {i.actions.length > 0 && <ul className="divide-y rounded border text-xs" aria-label="Recommended actions">{i.actions.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 p-2"><span className="min-w-0 flex-1">{a.text}<span className="ml-2 text-muted-foreground">{a.impact} impact</span></span>
                {a.state === "proposed" && <Button size="sm" variant="outline" className="h-7" disabled={!run} onClick={() => act.lc("ops.act", { id: i.id, act: a.id })}>{a.impact === "low" ? "Run" : "Request approval"}</Button>}
                {a.state === "pending-approval" && <><Badge variant="warning">Needs approval</Badge><Button size="sm" className="h-7" disabled={!appr} onClick={() => act.lc("ops.approve", { id: i.id, act: a.id, ok: true })}>Approve</Button><Button size="sm" variant="outline" className="h-7" disabled={!appr} onClick={() => act.lc("ops.approve", { id: i.id, act: a.id, ok: false })}>Decline</Button></>}
                {a.state === "done" && <Badge variant="success">Done</Badge>}{a.state === "declined" && <Badge variant="secondary">Declined</Badge>}</li>))}</ul>}
            {i.rca && <p className="text-xs"><b>Root cause:</b> {i.rca}</p>}
            {i.state === "resolved" && !i.halt && (() => {
              const requirement = lc.reqs.find((r) => r.origin === "incident" && r.source.includes(i.id));
              const linked = journey?.followups.some((f) => f.kind === "incident" && f.id === i.id);
              return requirement
                ? <Button size="sm" variant="outline" onClick={() => act.setView("l-req")}>{linked ? "Review linked requirement" : "Review existing incident requirement"} {requirement.id}</Button>
                : <Button size="sm" variant="outline" disabled={!can("req.edit").allow} onClick={() => act.lc("ops.req", { id: i.id })}>Create a requirement from this incident</Button>;
            })()}
          </article>))}
      </Sect>
      <div><Button variant="outline" onClick={() => act.setView("l-evolve")}>Review evolution findings</Button></div>
      <MockNote>Telemetry, the incident and its diagnosis are scripted. The approval boundary by impact, the rollback consequence and the feedback into requirements are real.</MockNote>
    </Wrap>
  );
}

export function Evolution() {
  const { lc, act, can, journey } = useWb(); const ed = can("req.edit").allow; const [note, setNote] = useState<Record<string, string>>({});
  const score = (f: { value: number; effort: "S" | "M" | "L" }) => +(f.value / EFFORT_DAYS[f.effort]).toFixed(1);
  const list = [...lc.findings].sort((a, b) => score(b) - score(a));
  return (
    <Wrap>
      <Head eyebrow="Evolve · software evolution" title="What should change next, ranked by value for effort" need="req.edit">Findings come from scans and operations. Promoting one creates a requirement, so improvement goes through the same lifecycle.</Head>
      <LcNote />
      {journey?.stage === "accepted" && <p className="rounded-md border p-3 text-sm">Accepted change #{journey.id} · {journey.title}. Promoted findings will be linked to this change.</p>}
      <ul className="divide-y rounded-md border" aria-label="Findings">{list.map((f) => (
        <li key={f.id} className="space-y-1.5 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{f.kind}</Badge><Badge variant={f.sev === "high" ? "destructive" : "secondary"}>{f.sev}</Badge><span className="font-mono text-xs text-muted-foreground">value {f.value} · effort {f.effort} · score {score(f)}</span>
            {f.state === "promoted" && <><Badge variant="success">Promoted as {f.req}</Badge><Button size="sm" variant="outline" onClick={() => act.setView("l-req")}>Review promoted requirement</Button></>}{f.state === "dismissed" && <Badge variant="secondary">Dismissed</Badge>}</div>
          <p>{f.text}</p><p className="text-xs text-muted-foreground">{f.source}{f.needsPreserve ? " · Heritage: needs behavioural evidence first" : ""}{f.note ? ` · reason: ${f.note}` : ""}</p>
          {f.state === "open" && <div className="flex flex-wrap items-center gap-2"><Button size="sm" disabled={!ed} onClick={() => act.lc("evo.promote", { id: f.id })}>Promote to requirement</Button>
            <input aria-label={`Reason to dismiss ${f.id}`} placeholder="Reason" className="h-8 rounded-md border bg-background px-2 text-xs" value={note[f.id] ?? ""} onChange={(e) => setNote({ ...note, [f.id]: e.target.value })} /><Button size="sm" variant="outline" disabled={!ed} onClick={() => act.lc("evo.dismiss", { id: f.id, note: note[f.id] })}>Dismiss</Button></div>}</li>))}</ul>
      <p className="text-xs text-muted-foreground">Heritage modernisation needs at least {Math.ceil(PRESERVE_THRESHOLD * HERITAGE_SCENARIOS)} of {HERITAGE_SCENARIOS} behaviours captured. You can see how many in Software estate.</p>
      <MockNote>Findings are scripted. Ranking, the Heritage precondition, mandatory dismissal reasons and promotion into requirements are real.</MockNote>
    </Wrap>
  );
}
