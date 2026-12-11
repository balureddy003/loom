"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { autonomy, CHECKS, STAGES, THRESHOLD, unmetFor } from "@/lib/wb/factory-data";
import { useWb } from "@/lib/wb/store";
import { Denied, Eyebrow, MockNote, StatusPill } from "./atoms";

const lvlCls = (l: string) => (l === "Autonomous" ? "text-success" : l === "Supervised" ? "text-link" : l === "Assisted" ? "text-warning" : l === "Prohibited" ? "text-destructive" : "text-muted-foreground");

export function FactoryCommission() {
  const { fac, gates, act, can } = useWb();
  const [open, setOpen] = useState<string | null>(null);
  const run = can("factory.commission"), acc = can("factory.accept");
  const [folded, setFolded] = useState<number[]>([]);
  const allRun = [1, 2, 3, 4, 5, 6].every((n) => fac.stageRun[n]);
  const stale = gates.some((g) => g.status === "stale");
  const results = fac.results;
  const failed = CHECKS.filter((c) => ["failed", "blocked", "needs-review", "not-evaluated"].includes(results[c.id]?.state ?? "not-evaluated") && fac.stageRun[c.stage]);
  const limitations = [...Object.values(fac.prov).map((p) => p.limitation).filter(Boolean), ...CHECKS.map((c) => results[c.id]?.limitation).filter(Boolean)] as string[];
  const envsOk = (["development", "staging", "production"] as const).filter((e) => unmetFor(e, results, fac.drivers).length === 0);
  const rows = autonomy(results, gates, fac.drivers);
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Factory commissioning</Eyebrow><h2 className="mt-1 text-xl font-semibold">Prove the factory can do representative work safely</h2>
        <p className="mt-1 text-sm text-muted-foreground">Seven stages, then a human decision. Readiness is a set of gates with named requirements.</p></div>
        <div className="flex gap-2"><Button disabled={!run.allow || fac.running !== null || !fac.blueprints.length} loading={fac.running !== null} onClick={() => (allRun || stale ? act.recommission() : act.runAllStages())}>{allRun || stale ? "Re-commission" : "Run all stages"}</Button></div></header>
      {!run.allow && <Denied reason={run.reason} />}
      <ul className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-3" aria-label="Readiness gates">{gates.map((g) => (
        <li key={g.env} className="space-y-1 bg-background p-3 text-sm"><div className="flex items-center gap-2"><b className="capitalize">{g.env}</b><Badge variant={g.status === "open" ? "success" : g.status === "stale" ? "warning" : "secondary"}>{g.status === "open" ? "Open" : g.status === "stale" ? "Stale" : "Closed"}</Badge></div>
          {g.status !== "open" && <p className="text-xs text-muted-foreground">{g.unmet.length} unmet: {g.unmet.slice(0, 2).join("; ")}{g.unmet.length > 2 ? "…" : ""}</p>}</li>))}</ul>

      {STAGES.slice(0, 6).map((st) => {
        const checks = CHECKS.filter((c) => c.stage === st.n); const done = fac.stageRun[st.n];
        return (
          <section key={st.n} className="space-y-2"><div className="flex flex-wrap items-center gap-2"><Eyebrow>Stage {st.n} · {st.name}</Eyebrow>{done && <Badge variant="outline">Run</Badge>}
            <Button size="sm" variant="outline" className="ml-auto h-7" disabled={!run.allow || fac.running !== null || !fac.blueprints.length || (st.n > 1 && !fac.stageRun[st.n - 1])} onClick={() => act.runStage(st.n)}>{done ? "Run again" : "Run stage"}</Button></div>
            <p className="text-xs text-muted-foreground">{st.goal}</p>
            {done && checks.every((c) => ["passed", "approved"].includes(results[c.id]?.state)) && !folded.includes(st.n)
              ? <button className="flex w-full items-center gap-2 rounded-md border p-2.5 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setFolded((f) => [...f, st.n])}><span className="flex-1">All {checks.length} checks passed</span><span className="text-xs text-muted-foreground">Show</span></button>
              : <ul className="divide-y rounded-md border text-sm">{checks.map((c) => { const r = results[c.id]; const isOpen = open === c.id;
              return (
                <li key={c.id}><button className="flex w-full flex-wrap items-center gap-2 p-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)}>
                  <span className="min-w-0 flex-1">{c.label}{r?.score !== undefined && <span className={cn("ml-2 font-mono text-xs", r.score < THRESHOLD ? "text-destructive" : "text-muted-foreground")}>{r.score.toFixed(2)} / {THRESHOLD.toFixed(2)}</span>}</span>
                  <StatusPill state={r?.state ?? "not-evaluated"} /></button>
                  {isOpen && r && (
                    <div className="space-y-1.5 border-t bg-card p-3 text-xs">
                      <ul className="list-disc space-y-0.5 pl-4">{r.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
                      {r.limitation && <p className="text-warning">Limitation: {r.limitation}</p>}{r.remediation && <p>Remediation: {r.remediation}</p>}
                      {r.metrics && <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono sm:grid-cols-4"><dt>Completion</dt><dd>{r.metrics.completion}%</dd><dt>Correctness</dt><dd>{r.metrics.correctness}</dd><dt>Test quality</dt><dd>{r.metrics.tests}</dd><dt>Regression</dt><dd>{r.metrics.regression}</dd><dt>Human steps</dt><dd>{r.metrics.human}</dd><dt>Cost</dt><dd>{r.metrics.cost} units</dd><dt>Time</dt><dd>{r.metrics.mins} min</dd><dt>Repeatable</dt><dd>{r.metrics.repeat}</dd></dl>}
                    </div>)}
                </li>);})}</ul>}</section>);
      })}

      <section className="space-y-3 border-t pt-6"><Eyebrow>Stage 7 · Factory acceptance report</Eyebrow>
        {!allRun ? <p className="text-sm text-muted-foreground">Complete stages 1 to 6 to produce the report.</p> : (
          <div className="space-y-5 text-sm">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-1"><Eyebrow>Validated</Eyebrow><p>{CHECKS.filter((c) => ["passed", "approved"].includes(results[c.id]?.state)).length} of {CHECKS.length} checks passed.</p></div>
              <div className="space-y-1"><Eyebrow>Approved roles and tools</Eyebrow><p>Loom (coordinator), Builder, Verifier, Cartographer. Tools: edit files in a branch, run tests, read repositories. No merge, no deploy.</p></div></div>
            <div className="space-y-1"><Eyebrow>Not passed, with remediation</Eyebrow>{failed.length === 0 ? <p>None.</p> : <ul className="space-y-1">{failed.map((c) => <li key={c.id} className="flex flex-wrap gap-2"><StatusPill state={results[c.id].state} /><span className="min-w-0 flex-1">{c.label}{results[c.id].remediation && <span className="block text-xs text-muted-foreground">{results[c.id].remediation}</span>}</span></li>)}</ul>}</div>
            <div className="space-y-1"><Eyebrow>Known limitations</Eyebrow>{limitations.length ? <ul className="list-disc pl-5">{Array.from(new Set(limitations)).map((l) => <li key={l}>{l}</li>)}</ul> : <p>None recorded.</p>}</div>
            <div className="space-y-1"><Eyebrow>Approved autonomy by capability and environment</Eyebrow>
              <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[560px] text-xs"><thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2 font-medium">Capability</th><th className="p-2 font-medium">Dev</th><th className="p-2 font-medium">Staging</th><th className="p-2 font-medium">Production</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.cap} className="border-t align-top"><td className="p-2">{r.cap}<span className="block text-muted-foreground">{r.why}</span></td>{[r.dev, r.staging, r.prod].map((l, i) => <td key={i} className={cn("p-2 font-medium", lvlCls(l))}>{l}</td>)}</tr>)}</tbody></table></div>
              <p className="text-xs text-muted-foreground">Levels: Assisted (agents recommend), Supervised (agents act, humans approve), Autonomous (agents act within bounds), Continuous (not granted anywhere yet).</p></div>
            <div className="space-y-2 rounded-md border p-3"><Eyebrow>Decision</Eyebrow>
              {fac.acceptance ? <p>Accepted by {fac.acceptance.by} at {fac.acceptance.at} for: <b>{fac.acceptance.envs.join(", ") || "nothing"}</b>.{stale && " Configuration has changed since: re-commission."}</p> : <p>{envsOk.length ? `The evidence supports accepting: ${envsOk.join(", ")}.` : "The evidence does not support accepting any environment yet."}</p>}
              <div className="flex flex-wrap items-center gap-2"><Button disabled={!acc.allow || !envsOk.length || (!!fac.acceptance && !stale && fac.acceptance.envs.join() === envsOk.join())} onClick={() => act.acceptFactory()}>Accept for {envsOk.join(", ") || "…"}</Button>{!acc.allow && <span className="text-xs text-warning">{acc.reason}</span>}</div></div>
          </div>)}
      </section>
      <MockNote>The check engine and gates are real rules over your provisioning and knowledge state. Agent scores, scenario metrics and failures are scripted. The production gate cannot open here: release and incident handling are simulated, so commissioning does not evaluate them.</MockNote>
    </div>
  );
}
