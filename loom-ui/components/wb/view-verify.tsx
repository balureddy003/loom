"use client";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWb } from "@/lib/wb/store";
import { Denied, Empty, Eyebrow, MockNote, StatusPill } from "./atoms";

export function VerifyView() {
  const { dom, ws, act, can } = useWb();
  const run = can("verify.run");
  const started = dom.stage === "verifying" || dom.stage === "verified" || dom.stage === "delivered" || dom.evidence.some((e) => e.state !== "not-evaluated");
  if (!started && dom.stage !== "executed")
    return <Empty icon={ShieldCheck} title="Nothing to verify yet" action={<Button size="sm" variant="outline" onClick={() => act.setView("plan")}>Open plan</Button>}>Verification evidence appears after agents finish. Until then every gate is “Not evaluated”.</Empty>;
  const open = dom.evidence.find((e) => e.id === ws.evidenceId);
  const groups = Array.from(new Set(dom.evidence.map((e) => e.group)));
  const counts = dom.evidence.reduce<Record<string, number>>((a, e) => ({ ...a, [e.state]: (a[e.state] ?? 0) + 1 }), {});
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1"><Eyebrow>Verification evidence</Eyebrow>
          <h2 className="mt-1 text-xl font-semibold">{dom.stage === "verifying" ? "Gates are running" : dom.delivery !== "none" ? "Ready for delivery" : "Not yet ready for delivery"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{Object.entries(counts).map(([k, v]) => `${v} ${k.replace("-", " ")}`).join(" · ")}</p></div>
        <div className="flex flex-col items-end gap-1"><Button disabled={!run.allow || dom.stage === "verifying" || !["executed", "verified"].includes(dom.stage)} loading={dom.stage === "verifying"} onClick={() => act.runVerification()}>{dom.stage === "verified" ? "Run gates again" : "Run verification"}</Button>
          {!run.allow && <span className="max-w-xs text-right text-xs text-warning">{run.reason}</span>}</div>
      </header>
      {!run.allow && <Denied reason="You can read evidence but not start gates in this role." />}
      <p className="text-sm text-muted-foreground">Every row below was measured by a gate or signed by a person. Nothing here is an agent’s own statement.</p>
      {groups.map((g) => (
        <section key={g} className="space-y-1"><Eyebrow>{g}</Eyebrow>
          <ul className="divide-y rounded-md border">{dom.evidence.filter((e) => e.group === g).map((e) => (
            <li key={e.id}><button onClick={() => act.openEvidence(e.id)} className="flex w-full flex-wrap items-center gap-2 p-2.5 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1"><span className="font-medium">{e.label}</span>{!e.required && <span className="ml-2 text-xs text-muted-foreground">optional</span>}<span className="block text-xs text-muted-foreground">{e.summary} · source: {e.source === "human" ? "a person" : "system gate"}</span></span>
              <StatusPill state={e.state} /></button></li>))}</ul></section>
      ))}
      {open && (
        <section className="rounded-md border bg-card" role="dialog" aria-label={`Evidence: ${open.label}`}>
          <div className="flex items-center gap-2 border-b p-3"><b className="text-sm">{open.label}</b><StatusPill state={open.state} /><Button size="icon" variant="ghost" className="ml-auto h-7 w-7" aria-label="Close evidence" onClick={() => act.openEvidence(null)}><X className="h-4 w-4" /></Button></div>
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-6">{open.log.join("\n")}</pre>
          {open.id === "e-human" && <div className="border-t p-3"><Button size="sm" variant="outline" onClick={() => act.setView("code")}>Open code view</Button></div>}
        </section>
      )}
      {dom.delivery !== "none" && <Button onClick={() => act.setView("delivery")}>Open delivery package</Button>}
      <MockNote>Gate results are scripted. In Loom today only the project’s own test command runs as a real gate.</MockNote>
    </div>
  );
}
