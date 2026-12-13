"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OrderActions } from "@/components/loom/outcome-order";
import { formatUnits, makeOutcome, OUTCOME_TEMPLATES, totalUnits, transition, type OutcomeAction } from "@/lib/outcome";

const at = "2026-12-13T10:00:00.000Z";
const template = OUTCOME_TEMPLATES.onboarding;
function example() {
  const initial = makeOutcome("example", { ...template, template: "onboarding", criteria: [...template.criteria] }, at);
  const assigned = transition(initial, { kind: "assign", executor: "human" }, "coordinator", at).order;
  return transition(assigned, { kind: "submit",
    evidence: "Access: coordinators can invite people, trainees are read-only. Both roles were checked. First-day training: sign in and open the dashboard.",
    incurred: 4, costSource: "Sample time log, attempt 1" }, "executor", at).order;
}

export default function ReviewExamplePage() {
  const [order, setOrder] = useState(example);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const attempt = order.attempts.at(-1)!;
  const accepted = order.status === "accepted";
  const returned = order.status === "returned";

  function act(action: OutcomeAction) {
    if (action.kind !== "review") return;
    if (attempt.revision === 1 && (action.accept || !action.checked.includes(0) || action.checked.includes(1))) {
      setNotice("The access check passes. Return the training check because the guide omits how to invite a teammate.");
      return;
    }
    const result = transition(order, action, "reviewer", at);
    setNotice(result.message);
    if (result.order !== order) { setOrder(result.order); heading.current?.focus(); }
  }

  function showRevision() {
    const assigned = transition(order, { kind: "assign", executor: "human" }, "coordinator", at).order;
    const revised = transition(assigned, { kind: "submit",
      evidence: "Access: coordinators can invite people, trainees are read-only. Both roles were checked. First-day training: sign in, open the dashboard, then have a coordinator invite a teammate from Settings.",
      incurred: 4.5, costSource: "Sample time log, attempt 2" }, "executor", at).order;
    setOrder(revised);
    setNotice("The revised guide now includes the missing training step.");
    heading.current?.focus();
  }

  return <main id="main" className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-8 sm:px-6">
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/" className="text-sm underline underline-offset-4">Loom home</Link>
      <Badge variant="outline">Guided example</Badge>
    </div>
    <header>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight">{accepted ? "Acceptance receipt" : returned ? "Revision returned" : "Review a customer handoff"}</h1>
      <p className="mt-2 text-muted-foreground">The order asks for a workspace ready for first-day training. A coordinator must be able to invite a teammate.</p>
    </header>
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      {accepted ? <>
        <h2 className="font-semibold">{order.receipt?.reviewer} accepted revision {order.receipt?.revision}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{order.criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>
        <p className="text-sm">{formatUnits(totalUnits(order))} demo units across {order.attempts.length} attempts.</p>
        <p className="text-sm text-muted-foreground">Revision 1 was returned. The revised training guide now includes the invitation step. This example receipt is unsigned.</p>
        <div className="flex flex-wrap gap-2"><Button asChild><Link href="/work/pilot">Open the shared pilot</Link></Button>
          <Button variant="outline" onClick={() => { setOrder(example()); setNotice(""); heading.current?.focus(); }}>Restart example</Button></div>
      </> : returned ? <>
        <p className="text-sm">The operator receives this note: <strong className="break-words">{attempt.decision?.note}</strong></p>
        <Button onClick={showRevision}>Open revised handoff</Button>
      </> : <>
        <h2 className="font-semibold">Your decision</h2>
        {attempt.revision === 1 && <p className="text-sm text-muted-foreground">Compare the guide with the two checks. Leave a repair note for any missing training step.</p>}
        <OrderActions key={attempt.revision} order={order} stopped={false} act={act} />
      </>}
    </section>
    <p role="status" className="text-sm text-muted-foreground">{notice}</p>
  </main>;
}
