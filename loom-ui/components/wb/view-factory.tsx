"use client";
import { Check, Circle, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { alternatives, assess, DISCOVERY } from "@/lib/wb/factory-data";
import { useWb } from "@/lib/wb/store";
import { Denied, Eyebrow, MockNote } from "./atoms";

/** What exists in the Loom repository today (from docs/gap-register.md and the ledger; not re-run here). */
const TODAY: { svc: string; lvl: "real" | "partial" | "none"; note: string }[] = [
  { svc: "Factory Registry", lvl: "none", note: "factory.yaml and operations.yaml are files read by convention; no registry." },
  { svc: "Factory Assessment, Blueprint", lvl: "none", note: "Not built. The FactoryTemplate spec is the nearest thing." },
  { svc: "Provisioning Orchestrator", lvl: "none", note: "Not built." },
  { svc: "Commissioning Manager", lvl: "partial", note: "Lifecycle state and three checks are hand-recorded in operations.yaml." },
  { svc: "Agent Orchestration, Execution Runtime", lvl: "real", note: "Claude Code harness plus a command executor; journaled steps and resume." },
  { svc: "Context and Knowledge", lvl: "partial", note: "Context packs with owner and review date. Software continuity is a proposed design (docs/software-continuity-architecture.md)." },
  { svc: "Software Intelligence", lvl: "partial", note: "A read-only reader and floor. No software map engine." },
  { svc: "Verification Engine", lvl: "partial", note: "npm test gate runs for real. Other gates are hand-run." },
  { svc: "Policy and Governance", lvl: "real", note: "Fail-closed Cedar hook, path layer and sandbox profiles." },
  { svc: "Evidence Management", lvl: "real", note: "Hash-chained audit log, signed DSSE receipts." },
  { svc: "Economics and Cost", lvl: "real", note: "Pre-spend reservation, per-order ceiling, cost events." },
  { svc: "Factory Operations, Observability", lvl: "partial", note: "Read-only floor. No incident workflow or OTel exporter." },
  { svc: "Extension Management", lvl: "none", note: "Plugin contract not filed." },
];
const PHASES: { n: string; name: string; here: "built" | "partly" | "not"; note: string }[] = [
  { n: "1", name: "Factory foundation", here: "built", note: "Discovery, assessment, blueprint (this slice)" },
  { n: "2", name: "Setup and commissioning", here: "built", note: "Provisioning with 4 levels, 7 commissioning stages, gates (this slice)" },
  { n: "3", name: "Software intelligence and knowledge", here: "partly", note: "Knowledge sources, documents, passport, continuity, retrieval (this slice). No live map engine." },
  { n: "4", name: "Core AI SDLC", here: "partly", note: "Requirements, estimation, architecture, plan, execute, verify and deliver screens, scripted." },
  { n: "5", name: "Delivery and operations", here: "partly", note: "Release, canary, rollback and incident screens. Deployments and telemetry are simulated." },
  { n: "6", name: "Factory evolution and economics", here: "partly", note: "Evolution findings, factory experiments and cost views over example data." },
  { n: "7", name: "Ecosystem and extensions", here: "partly", note: "Registry and manifests exist; no real loading" },
];

function GateStrip() {
  const { gates, fac } = useWb();
  return (
    <ul className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-3" aria-label="Readiness gates">
      {gates.map((g) => (
        <li key={g.env} className="space-y-1.5 bg-background p-3 text-sm">
          <div className="flex items-center gap-2"><b className="capitalize">{g.env}</b>
            <Badge variant={g.status === "open" ? "success" : g.status === "stale" ? "warning" : "secondary"}>{g.status === "open" ? "Open" : g.status === "stale" ? "Stale: re-commission" : "Closed"}</Badge></div>
          {g.status !== "open" && <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">{g.unmet.slice(0, 4).map((u) => <li key={u}>{u}</li>)}{g.unmet.length > 4 && <li>and {g.unmet.length - 4} more</li>}</ul>}
          {g.status === "open" && <p className="text-xs text-muted-foreground">Accepted by {fac.acceptance?.by}.</p>}
        </li>))}
    </ul>
  );
}

export function FactoryOverview() {
  const { fac, gates, dom, kn, act } = useWb();
  const done = Object.values(fac.stageRun).filter(Boolean).length;
  const level = Object.values(fac.prov).filter((p) => p.level === "validated").length;
  const next = !fac.assessedWith ? ["Run the assessment", "f-discover"] : !fac.blueprints.length ? ["Choose a blueprint", "f-blueprint"] : level < 12 ? ["Provision the dev environment", "f-setup"]
    : !kn.ingested ? ["Ingest knowledge sources", "k-sources"] : done < 6 ? ["Run commissioning", "f-commission"] : !fac.acceptance ? ["Decide on acceptance", "f-commission"] : gates[0].status === "stale" ? ["Re-commission", "f-commission"] : ["Start work in the factory", "conversation"];
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <header className="space-y-2"><Eyebrow>Factory · customer-platform</Eyebrow><h2 className="text-xl font-semibold">Is this factory ready, and for what?</h2>
        <p className="text-sm text-muted-foreground">Readiness is a set of gates with named requirements, not a percentage. A factory can be ready for development and not for production.</p></header>
      {fac.preset && <p className="rounded-md border border-dashed p-3 text-sm text-warning">Preset in use: setup, knowledge and commissioning were pre-filled, not performed.</p>}
      <GateStrip />
      <section className="flex flex-wrap items-center gap-3"><Eyebrow>Next step</Eyebrow><Button size="sm" onClick={() => act.setView(next[1])}>{next[0]}</Button>
        <span className="text-xs text-muted-foreground">Assessed {fac.assessedWith ? "✓" : "–"} · Blueprint {fac.blueprints.length ? "v" + fac.blueprints.length : "–"} · {level}/12 validated · {done}/6 stages run · {dom.stage === "empty" ? "no work yet" : "work in progress"}</span></section>

      <section className="space-y-2"><Eyebrow>Lifecycle phases and what this build covers</Eyebrow>
        <ol className="divide-y rounded-md border text-sm">{PHASES.map((p) => (
          <li key={p.n} className="flex items-start gap-3 p-2.5"><span className="font-mono text-xs text-muted-foreground">{p.n}</span><span className="min-w-0 flex-1"><b>{p.name}</b><span className="block text-xs text-muted-foreground">{p.note}</span></span>
            <Badge variant={p.here === "built" ? "success" : p.here === "partly" ? "warning" : "dashed"}>{p.here === "built" ? "Built here" : p.here === "partly" ? "Partly" : "Not built"}</Badge></li>))}</ol></section>

      <section className="space-y-2"><Eyebrow>Platform services: what exists in the Loom repository today</Eyebrow>
        <ul className="divide-y rounded-md border text-sm">{TODAY.map((t) => (
          <li key={t.svc} className="flex flex-wrap items-start gap-2 p-2.5"><span className="min-w-0 flex-1"><b>{t.svc}</b><span className="block text-xs text-muted-foreground">{t.note}</span></span>
            <Badge variant={t.lvl === "real" ? "success" : t.lvl === "partial" ? "warning" : "dashed"}>{t.lvl === "real" ? "Real today" : t.lvl === "partial" ? "Partly real" : "Not built"}</Badge></li>))}</ul>
        <MockNote>From docs/gap-register.md and the order ledger. I did not run or re-read the runtime code. Everything on the factory and knowledge screens here is a scripted prototype over example data.</MockNote></section>
    </div>
  );
}

export function FactoryDiscover() {
  const { fac, act, can } = useWb();
  const d = fac.drivers; const ok = can("factory.assess");
  const stale = fac.assessedWith && JSON.stringify(fac.assessedWith) !== JSON.stringify(d);
  const Tog = ({ k, label, hint }: { k: "ci" | "gateway" | "heritage" | "euOnly"; label: string; hint: string }) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={d[k]} onChange={(e) => act.setDriver({ [k]: e.target.checked })} /><span><b>{label}</b><span className="block text-xs text-muted-foreground">{hint}</span></span></label>);
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <header><Eyebrow>Factory discovery</Eyebrow><h2 className="mt-1 text-xl font-semibold">What we know about Acme’s engineering environment</h2>
        <p className="mt-1 text-sm text-muted-foreground">Observed means Loom found it; declared means someone told us; unknown means nobody has said. Nothing is assumed.</p></header>
      <ul className="divide-y rounded-md border text-sm">{DISCOVERY.map((x) => (
        <li key={x.id} className="grid gap-1 p-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:gap-3"><b className="font-medium">{x.label}</b><span>{x.value}{x.note && <span className="block text-xs text-muted-foreground">{x.note}</span>}</span>
          <span className={cn("text-xs", x.src === "observed" ? "text-link" : x.src === "declared" ? "text-warning" : "text-muted-foreground")}>{x.src === "observed" ? "● Observed" : x.src === "declared" ? "◌ Declared" : "? Unknown"}</span></li>))}</ul>
      <section className="space-y-3"><Eyebrow>Inputs the assessment depends on</Eyebrow><p className="text-xs text-muted-foreground">Change an input and the report and blueprint fit change with it.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Tog k="ci" label="CI exists for the active services" hint="GitHub Actions on customer-api and customer-web" />
          <Tog k="gateway" label="A shared model gateway exists" hint="Today: none, each engineer has licences" />
          <Tog k="heritage" label="Heritage system in scope" hint="billing-batch, no tests, no read access yet" />
          <Tog k="euOnly" label="Model processing must stay in the EU" hint="Customer-data requirement" />
        </div>
        <label className="flex items-center gap-2 text-sm">Production autonomy <select className="h-8 rounded-md border bg-background px-2" value={d.prodAutonomy} onChange={(e) => act.setDriver({ prodAutonomy: e.target.value as "assisted" | "supervised" })}><option value="supervised">Supervised</option><option value="assisted">Assisted</option></select></label></section>
      <div className="flex flex-wrap items-center gap-3"><Button disabled={!ok.allow} onClick={() => act.runAssessment()}>{fac.assessedWith ? "Re-run assessment" : "Run assessment"}</Button>
        {stale && <span className="text-sm text-warning">Inputs changed since the last report.</span>}{!ok.allow && <Denied reason={ok.reason} />}</div>
    </div>
  );
}

export function FactoryAssess() {
  const { fac, act } = useWb();
  if (!fac.assessedWith) return <div className="mx-auto max-w-md space-y-3 px-4 py-16 text-center"><h2 className="text-base font-semibold">No assessment report yet</h2><p className="text-sm text-muted-foreground">Run the assessment from Discovery. The report is built from your inputs by fixed rules.</p><Button size="sm" onClick={() => act.setView("f-discover")}>Open discovery</Button></div>;
  const a = assess(fac.assessedWith);
  const stale = JSON.stringify(fac.assessedWith) !== JSON.stringify(fac.drivers);
  const List = ({ t, items }: { t: string; items: string[] }) => (<div className="space-y-1.5"><Eyebrow>{t}</Eyebrow><ul className="list-disc space-y-1 pl-5 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul></div>);
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Factory assessment report</Eyebrow><h2 className="mt-1 text-xl font-semibold">Recommended profile: {a.profile.primary}{a.profile.mix.length > 1 ? " + Heritage" : ""}</h2><p className="mt-1 text-sm text-muted-foreground">{a.profile.rationale}</p></div>
        <Button size="sm" variant="outline" onClick={() => { try { void navigator.clipboard.writeText(JSON.stringify(a, null, 2)); } catch { /* ignore */ } }}>Copy report as JSON</Button></header>
      {stale && <p className="text-sm text-warning">This report is out of date: inputs changed in Discovery.</p>}
      <div className="grid gap-8 md:grid-cols-2"><List t="Capabilities that exist" items={a.existing} /><List t="Capabilities missing" items={a.missing} /></div>
      <section className="space-y-1.5"><Eyebrow>Risks</Eyebrow><ul className="space-y-1.5 text-sm">{a.risks.map((r) => <li key={r.text} className="flex gap-2"><Badge variant={r.level === "high" ? "destructive" : r.level === "medium" ? "warning" : "secondary"}>{r.level}</Badge><span>{r.text}</span></li>)}</ul></section>
      <div className="grid gap-8 md:grid-cols-2"><List t="Infrastructure required" items={a.infra} /><List t="Integrations required" items={a.integrations} /></div>
      <section className="space-y-1.5"><Eyebrow>Readiness gaps by gate</Eyebrow><ul className="space-y-1.5 text-sm">{a.gaps.map((g) => <li key={g.text} className="flex gap-2"><Badge variant="outline" className="capitalize">{g.gate}</Badge><span>{g.text}</span></li>)}</ul></section>
      <Button onClick={() => act.setView("f-blueprint")}>Compare architectures</Button>
      <MockNote>Rules are real and deterministic; the organisation and its facts are example data.</MockNote>
    </div>
  );
}

export function FactoryBlueprint() {
  const { fac, act, can } = useWb();
  const ok = can("factory.plan");
  if (!fac.assessedWith) return <div className="mx-auto max-w-md space-y-3 px-4 py-16 text-center"><h2 className="text-base font-semibold">Assess first</h2><p className="text-sm text-muted-foreground">Architectures are compared against the assessment.</p><Button size="sm" onClick={() => act.setView("f-discover")}>Open discovery</Button></div>;
  const alts = alternatives(fac.assessedWith); const best = Math.max(...alts.map((a) => a.fit));
  const bp = fac.blueprints[fac.blueprints.length - 1];
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 md:px-8">
      <header><Eyebrow>Factory planning</Eyebrow><h2 className="mt-1 text-xl font-semibold">Three ways to build this factory</h2><p className="mt-1 text-sm text-muted-foreground">Fit is computed from your assessment. Costs are estimates, not quotes.</p></header>
      <div className="grid gap-px overflow-hidden rounded-md border bg-border md:grid-cols-3">{alts.map((a) => (
        <section key={a.id} className="space-y-2 bg-background p-4 text-sm">
          <div className="flex items-center gap-2"><b className="text-base">{a.name}</b>{a.fit === best && <Badge variant="success">Best fit</Badge>}{fac.altId === a.id && <Badge variant="info">Chosen</Badge>}</div>
          <p className="text-muted-foreground">{a.summary}</p>
          <dl className="grid grid-cols-2 gap-1 text-xs"><dt className="text-muted-foreground">Fit</dt><dd className="font-mono">{a.fit} / 5</dd><dt className="text-muted-foreground">Complexity</dt><dd className="font-mono">{a.complexity} / 5</dd><dt className="text-muted-foreground">Cost / month (est.)</dt><dd className="font-mono">{a.cost[0]}–{a.cost[1]} units</dd></dl>
          <ul className="list-disc space-y-0.5 pl-4 text-xs">{a.risks.map((r) => <li key={r}>{r}</li>)}</ul>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">{a.ops.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="text-xs text-muted-foreground">Why this fit: {a.reasons.join("; ") || "no adjustments"}</p>
          <Button size="sm" variant={fac.altId === a.id ? "outline" : "default"} disabled={!ok.allow || fac.altId === a.id} onClick={() => act.chooseBlueprint(a.id)}>{fac.altId === a.id ? "Chosen" : fac.altId ? "Choose and create a new version" : "Choose this"}</Button>
        </section>))}</div>
      {!ok.allow && <Denied reason={ok.reason} />}
      {bp && (
        <section className="space-y-4"><div className="flex flex-wrap items-center gap-2"><Eyebrow>Factory Blueprint v{bp.version}</Eyebrow><span className="text-xs text-muted-foreground">{bp.altName} · {bp.by} · {bp.at}</span></div>
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-1.5"><Eyebrow>Services in this factory</Eyebrow><ul className="divide-y rounded-md border text-sm">{bp.services.map((s) => <li key={s.svc} className="p-2"><b>{s.svc}</b><span className="block text-xs text-muted-foreground">{s.bp}</span></li>)}</ul></div>
            <div className="space-y-4"><div className="space-y-1.5"><Eyebrow>Implementation phases</Eyebrow><ol className="space-y-1 text-sm">{bp.phases.map((p) => <li key={p}>{p}</li>)}</ol></div>
              <div className="space-y-1.5"><Eyebrow>Acceptance criteria</Eyebrow><ul className="list-disc space-y-1 pl-5 text-sm">{bp.acceptance.map((p) => <li key={p}>{p}</li>)}</ul></div>
              <div className="space-y-1.5"><Eyebrow>Cost model</Eyebrow><p className="text-sm">{bp.costModel}</p></div></div></div>
          {fac.blueprints.length > 1 && <p className="text-xs text-muted-foreground">History: {fac.blueprints.map((b) => `v${b.version} ${b.altName}`).join(" → ")}. Earlier versions are kept.</p>}
          <Button onClick={() => act.setView("f-setup")}>Continue to setup</Button></section>)}
    </div>
  );
}
void Check; void Circle; void Minus;
