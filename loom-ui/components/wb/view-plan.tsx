"use client";
import { ClipboardList, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AGENTS } from "@/lib/wb/data";
import { useWb } from "@/lib/wb/store";
import { Denied, Empty, Eyebrow, MockNote } from "./atoms";
import { TaskPill } from "./atoms";

export function PlanView() {
  const { dom, rt, act, can } = useWb();
  const p = dom.plan;
  if (!p) return <Empty icon={ClipboardList} title="No plan yet" action={can("plan.create").allow ? <Button size="sm" onClick={() => act.createPlan()}>Plan a small feature</Button> : <Denied reason={can("plan.create").reason} />}>Plans are drafted from the map. You can edit them before anything runs.</Empty>;
  const editable = dom.planStatus === "draft" && can("plan.create").allow;
  const approve = can("plan.approve"), exec = can("execute");
  const unconfirmed = p.assumptions.filter((a) => !a.confirmed).length;
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Eyebrow>Plan · {dom.planStatus === "approved" ? "approved" : "draft"}</Eyebrow>
          <h2 className="mt-1 text-xl font-semibold">Validate the limit parameter on GET /customers</h2>
        </div>
        {dom.planStatus === "draft" && (
          <div className="flex flex-col items-end gap-1">
            <Button disabled={!approve.allow || !p.problem.trim()} onClick={() => act.approvePlan()}><Play className="h-4 w-4" aria-hidden />Approve and start agents</Button>
            {!approve.allow && <span className="max-w-xs text-right text-xs text-warning">{approve.reason}</span>}
            {!p.problem.trim() && <span className="max-w-xs text-right text-xs text-warning">Write the problem statement before approving.</span>}
          </div>
        )}
        {dom.planStatus === "approved" && rt.status === "idle" && <Button disabled={!exec.allow} onClick={() => act.startExecution()}>Start execution</Button>}
      </header>
      {!editable && dom.planStatus === "draft" && <Denied reason={can("plan.create").reason} />}

      <section className="space-y-2"><Eyebrow>Problem</Eyebrow>
        {editable ? <Textarea aria-label="Problem statement" value={p.problem} onChange={(e) => act.editPlan((x) => ({ ...x, problem: e.target.value }))} className="min-h-[72px]" /> : <p className="text-sm leading-relaxed">{p.problem}</p>}</section>

      <section className="grid gap-8 md:grid-cols-2">
        <Checklist title="Requirements" items={p.requirements} editable={editable} onToggle={(id) => act.editPlan((x) => ({ ...x, requirements: x.requirements.map((r) => (r.id === id ? { ...r, on: !r.on } : r)) }))} />
        <Checklist title="Acceptance criteria" items={p.acceptance} editable={editable} onToggle={(id) => act.editPlan((x) => ({ ...x, acceptance: x.acceptance.map((r) => (r.id === id ? { ...r, on: !r.on } : r)) }))} />
      </section>

      <section className="space-y-2"><Eyebrow>Assumptions {unconfirmed > 0 && <Badge variant="warning" className="ml-2 normal-case tracking-normal">{unconfirmed} unconfirmed</Badge>}</Eyebrow>
        <ul className="space-y-1.5 text-sm">{p.assumptions.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-2"><span aria-hidden>{a.confirmed ? "✓" : "?"}</span><span className="flex-1">{a.text}</span>
            {a.confirmed ? <Badge variant="success">Confirmed</Badge> : <Badge variant="warning">Unconfirmed</Badge>}
            {!a.confirmed && a.factRef && <Button size="sm" variant="ghost" className="h-7" onClick={() => act.setView("map")}>Check on map</Button>}</li>))}</ul></section>

      <section className="grid gap-8 md:grid-cols-2">
        <div className="space-y-2"><Eyebrow>Proposed solution</Eyebrow><p className="text-sm leading-relaxed">{p.solution}</p></div>
        <div className="space-y-2"><Eyebrow>Architecture impact</Eyebrow><ul className="list-disc space-y-1 pl-5 text-sm">{p.architectureImpact.map((x) => <li key={x}>{x}</li>)}</ul>
          <Eyebrow className="pt-2">Dependencies</Eyebrow><ul className="list-disc space-y-1 pl-5 text-sm">{p.dependencies.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </section>

      <section className="space-y-2"><Eyebrow>Tasks and agent assignments</Eyebrow>
        <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[520px] text-sm"><thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2 font-medium">Task</th><th className="p-2 font-medium">Agent</th><th className="p-2 font-medium">Estimate</th><th className="p-2 font-medium">State</th></tr></thead>
          <tbody>{p.tasks.map((t) => { const live = rt.tasks[t.id]; const agent = live?.agent ?? t.agent; const can2 = editable || (live && ["queued", "failed", "blocked", "claimed"].includes(live.state) && can("agent.control").allow);
            return (<tr key={t.id} className="border-t"><td className="p-2"><span className="font-mono text-xs text-muted-foreground">{t.id}</span> {t.title}</td>
              <td className="p-2"><select aria-label={`Agent for ${t.id}`} className="h-8 rounded-md border bg-background px-2 text-sm disabled:opacity-60" value={agent} disabled={!can2} onChange={(e) => (editable ? act.editPlan((x) => ({ ...x, tasks: x.tasks.map((y) => (y.id === t.id ? { ...y, agent: e.target.value } : y)) })) : act.reassign(t.id, e.target.value))}>
                {AGENTS.filter((a) => ["builder", "verifier"].includes(a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></td>
              <td className="p-2 text-muted-foreground">{t.estimate}</td><td className="p-2"><TaskPill state={live?.state ?? "queued"} /></td></tr>);})}</tbody></table></div>
        {editable && <p className="text-xs text-muted-foreground">Tasks can be reassigned before approval. Two agents are enough for this change, so no others are used.</p>}</section>

      <section className="space-y-2"><Eyebrow>Risks</Eyebrow>
        <ul className="space-y-2 text-sm">{p.risks.map((r) => (<li key={r.id} className="flex flex-wrap gap-2"><Badge variant={r.level === "medium" ? "warning" : "secondary"}>{r.level}</Badge><span className="flex-1 min-w-[12rem]">{r.text} <span className="text-muted-foreground">Mitigation: {r.mitigation}</span></span></li>))}</ul></section>

      <section className="grid gap-8 md:grid-cols-2">
        <div className="space-y-2"><Eyebrow>Estimate (not a promise)</Eyebrow>
          <p className="text-sm"><b className="font-mono">{p.estimate.low}–{p.estimate.high} units</b> expected, ceiling <b className="font-mono">{p.estimate.ceiling}</b>. Confidence: {p.estimate.confidence}. {((n) => (n === 0 ? "All listed assumptions are confirmed" : n === 1 ? "1 assumption is unconfirmed" : `${n} assumptions are unconfirmed`))(p.assumptions.filter((a) => !a.confirmed).length)}. 1 unit is about 1 USD of API spend.</p></div>
        <div className="space-y-2"><Eyebrow>Verification strategy</Eyebrow><ul className="list-disc space-y-1 pl-5 text-sm">{p.verification.map((v) => <li key={v}>{v}</li>)}</ul></div>
      </section>
      <MockNote>The plan is a fixed example for this scenario. Edits are real; the plan content is not generated by a model.</MockNote>
    </div>
  );
}

function Checklist({ title, items, editable, onToggle }: { title: string; items: { id: string; text: string; on: boolean }[]; editable: boolean; onToggle: (id: string) => void }) {
  return (
    <div className="space-y-2"><Eyebrow>{title}</Eyebrow>
      <ul className="space-y-1.5 text-sm">{items.map((i) => (
        <li key={i.id}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={i.on} disabled={!editable} onChange={() => onToggle(i.id)} /><span className={i.on ? "" : "text-muted-foreground line-through"}>{i.text}</span></label></li>))}</ul></div>
  );
}
