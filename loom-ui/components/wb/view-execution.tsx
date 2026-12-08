"use client";
import { useState } from "react";
import { Ban, Pause, Play, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { AGENTS } from "@/lib/wb/data";
import { useWb } from "@/lib/wb/store";
import { Empty, Eyebrow, MockNote, TaskPill } from "./atoms";

const WHO = (id: string) => (id === "system" ? "System check" : id === "human" ? "You" : AGENTS.find((a) => a.id === id)?.name ?? id);

export function ExecutionView() {
  const { dom, rt, act, can, ws } = useWb();
  const [ctx, setCtx] = useState("");
  const ctl = can("agent.control");
  if (rt.status === "idle" && rt.timeline.length === 0)
    return <Empty icon={Play} title="Nothing is running" action={<Button size="sm" variant="outline" onClick={() => act.setView("plan")}>Open plan</Button>}>Execution starts after a plan is approved. Agent claims and system checks will appear here side by side.</Empty>;
  const tasks = dom.plan?.tasks ?? [];
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1"><Eyebrow>Execution</Eyebrow>
          <h2 className="mt-1 text-xl font-semibold">{rt.status === "blocked" ? "Blocked: needs you" : rt.status === "done" ? "Finished, awaiting review" : rt.status[0].toUpperCase() + rt.status.slice(1)}</h2></div>
        <div className="flex gap-2">
          {rt.status === "running" && <Button size="sm" variant="outline" disabled={!ctl.allow} onClick={() => act.runtime("pause")}><Pause className="h-3.5 w-3.5" aria-hidden />Pause</Button>}
          {rt.status === "paused" && <Button size="sm" disabled={!ctl.allow} onClick={() => act.runtime("resume")}><Play className="h-3.5 w-3.5" aria-hidden />Resume</Button>}
          {["running", "paused", "blocked"].includes(rt.status) && <Button size="sm" variant="destructive" disabled={!ctl.allow} onClick={() => act.runtime("cancel")}><Square className="h-3.5 w-3.5" aria-hidden />Cancel</Button>}
          {["cancelled", "done"].includes(rt.status) && <Button size="sm" variant="outline" disabled={!ctl.allow} onClick={() => act.runtime("reset")}><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reset work item</Button>}
        </div>
      </header>
      {!ctl.allow && <p className="flex gap-2 text-sm text-warning"><Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{ctl.reason} You can watch, not steer.</p>}

      {rt.pending && (
        <section className="space-y-3 rounded-md border border-warning/50 bg-warning/10 p-4" role="alertdialog" aria-label="Approval required">
          <Eyebrow className="text-warning">Approval required · {WHO(rt.pending.agent)}</Eyebrow>
          <p className="text-sm"><b>{rt.pending.action}</b></p>
          <p className="text-sm text-muted-foreground">Why: {rt.pending.why}</p>
          <p className="text-sm text-muted-foreground">Risk: {rt.pending.risk}</p>
          <div className="flex gap-2"><Button size="sm" disabled={!ctl.allow} onClick={() => act.decideApproval(true)}>Approve</Button><Button size="sm" variant="outline" disabled={!ctl.allow} onClick={() => act.decideApproval(false)}>Reject</Button>
            <Button size="sm" variant="ghost" onClick={() => act.setView("code")}>Inspect changes</Button></div>
        </section>
      )}
      {rt.status === "blocked" && !rt.pending && rt.blockedReason && <p role="status" className="rounded-md border border-warning/50 bg-warning/10 p-3 text-sm text-warning">{rt.blockedReason}</p>}

      <section className="space-y-2"><Eyebrow>Tasks</Eyebrow>
        <ul className="divide-y rounded-md border text-sm">{tasks.map((t) => { const live = rt.tasks[t.id]; return (
          <li key={t.id} className="flex flex-wrap items-center gap-2 p-2.5"><span className="font-mono text-xs text-muted-foreground">{t.id}</span><span className="min-w-0 flex-1">{t.title}</span>
            <span className="text-xs text-muted-foreground">{WHO(live?.agent ?? t.agent)}</span><TaskPill state={live?.state ?? "queued"} /></li>); })}</ul></section>

      <section className="space-y-2"><Eyebrow>Timeline: what agents say vs what the system checked</Eyebrow>
        <ol className="space-y-0 border-l" aria-label="Execution timeline">
          {rt.timeline.map((e) => (
            <li key={e.id} className="relative grid grid-cols-[3.75rem_minmax(0,1fr)] gap-2 pb-3 pl-4 text-sm">
              <span className={cn("absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border bg-background", e.kind === "verified" && "border-success bg-success", e.kind === "blocker" && "border-destructive bg-destructive", e.kind === "claim" && "border-warning", e.kind === "approval" && "border-warning bg-warning", e.kind === "human" && "border-foreground bg-foreground")} aria-hidden />
              <span className="pt-0.5 font-mono text-[11px] text-muted-foreground">{e.at.slice(0, 8)}</span>
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2 text-xs"><b>{WHO(e.agent)}</b>
                <span className={cn("rounded border px-1.5 py-px", e.kind === "claim" && "border-warning/50 text-warning", e.kind === "verified" && "border-success/50 text-success", e.kind === "blocker" && "border-destructive/50 text-destructive", e.kind === "approval" && "border-warning/50 text-warning", !["claim", "verified", "blocker", "approval"].includes(e.kind) && "text-muted-foreground")}>
                  {e.kind === "claim" ? "Agent claim, not verified" : e.kind === "verified" ? "Verified by system" : e.kind === "blocker" ? "Check failed" : e.kind === "approval" ? "Asks approval" : e.kind === "human" ? "Human" : e.kind === "coordination" ? "Coordination" : "Activity"}</span>
                {e.task && <span className="font-mono text-muted-foreground">{e.task}</span>}
                {e.evidence && <button className="text-link underline-offset-2 hover:underline" onClick={() => { act.openEvidence(e.evidence!); act.setView("verify"); }}>evidence</button>}</div>
                <p className="mt-0.5 leading-relaxed">{e.text}</p></div>
            </li>))}
          {rt.status === "running" && <li className="pl-4 text-xs text-muted-foreground" aria-live="polite">Working…</li>}
        </ol></section>

      {["running", "paused", "blocked"].includes(rt.status) && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act.provideContext(ctx); setCtx(""); }}>
          <Input aria-label="Provide additional context to agents" placeholder="Add context for the agents…" value={ctx} onChange={(e) => setCtx(e.target.value)} disabled={!ctl.allow} />
          <Button type="submit" variant="outline" disabled={!ctl.allow || !ctx.trim()}>Send</Button>
        </form>
      )}
      {rt.status === "done" && <div className="flex gap-2"><Button onClick={() => act.setView("code")}>Inspect code changes</Button></div>}
      <MockNote>Timeline is scripted for this scenario. No agent is running and no code is changed. Spent {dom.cost.toFixed(1)} units so far (estimate){ws.view ? "." : ""}</MockNote>
    </div>
  );
}
