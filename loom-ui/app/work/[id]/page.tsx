"use client";
import { useState } from "react";
import Link from "next/link";
import { OutcomeOrder } from "@/components/loom/outcome-order";
import { useParams } from "next/navigation";
import { ArrowLeft, FileSearch } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { CostMeter } from "@/components/loom/cost-meter";
import { EmptyState } from "@/components/loom/empty-state";
import { EvidenceList } from "@/components/loom/evidence-list";
import { LifecycleRail } from "@/components/loom/lifecycle-rail";
import { ReceiptCard } from "@/components/loom/receipt-card";
import { TodayNote } from "@/components/loom/today-note";
import { WorkStageBadge } from "@/components/loom/work-stage-badge";
import { lifecycle } from "@/lib/derive";
import { canExecute, useLoom } from "@/lib/store";

const TABS = [{ id: "intent", label: "Intent" }, { id: "plan", label: "Plan" }, { id: "execution", label: "Execution" }, { id: "evidence", label: "Evidence" }];

export default function WorkDetail() {
  const { id } = useParams<{ id: string }>();
  const { s, A, hydrated } = useLoom();
  const [tab, setTab] = useState("intent");
  const [planning, setPlanning] = useState(false);
  const w = s.work.find((x) => x.id === id);
  if (!hydrated) return <p role="status">Restoring order…</p>;
  if (w?.outcomeOrder) return <OutcomeOrder key={w.id} order={w.outcomeOrder} />;
  if (!w) return <EmptyState icon={FileSearch} title={`No work item #${id}`} action={<Button asChild variant="outline"><Link href="/work">Back to work</Link></Button>}>This item is not in this browser&apos;s saved demo state. Return to the work list or create a new example item.</EmptyState>;

  const block = canExecute(s);
  const busy = w.stage === "executing";
  const plan = w.plan;
  const retry = ["verification-failed", "declined"].includes(w.stage);
  const costBlock = plan && (retry || w.stage === "approved") && Math.round((w.spent + (retry ? 1.4 : 3.2)) * 10) > plan.ceiling * 10;
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit"><Link href="/work"><ArrowLeft className="h-4 w-4" aria-hidden />Work</Link></Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="font-mono text-sm text-muted-foreground">Work item #{w.id}</p><h1 className="text-2xl font-semibold leading-tight">{w.title}</h1></div>
        <WorkStageBadge stage={w.stage} />
      </div>
      <TodayNote level="partial">Gates, cost ceiling, audit log and receipts exist per Outcome Order. Impact analysis, estimate ranges and learning do not.</TodayNote>
      {block && w.stage === "intake" && <Alert variant="warning"><AlertTitle>Keep this draft moving</AlertTitle><AlertDescription>{block} Your draft is saved. <Link className="text-link underline-offset-4 hover:underline" href={`/factory/setup?returnTo=${encodeURIComponent(`/work/${w.id}`)}`}>Continue factory setup and return here</Link></AlertDescription></Alert>}
      <LifecycleRail stages={lifecycle(s, w)} />

      <Tabs label="Work item views" tabs={TABS} value={tab} onChange={setTab} />

      {tab === "intent" && (
        <Card role="tabpanel" id="panel-intent" aria-labelledby="tab-intent"><CardHeader><CardTitle>Intent</CardTitle><CardDescription>Risk: {w.risk}</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm"><p>{w.outcome}</p><div><p className="mb-1 font-medium">Acceptance criteria</p><ul className="list-disc pl-5 text-muted-foreground">{w.criteria.map((c, i) => <li key={i}>{c}</li>)}</ul></div></CardContent></Card>
      )}

      {tab === "plan" && (
        <Card role="tabpanel" id="panel-plan" aria-labelledby="tab-plan">
          <CardHeader><CardTitle>Plan</CardTitle><CardDescription>Impact, options, tasks, gates and an estimate as a range with a stated confidence.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            {!plan ? (
              <div className="flex flex-col items-start gap-3"><p className="text-muted-foreground">No plan yet. The factory will resolve context, map likely impact and propose options.</p><Button loading={planning} onClick={async () => { setPlanning(true); await A.plan(w.id); setPlanning(false); }}>Generate plan</Button></div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <div><p className="mb-1 font-medium">Likely impact</p><ul className="list-disc pl-5 text-muted-foreground">{plan.impact.map((x) => <li key={x}>{x}</li>)}</ul></div>
                  <div><p className="mb-1 font-medium">Options</p><ul className="list-disc pl-5 text-muted-foreground">{plan.options.map((x) => <li key={x}>{x}</li>)}</ul></div>
                  <div><p className="mb-1 font-medium">Tasks</p><ol className="list-decimal pl-5 text-muted-foreground">{plan.tasks.map((t) => <li key={t.text}>{t.text} <Badge variant="outline">{t.role}</Badge></li>)}</ol></div>
                  <div><p className="mb-1 font-medium">Gates this change must pass</p><ul className="list-disc pl-5 text-muted-foreground">{plan.gates.map((x) => <li key={x}>{x}</li>)}</ul></div>
                </div>
                <dl className="grid grid-cols-2 gap-3 rounded-lg border p-4 sm:grid-cols-4">
                  <div><dt className="text-xs text-muted-foreground">Human effort</dt><dd className="font-mono">{plan.humanDays[0]} to {plan.humanDays[1]} days</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Agent spend</dt><dd className="font-mono">{plan.agentUnits[0]} to {plan.agentUnits[1]} units</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Cost ceiling</dt><dd className="font-mono">{plan.ceiling} units</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Confidence</dt><dd>{plan.confidence}</dd></div>
                </dl>
                <p className="text-xs text-muted-foreground">{plan.basis} One unit is about one US dollar of API spend, per Loom&apos;s economics settings. Estimates are illustrative.</p>
                {w.stage === "planned" && <div><Button onClick={() => A.approvePlan(w.id)}>Approve plan and {plan.ceiling} unit ceiling</Button></div>}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "execution" && (
        <Card role="tabpanel" id="panel-execution" aria-labelledby="tab-execution">
          <CardHeader><CardTitle>Execution</CardTitle><CardDescription>Isolated branch, reserved spend, limited retries. Failures are kept as evidence.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-4">
            {plan ? <CostMeter spent={w.spent} reserved={w.reserved} ceiling={plan.ceiling} /> : <p className="text-sm text-muted-foreground">Approve a plan to set the ceiling.</p>}
            <p className="text-sm text-muted-foreground">Repair loops used: {w.loops}</p>
            {block && w.stage === "approved" && <Alert variant="warning"><AlertTitle>Cannot start</AlertTitle><AlertDescription>{block}</AlertDescription></Alert>}
            {costBlock && <p role="status" className="text-sm text-warning">The next attempt would exceed the approved cost ceiling.</p>}
            {busy && <Alert role="status"><AlertTitle>Running</AlertTitle><AlertDescription>The agent is working in an isolated branch. Spend is reserved.</AlertDescription></Alert>}
            {w.stage === "verification-failed" && <Alert variant="destructive"><AlertTitle>Verification failed</AlertTitle><AlertDescription>The contract test failed. The failure is recorded; the system does not regenerate code to hide it. A repair loop uses reserved spend inside the ceiling.</AlertDescription></Alert>}
            <div className="flex flex-wrap gap-2">
              {w.stage === "approved" && <Button disabled={!!block || !!costBlock} onClick={() => A.execute(w.id)}>Start execution</Button>}
              {["verification-failed", "declined"].includes(w.stage) && <Button disabled={!!block || !!costBlock} onClick={() => A.repair(w.id)}>Run repair loop</Button>}
            </div>
            {w.stage === "intake" || w.stage === "planned" ? <p className="text-sm text-muted-foreground">Execution starts after the plan is approved.</p> : null}
          </CardContent>
        </Card>
      )}

      {tab === "evidence" && (
        <div role="tabpanel" id="panel-evidence" aria-labelledby="tab-evidence" className="flex flex-col gap-4">
          <Card><CardHeader><CardTitle>Evidence</CardTitle><CardDescription>Independent checks are collected by the factory, not reported by the agent.</CardDescription></CardHeader><CardContent><EvidenceList items={w.evidence} />{w.previousEvidence?.length ? <details className="mt-4"><summary className="cursor-pointer font-medium">Earlier verification results</summary><EvidenceList items={w.previousEvidence} /></details> : null}</CardContent></Card>
          {w.stage === "in-review" && (
            <Card><CardHeader><CardTitle>Your decision</CardTitle><CardDescription>All gates pass. Acceptance is a person&apos;s decision and is recorded with who decided.</CardDescription></CardHeader>
              <CardContent className="flex gap-2"><Button onClick={() => A.accept(w.id)}>Accept pull request</Button><Button variant="outline" onClick={() => { A.decline(w.id); setTab("execution"); }}>Request changes</Button></CardContent></Card>
          )}
          {w.stage === "accepted" && w.actual && (
            <Alert variant="success"><AlertTitle>Accepted. Actuals recorded.</AlertTitle><AlertDescription>{w.actual.humanDays} person-days, {w.actual.agentUnits.toFixed(1)} agent units, {w.actual.loops} loops. <Link className="text-link underline-offset-4 hover:underline" href="/economics">Compare with the estimate</Link><br /><a className="mt-1 inline-flex rounded-sm text-link underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`/workbench?view=l-ops&change=${encodeURIComponent(w.id)}`}>Continue this change into operations <span aria-hidden>→</span></a></AlertDescription></Alert>
          )}
          <ReceiptCard receipt={w.receipt} />
      {w.followups?.length ? <Card><CardHeader><CardTitle>Follow-ups from this outcome</CardTitle><CardDescription>These operational or evolution requirements were explicitly linked to this accepted work item.</CardDescription></CardHeader><CardContent><ul className="space-y-3">{w.followups.map((f) => <li key={f.id} className="rounded-md border p-3 text-sm"><Badge variant="outline">{f.kind}</Badge><p className="mt-1 font-medium">{f.title}</p><p className="text-xs text-muted-foreground">Source: {f.source}</p><ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">{f.criteria.map((c) => <li key={c}>{c}</li>)}</ul></li>)}</ul></CardContent></Card> : null}
        </div>
      )}
    </>
  );
}
