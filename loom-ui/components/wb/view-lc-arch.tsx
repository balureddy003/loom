"use client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { DESIGN_AREAS, HERITAGE_COMPARE, HERITAGE_SCENARIOS, PRESERVE_THRESHOLD, VTYPES } from "@/lib/wb/lifecycle-data";
import { useWb } from "@/lib/wb/store";
import { StatusPill, TaskPill } from "./atoms";
import { Head, LcNote, MockNote, Sect, Wrap } from "./lc-atoms";

export function Architecture() {
  const { lc, act, can, ws } = useWb(); const ed = can("arch.edit").allow, rv = can("arch.review").allow;
  return (
    <Wrap>
      <Head eyebrow="Design · architecture" title="Decisions, alternatives and who approved them" need="arch.edit">Agents propose alternatives with trade-offs. A person chooses. A different reviewer approves. Constraints come from the software map.</Head>
      <LcNote />
      <ul className="grid gap-px overflow-hidden rounded-md border bg-border text-xs sm:grid-cols-3" aria-label="Design areas">{DESIGN_AREAS.map(([a, b]) => <li key={a} className="bg-background p-2"><b className="block text-sm">{a}</b><span className="text-muted-foreground">{b.startsWith("adr") ? `Decision ${b}` : b}</span></li>)}</ul>
      {lc.adrs.filter((a) => a.area !== "ux").map((a) => (
        <section key={a.id} className="space-y-3 rounded-md border p-3" aria-label={`Decision ${a.id}`}>
          <div className="flex flex-wrap items-center gap-2"><b>{a.id}: {a.title}</b><Badge variant={a.state === "approved" ? "success" : "secondary"}>{a.state}</Badge><span className="text-xs text-muted-foreground">answers {a.req}</span></div>
          <p className="text-xs text-muted-foreground">Constraints: {a.constraints.join("; ")}</p>
          {a.state === "open" && <Button size="sm" disabled={!ed} onClick={() => act.lc("adr.propose", { id: a.id })}>Ask the architecture agent for alternatives</Button>}
          {a.opts.length > 0 && <div className="grid gap-2 md:grid-cols-3">{a.opts.map((o) => (
            <div key={o.id} className={cn("space-y-1.5 rounded-md border p-2.5 text-xs", a.chosen === o.id && "border-foreground")}>
              <b className="text-sm">{o.name}</b>
              <p className="text-success">+ {o.pros.join("; ")}</p><p className="text-warning">− {o.cons.join("; ")}</p>
              <p className="font-mono text-muted-foreground">cost {o.cost}/5 · risk {o.risk}/5 · {o.reversible ? "reversible" : "hard to reverse"}</p><p>Consumers: {o.consumer}</p>
              {(a.state === "proposed" || a.state === "chosen") && <Button size="sm" variant={a.chosen === o.id ? "default" : "outline"} className="h-7" disabled={!ed} onClick={() => act.lc("adr.choose", { id: a.id, opt: o.id })}>{a.chosen === o.id ? "Chosen" : "Choose"}</Button>}</div>))}</div>}
          <div className="flex flex-wrap items-center gap-2">
            {a.state === "chosen" && <Button size="sm" disabled={!ed} onClick={() => act.lc("adr.submit", { id: a.id })}>Submit for review</Button>}
            {a.state === "in-review" && <><Button size="sm" disabled={!rv} onClick={() => act.lc("adr.decide", { id: a.id, ok: true })}>Approve</Button><Button size="sm" variant="outline" disabled={!rv} onClick={() => act.lc("adr.decide", { id: a.id, ok: false })}>Reject</Button>{!rv && <span className="text-xs text-warning">Your role cannot review architecture.</span>}</>}
            {a.chosenBy && <span className="text-xs text-muted-foreground">Chosen by {a.chosenBy}{a.decidedBy ? ` · decided by ${a.decidedBy}` : ""}</span>}
          </div>
        </section>))}
      <MockNote>Alternatives are scripted. Choosing, review and the segregation rule (the chooser cannot approve) are real. An approved decision is recorded as knowledge. {ws.view === "l-arch" ? "" : ""}</MockNote>
    </Wrap>
  );
}

const COLS: { k: string; label: string; match: (s: string) => boolean }[] = [
  { k: "q", label: "Queued", match: (s) => s === "queued" }, { k: "r", label: "In progress", match: (s) => ["running", "claimed"].includes(s) }, { k: "b", label: "Blocked", match: (s) => ["blocked", "failed"].includes(s) }, { k: "d", label: "Verified", match: (s) => s === "verified" },
];
const WORK_TYPES = ["Feature development", "Bug fixing", "Refactoring", "Dependency upgrade", "API implementation", "Infrastructure change", "Database change", "Documentation", "Migration"];

export function Development() {
  const { dom, rt, act, lc, fac } = useWb(); const tasks = (dom.plan?.tasks ?? []).map((t) => ({ ...t, ...rt.tasks[t.id] && { state: rt.tasks[t.id].state, agent: rt.tasks[t.id].agent } }));
  return (
    <Wrap>
      <Head eyebrow="Execute · engineering workspace" title="Who is doing what, within which boundaries">Agents work inside named repositories, branches and environments. Execution, diffs and approvals live in their own tabs.</Head>
      <Sect title="Boundaries for agents in this work">
        <ul className="grid gap-px overflow-hidden rounded-md border bg-border text-sm sm:grid-cols-2"><li className="bg-background p-3"><b>Repositories</b><br /><span className="text-xs text-muted-foreground">acme/customer-api (write on a branch), acme/customer-web (read){fac.prov.repos.config.scope !== "all three" ? ". billing-batch: out of scope." : ""}</span></li>
          <li className="bg-background p-3"><b>Branch</b><br /><span className="font-mono text-xs text-muted-foreground">order/limit-validation</span> <span className="text-xs text-muted-foreground">· no direct push to main</span></li>
          <li className="bg-background p-3"><b>Environment</b><br /><span className="text-xs text-muted-foreground">development only. Staging and production need a person.</span></li>
          <li className="bg-background p-3"><b>Needs a person</b><br /><span className="text-xs text-muted-foreground">merge, deploy, destructive database changes</span></li></ul></Sect>
      <Sect title="Kinds of work the factory takes"><ul className="flex flex-wrap gap-1.5 text-xs">{WORK_TYPES.map((w) => <li key={w} className={cn("rounded border px-2 py-0.5", w === "Feature development" || w === "Documentation" ? "" : "border-dashed text-muted-foreground")}>{w}{w === "Feature development" || w === "Documentation" ? "" : " · not exercised here"}</li>)}</ul></Sect>
      <Sect title="Task board">{tasks.length === 0 ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No plan yet. {lc.plan ? `A delivery plan of ${lc.plan.length} tasks exists. ` : ""}Create the work-item plan to see tasks here.<Button size="sm" className="ml-2" variant="outline" onClick={() => act.setView("plan")}>Open plan</Button></p> : (
        <div className="grid gap-2 md:grid-cols-4" aria-label="Task board">{COLS.map((c) => <div key={c.k} className="space-y-1.5 rounded-md border p-2"><b className="text-xs">{c.label}</b>{tasks.filter((t) => c.match(t.state)).map((t) => <div key={t.id} className="space-y-1 rounded border p-2 text-xs"><p>{t.title}</p><p className="text-muted-foreground">{t.agent} · {t.estimate}</p><TaskPill state={t.state} /></div>)}</div>)}</div>)}
        <p className="text-xs text-muted-foreground">Agent status: {rt.status}. {rt.pending ? "An approval is waiting." : ""} Intervene any time from Execution.</p></Sect>
      <MockNote>The board reads the real work-item state. Agents are scripted.</MockNote>
    </Wrap>
  );
}

export function Verification() {
  const { dom, lc, act, can } = useWb(); const run = can("verify.run").allow;
  const share = lc.estate.preserved / HERITAGE_SCENARIOS;
  const state = (t: (typeof VTYPES)[number]) => (t.mirror ? dom.evidence.find((e) => e.id === t.mirror)?.state ?? "not-evaluated" : (lc.ver[t.id] ?? "not-evaluated"));
  const rows = VTYPES.map((t) => ({ t, s: state(t) as never }));
  const done = rows.filter((r) => r.s === "passed" || r.s === "approved").length;
  return (
    <Wrap>
      <Head eyebrow="Verify · verification engine" title="Evidence for completion, from someone other than the builder" need="verify.run">Verification is run by the Verifier agent and people, never by the agent that wrote the change. A type with no evidence stays not evaluated.</Head>
      <LcNote />
      <p className="text-sm">{done} of {VTYPES.length} verification types have passing evidence.</p>
      <ul className="divide-y rounded-md border" aria-label="Verification types">{rows.map(({ t, s }) => (
        <li key={t.id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm"><span className="min-w-0 flex-1">{t.label}{t.mirror ? <span className="ml-2 text-xs text-muted-foreground">from the work item</span> : null}{(s === "failed" || s === "needs-review") && <span className="block text-xs text-muted-foreground">{t.scripted.note}</span>}</span>
          <StatusPill state={s} />{!t.mirror && <Button size="sm" variant="outline" className="h-7" disabled={!run} onClick={() => act.lc("ver.run", { id: t.id })}>Run</Button>}</li>))}</ul>
      <p className="text-xs text-muted-foreground">Independence: the Builder produced the change; the Verifier ran these. If the same agent did both, the evidence would be marked as not independent.</p>
      <Sect title="Heritage · current against proposed behaviour">
        <div className="flex flex-wrap items-center gap-2"><Button size="sm" disabled={!run} onClick={() => act.lc("ver.compare")}>Compare behaviour</Button><span className="text-xs text-muted-foreground">Captured {lc.estate.preserved} of {HERITAGE_SCENARIOS}; needs {Math.ceil(PRESERVE_THRESHOLD * HERITAGE_SCENARIOS)} ({Math.round(share * 100)}%).</span></div>
        {lc.herit && <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[520px] text-xs" aria-label="Behaviour comparison"><thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2 font-medium">Scenario</th><th className="p-2 font-medium">Current</th><th className="p-2 font-medium">Proposed</th><th className="p-2 font-medium">Decision</th></tr></thead>
          <tbody>{HERITAGE_COMPARE.map((h) => { const d = lc.herit![h.id]; const diff = h.old !== h.next; return (
            <tr key={h.id} className="border-t"><td className="p-2">{h.scenario}</td><td className="p-2 font-mono">{h.old}</td><td className={cn("p-2 font-mono", diff && "text-warning")}>{h.next}</td>
              <td className="p-2">{!diff ? "same" : d === "pending" ? <span className="flex gap-1"><Button size="sm" variant="outline" className="h-6" onClick={() => act.lc("ver.decide", { id: h.id, decision: "intended" })}>Intended</Button><Button size="sm" variant="outline" className="h-6" onClick={() => act.lc("ver.decide", { id: h.id, decision: "regression" })}>Regression</Button></span> : d}</td></tr>);})}</tbody></table></div>}
      </Sect>
      <MockNote>Results for types not mirrored from the work item are scripted. Independence, the preservation threshold and the human decision on differences are real rules.</MockNote>
      <span className="hidden">{dom.stage}</span>
    </Wrap>
  );
}
