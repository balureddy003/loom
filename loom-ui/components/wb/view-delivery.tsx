"use client";
import { PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DIFF } from "@/lib/wb/data";
import { useWb } from "@/lib/wb/store";
import { Denied, Empty, Eyebrow, MockNote, StatusPill } from "./atoms";

export function DeliveryView() {
  const { dom, act, can } = useWb();
  const ok = can("delivery.approve");
  if (dom.delivery === "none")
    return <Empty icon={PackageCheck} title="No delivery package yet" action={<Button size="sm" variant="outline" onClick={() => act.setView("verify")}>Open verification</Button>}>A package is prepared only when every required gate has passed or a person has approved it.</Empty>;
  const acceptedBy = dom.decisions.find(decision => decision.id === "d1")?.by;
  const ceiling = dom.plan?.estimate.ceiling ?? 9;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Delivery package</Eyebrow><h2 className="mt-1 text-xl font-semibold">Validate the limit parameter on GET /customers</h2></div>
        {dom.delivery === "approved" ? <Badge variant="success">Approved</Badge> : <Badge variant="warning">Waiting for your approval</Badge>}</header>
      <section className="space-y-2"><Eyebrow>What changes</Eyebrow>
        <ul className="divide-y rounded-md border text-sm">{DIFF.map((d) => <li key={d.path} className="flex gap-2 p-2.5"><code className="min-w-0 flex-1 break-all text-xs">{d.path}</code><span className="text-success">+{d.added}</span><span className="text-destructive">−{d.removed}</span></li>)}</ul></section>
      <section className="space-y-2"><Eyebrow>Evidence</Eyebrow>
        <ul className="divide-y rounded-md border text-sm">{dom.evidence.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2 p-2.5"><span className="flex-1">{e.label}</span><StatusPill state={e.state} /></li>)}</ul></section>
      <section className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-1"><Eyebrow>Cost</Eyebrow><p className="text-sm"><b className="font-mono">{dom.cost.toFixed(1)}</b> of {ceiling} units (estimate; 1 unit ≈ 1 USD)</p></div>
        <div className="space-y-1"><Eyebrow>Risk left</Eyebrow><p className="text-sm">billing-batch is an inferred consumer.{dom.resolved.includes("u1") ? " Confirmed not to use `limit`." : " Not confirmed. Mention it in the pull request."}</p></div>
      </section>
      <section className="space-y-1"><Eyebrow>Provenance</Eyebrow><p className="text-sm text-muted-foreground">Example receipt, not signed. A real signed receipt is a Loom runtime feature; this screen does not produce one.</p></section>
      {dom.delivery === "ready" && <div className="flex flex-col items-start gap-2"><Button disabled={!ok.allow} onClick={() => act.approveDelivery()}>Approve outcome</Button>{!ok.allow && <Denied reason={ok.reason} />}</div>}
      {dom.delivery === "approved" && <p className="text-sm">{acceptedBy ? `Approved by ${acceptedBy}.` : "Approved."} A human still opens and merges the pull request. <Button variant="link" className="h-auto p-0" onClick={() => { act.setRightTab("decisions"); act.drawer("ctx", true); }}>See recorded decisions</Button></p>}
      <MockNote>No pull request is opened from this preview.</MockNote>
    </div>
  );
}
