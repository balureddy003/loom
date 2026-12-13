"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ASSETS, BASELINES, estimate, GREEN_FOUNDATIONS, HERITAGE_SCENARIOS, HISTORY, MODE_LABEL, PRESERVE_THRESHOLD, ROLLBACK_STEPS, TRANSCRIPT, type Mode, type Req } from "@/lib/wb/lifecycle-data";
import { useWb } from "@/lib/wb/store";
import { Eyebrow } from "./atoms";
import { Head, LcNote, MockNote, money, Sect, Wrap } from "./lc-atoms";

const kindCls = { observed: "text-success", inferred: "text-warning", unknown: "text-muted-foreground" } as const;

export function SoftwareEstate() {
  const { lc, act, can, kn, fac } = useWb(); const ok = can("estate.discover").allow;
  const share = lc.estate.preserved / HERITAGE_SCENARIOS;
  const [owner, setOwner] = useState("");
  const rulesOk = lc.rules.filter((r) => r.state === "confirmed").length >= 4; const lineOk = lc.lineage.every((h) => h.state === "verified"); const rbOk = lc.rollback.length === ROLLBACK_STEPS.length;
  const prof = (p: string) => ASSETS.filter((a) => a.profile === p);
  return (
    <Wrap>
      <Head eyebrow="Understand · software estate" title="What exists, how it builds, how it behaves, what is broken" need="estate.discover">Facts are observed, inferred or unknown. An unreadable system is reported as unknown, never empty.</Head>
      <LcNote />
      <ul className="divide-y rounded-md border">{ASSETS.map((a) => {
        const done = lc.estate.discovered.includes(a.id); const b = BASELINES[a.id];
        return (
          <li key={a.id} className="space-y-2 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b>{a.name}</b><Badge variant="outline">{a.profile}</Badge><span className="text-xs text-muted-foreground">{a.stack} · {a.repo}</span>
              <span className="ml-auto flex gap-2">
                {a.id === "billing-batch" && !done && !(fac.prov.repos.config.scope === "all three") && !lc.grant && <Button size="sm" variant="outline" disabled={!ok} onClick={() => act.lc("estate.grant")}>Record a read grant (simulated)</Button>}
                <Button size="sm" disabled={!ok || done || a.profile === "Greenfield"} onClick={() => act.lc("estate.discover", { id: a.id })}>{done ? "Discovered" : a.profile === "Greenfield" ? "Nothing to discover" : "Discover"}</Button></span></div>
            <p className="text-xs text-muted-foreground">{a.note}</p>
            {done && <div className="grid gap-3 border-t pt-2 text-xs md:grid-cols-2">
              <dl className="space-y-0.5"><div className="flex gap-2"><dt className="w-20 text-muted-foreground">Build</dt><dd>{b.build}</dd></div><div className="flex gap-2"><dt className="w-20 text-muted-foreground">Tests</dt><dd>{b.tests}</dd></div><div className="flex gap-2"><dt className="w-20 text-muted-foreground">Coverage</dt><dd>{b.coverage}%</dd></div>
                <div className="flex gap-2"><dt className="w-20 text-muted-foreground">Broken now</dt><dd>{b.broken.length ? b.broken.join("; ") : "Nothing found"}</dd></div></dl>
              <ul className="space-y-0.5">{b.facts.map((f) => <li key={f.t}><span className={cn("mr-1 font-medium", kindCls[f.k])}>{f.k}</span>{f.t}</li>)}</ul></div>}
          </li>);})}</ul>

      <Sect title="Heritage · behavioural preservation evidence">
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>{lc.estate.preserved} of {HERITAGE_SCENARIOS} golden scenarios captured from billing-batch. Modernisation and behaviour comparison need at least {Math.ceil(PRESERVE_THRESHOLD * HERITAGE_SCENARIOS)}.</p>
          <div className="h-2 overflow-hidden rounded bg-muted" role="progressbar" aria-valuenow={lc.estate.preserved} aria-valuemax={HERITAGE_SCENARIOS} aria-label="Captured scenarios"><div className={cn("h-full", share >= PRESERVE_THRESHOLD ? "bg-success" : "bg-warning")} style={{ width: `${share * 100}%` }} /></div>
          <Button size="sm" variant="outline" disabled={!ok} onClick={() => act.lc("estate.capture")}>Capture 6 more scenarios</Button></div>
      </Sect>

      <Sect title="Three profiles on one core">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1 rounded-md border p-3 text-xs"><b className="text-sm">Greenfield</b><p className="text-muted-foreground">{prof("Greenfield").map((a) => a.name).join(", ")}: nothing exists. Decide the foundations.</p>
            <ul className="space-y-1">{GREEN_FOUNDATIONS.map((g) => <li key={g}><label className="flex items-center gap-1.5"><input type="checkbox" checked={lc.estate.greenDone.includes(g)} disabled={!ok} onChange={() => act.lc("estate.green", { id: g })} />{g}</label></li>)}</ul></div>
          <div className="space-y-1 rounded-md border p-3 text-xs"><b className="text-sm">Brownfield</b><p className="text-muted-foreground">{prof("Brownfield").map((a) => a.name).join(", ")}</p>
            <ul className="space-y-0.5">{[["Software baseline", ["customer-api", "customer-web"].every((x) => lc.estate.discovered.includes(x))], ["Passport generated", kn.ingested], ["Build and test capability known", lc.estate.discovered.includes("customer-api")], ["Dependency map", lc.estate.discovered.includes("customer-api")]].map(([t, d]) => <li key={String(t)}>{d ? "✓" : "○"} {String(t)}</li>)}</ul></div>
          <div className="space-y-1 rounded-md border p-3 text-xs"><b className="text-sm">Heritage</b><p className="text-muted-foreground">{prof("Heritage").map((a) => a.name).join(", ")}</p>
            <ul className="space-y-0.5">{[["Historical knowledge captured", kn.docs.some((d) => d.id === "d-interview")], ["Behavioural baseline", share >= PRESERVE_THRESHOLD], ["Business rules confirmed", rulesOk], ["Data lineage verified", lineOk], ["Rollback strategy agreed", rbOk]].map(([t, d]) => <li key={String(t)}>{d ? "✓" : "○"} {String(t)}</li>)}</ul></div>
        </div>
        <p className="text-xs text-muted-foreground">One project can use all three.</p>
      </Sect>
      <Sect title="Heritage · business rules (inferred until a person confirms)">
        <ul className="divide-y rounded-md border text-sm" aria-label="Business rules">{lc.rules.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 p-2.5"><span className="min-w-0 flex-1">{r.text}<span className="block text-xs text-muted-foreground">{r.source} · confidence {r.conf.toFixed(2)}</span></span>
          <Badge variant={r.state === "confirmed" ? "success" : r.state === "disputed" ? "destructive" : "warning"}>{r.state}</Badge>
          <Button size="sm" variant="outline" className="h-7" disabled={!ok} onClick={() => act.lc("her.rule", { id: r.id, state: "confirmed" })}>Confirm</Button><Button size="sm" variant="outline" className="h-7" disabled={!ok} onClick={() => act.lc("her.rule", { id: r.id, state: "disputed" })}>Dispute</Button></li>)}</ul>
      </Sect>
      <Sect title="Heritage · data lineage">
        <ul className="divide-y rounded-md border text-sm" aria-label="Data lineage">{lc.lineage.map((h) => <li key={h.id} className="flex flex-wrap items-center gap-2 p-2.5"><span className="min-w-0 flex-1"><b>{h.from}</b> → <b>{h.to}</b>: {h.what}<span className="block text-xs text-muted-foreground">{h.note}</span></span>
          <Badge variant={h.state === "verified" || h.state === "observed" ? "success" : h.state === "unknown" ? "destructive" : "warning"}>{h.state}</Badge>
          {h.state === "unknown" && <input aria-label="Owner of the treasury file" placeholder="Owner" className="h-7 w-28 rounded-md border bg-background px-2 text-xs" value={owner} onChange={(e) => setOwner(e.target.value)} />}
          {h.state !== "verified" && <Button size="sm" variant="outline" className="h-7" disabled={!ok} onClick={() => act.lc("her.lineage", { id: h.id, owner: h.state === "unknown" ? owner : undefined })}>{h.state === "unknown" ? "Name an owner" : "Verify"}</Button>}</li>)}</ul>
      </Sect>
      <Sect title="Heritage · migration and rollback strategy">
        <ul className="space-y-1 rounded-md border p-3 text-sm" aria-label="Rollback strategy">{ROLLBACK_STEPS.map((x) => <li key={x}><label className="flex items-center gap-2"><input type="checkbox" checked={lc.rollback.includes(x)} disabled={!ok} onChange={() => act.lc("her.rollback", { step: x })} />{x}</label></li>)}</ul>
      </Sect>
      <MockNote>Asset contents and baselines are scripted. The rules are real: an unreadable system stays unknown, and behaviour comparison is refused without enough captured scenarios.</MockNote>
    </Wrap>
  );
}

const TYPE_LABEL: Record<string, string> = { business: "Business", functional: "Functional", nfr: "Non-functional", constraint: "Constraint", regulatory: "Regulatory" };

export function Requirements() {
  const { lc, act, dom, can, kn, journey } = useWb(); const ed = can("req.edit").allow, ap = can("req.approve").allow;
  const planTasks = dom.plan?.tasks ?? []; const doneTasks = planTasks.filter((t) => ["verified", "claimed"].includes(t.state)).length;
  const trace = (r: Req) => {
    const impl = r.id === "R2" || r.id === "R4" ? (dom.stage === "empty" || dom.stage === "analysed" ? "none" : dom.plan ? (doneTasks === planTasks.length && dom.stage !== "plan-draft" && dom.stage !== "plan-approved" ? "done" : "planned") : "none") : "none";
    const tests = r.tests.map((t) => { const e = dom.evidence.find((x) => x.id === t); return { id: t, label: e?.label ?? t, state: e ? e.state : lc.ver[t] ?? "not-evaluated" }; });
    const rel = lc.rel.deployed.includes("production") && (r.id === "R2" || r.id === "R4" || r.id === "R6") ? "1.8.0" : "—";
    const doc = r.doc ? (kn.docs.find((d) => d.id === "d-apiref")?.state === "published" && kn.docs.find((d) => d.id === "d-apiref")!.versions.slice(-1)[0].rev === "1.8.0" ? "published" : "not yet") : "—";
    return { impl, tests, rel, doc };
  };
  const gaps = (r: Req) => { const t = trace(r); const g: string[] = []; if (r.status !== "approved") return ["not approved"]; if (r.size > 0 && t.impl === "none") g.push("no implementation"); if (!r.adr && r.type === "regulatory") g.push("no design decision"); if (r.tests.length === 0 && r.type !== "business") g.push("no test linked"); else if (t.tests.some((x) => x.state !== "passed" && x.state !== "approved")) g.push("tests not passing yet"); return g; };
  return (
    <Wrap>
      <Head eyebrow="Plan · requirements" title="From conversation to traceable requirements" need="req.edit">Each requirement keeps its source and acceptance criteria, and traces to design, work, tests and release. Gaps are listed, not hidden.</Head>
      <LcNote />
      <Sect title="Stakeholder conversation (example transcript)"><blockquote className="space-y-1 rounded-md border border-dashed p-3 text-sm text-muted-foreground">{TRANSCRIPT.map((t) => <p key={t}>{t}</p>)}</blockquote>
        <Button disabled={!ed || lc.extracted} onClick={() => act.lc("req.extract")}>{lc.extracted ? "Extracted" : "Extract requirements"}</Button></Sect>
      {lc.reqs.length > 0 && <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[720px] text-sm" aria-label="Requirements and traceability"><thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2 font-medium">Requirement</th><th className="p-2 font-medium">Design</th><th className="p-2 font-medium">Work</th><th className="p-2 font-medium">Tests</th><th className="p-2 font-medium">Release</th><th className="p-2 font-medium">Gaps</th></tr></thead>
        <tbody>{lc.reqs.map((r) => { const t = trace(r); const g = gaps(r); const a = r.adr ? lc.adrs.find((x) => x.id === r.adr) : null; return (
          <tr key={r.id} className="border-t align-top"><td className="max-w-xs p-2"><div className="flex flex-wrap items-center gap-1.5"><b>{r.id}</b><Badge variant="outline">{TYPE_LABEL[r.type]}</Badge><Badge variant={r.status === "approved" ? "success" : "secondary"}>{r.status}</Badge></div>
            <p className="mt-1">{r.text}</p><p className="mt-0.5 text-xs text-muted-foreground">Source: {r.source}</p>{journey?.followups.some((f) => r.source.includes(f.id)) && <p className="mt-0.5 text-xs text-primary">Linked to accepted change #{journey.id}: {journey.title}</p>}<ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">{r.accept.map((x) => <li key={x}>{x}</li>)}</ul>
            <div className="mt-1.5 flex gap-1.5">{r.status !== "approved" && <Button size="sm" className="h-7" disabled={!ap} onClick={() => act.lc("req.approve", { id: r.id })}>Approve</Button>}{r.status === "draft" && <Button size="sm" variant="outline" className="h-7" disabled={!ed} onClick={() => act.lc("req.status", { id: r.id, status: "rejected" })}>Reject</Button>}</div></td>
            <td className="p-2 text-xs">{a ? `${a.id}: ${a.state}` : "—"}</td><td className="p-2 text-xs">{r.size === 0 ? "—" : t.impl}</td>
            <td className="p-2 text-xs">{t.tests.length ? t.tests.map((x) => <div key={x.id}>{x.label}: {x.state}</div>) : "—"}</td><td className="p-2 text-xs">{t.rel}{t.doc !== "—" ? ` · docs ${t.doc}` : ""}</td>
            <td className="p-2 text-xs text-warning">{g.join("; ") || "none"}</td></tr>);})}</tbody></table></div>}
      <p className="text-xs text-muted-foreground">Origins: conversation, document, incident, evolution. Work, tests and release for R2 and R4 come from the work item's real state in this session.</p>
      <MockNote>The transcript and its extraction are scripted. Approval, the traceability links and the gap rules are real.</MockNote>
    </Wrap>
  );
}

export function Estimation() {
  const { lc, act, can, autonomyRows } = useWb(); const ed = can("plan.create").allow;
  const e = estimate(lc.reqs, lc.est, autonomyRows);
  const set = (patch: object) => act.lc("est.set", { patch });
  return (
    <Wrap>
      <Head eyebrow="Plan · estimation" title="What this work is likely to cost, with its assumptions" need="plan.create">Estimates are ranges from stated assumptions, not promises. Agent autonomy is capped by what commissioning approved.</Head>
      <LcNote />
      {e.scope.length === 0 ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No approved requirements carry work yet. Approve some in Requirements.</p> : (<>
        <div className="flex flex-wrap items-center gap-4 rounded-md border p-3 text-sm">
          <label className="flex items-center gap-2">Rigor<select aria-label="Verification rigor" className="h-8 rounded-md border bg-background px-1.5" value={lc.est.rigor} disabled={!ed} onChange={(ev) => set({ rigor: Number(ev.target.value) })}><option value={1}>1 light</option><option value={2}>2 standard</option><option value={3}>3 strict</option></select></label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={lc.est.calibrate} disabled={!ed} onChange={(ev) => set({ calibrate: ev.target.checked })} />Calibrate with {HISTORY.length} past deliveries</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={lc.est.heritage} disabled={!ed} onChange={(ev) => set({ heritage: ev.target.checked })} />Touches a Heritage system</label></div>
        <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[640px] text-sm" aria-label="Estimate by working mode"><thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2 font-medium">Working mode</th><th className="p-2 font-medium">Person-days</th><th className="p-2 font-medium">Calendar days</th><th className="p-2 font-medium">Cost (est.)</th><th className="p-2 font-medium">Human steps</th></tr></thead>
          <tbody>{e.rows.map((r) => <tr key={r.mode} className="border-t"><td className="p-2">{MODE_LABEL[r.mode as Mode]}{r.capped && <span className="block text-xs text-warning">Capped at {MODE_LABEL[r.effective]}: commissioning has not approved more.</span>}</td><td className="p-2 font-mono text-xs">{r.days[0]} to {r.days[1]}</td><td className="p-2 font-mono text-xs">{r.lead[0]} to {r.lead[1]}</td><td className="p-2 font-mono text-xs">{money(r.cost[0])} to {money(r.cost[1])}</td><td className="p-2 font-mono text-xs">{r.human}</td></tr>)}</tbody></table></div>
        <Sect title="Assumptions and uncertainty"><ul className="list-disc space-y-0.5 pl-5 text-sm">{e.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></Sect></>)}
      <Sect title="Executable delivery plan">
        <Button disabled={!ed || e.scope.length === 0} onClick={() => act.lc("est.plan")}>Build delivery plan</Button>
        {lc.plan && <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[640px] text-xs" aria-label="Delivery plan"><thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2 font-medium">Milestone</th><th className="p-2 font-medium">Task</th><th className="p-2 font-medium">Agent</th><th className="p-2 font-medium">Owner</th><th className="p-2 font-medium">Depends on</th><th className="p-2 font-medium">Acceptance</th></tr></thead>
          <tbody>{lc.plan.map((t) => <tr key={t.id} className="border-t align-top"><td className="p-2">{t.milestone}</td><td className="p-2">{t.title}</td><td className="p-2">{t.agent}</td><td className="p-2">{t.owner}</td><td className="p-2 font-mono">{t.dep.join(", ") || "—"}</td><td className="p-2">{t.accept}</td></tr>)}</tbody></table></div>}
      </Sect>
      <MockNote>History is six scripted deliveries. The arithmetic, the autonomy cap and the plan builder are real. Use the numbers as an example of the method, not as a forecast.</MockNote>
      <span className="hidden"><Eyebrow>x</Eyebrow></span>
    </Wrap>
  );
}
