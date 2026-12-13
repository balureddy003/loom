"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, BadgeCheck, BookOpenCheck, CheckCircle2, CircleDot, Code2, Coins, Factory, Gauge, Hourglass, ListChecks, MessageSquare, PencilRuler, Rocket, Search, ShieldCheck, Sprout, Users, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACTORS, ownerRole, STATUS_LABEL } from "@/lib/outcome";
import { useLoom } from "@/lib/store";
import { useWb } from "@/lib/wb/store";
import { AGENTS } from "@/lib/wb/data";
import { PROV } from "@/lib/wb/factory-data";
import { costOf, DELIVERED, wfStats } from "@/lib/wb/lifecycle-data";
import { Eyebrow, MockNote } from "./atoms";

type Tone = "ok" | "warn" | "bad" | "idle";
const TONE: Record<Tone, string> = {
  ok: "border-success/50 bg-success/10 text-success", warn: "border-warning/50 bg-warning/10 text-warning",
  bad: "border-destructive/50 bg-destructive/10 text-destructive", idle: "border-border bg-muted/40 text-muted-foreground",
};
const DOT: Record<Tone, string> = { ok: "bg-success", warn: "bg-warning", bad: "bg-destructive", idle: "bg-muted-foreground/50" };
const Tag = ({ real }: { real: boolean }) => (
  <span className={cn("rounded border px-1 py-px font-mono text-[10px] uppercase tracking-wider", real ? "border-success/40 text-success" : "border-warning/40 text-warning")}>{real ? "session" : "example"}</span>
);
const Card = ({ title, tag, children, className }: { title: string; tag?: boolean; children: React.ReactNode; className?: string }) => (
  <section className={cn("min-w-0 space-y-3 rounded-lg border bg-card p-4", className)}>
    <div className="flex items-center justify-between gap-2"><Eyebrow>{title}</Eyebrow>{tag !== undefined && <Tag real={tag} />}</div>
    {children}
  </section>
);

function Spark({ xs, label, good }: { xs: number[]; label: string; good: "down" | "up" }) {
  const w = 120, h = 32, lo = Math.min(...xs), hi = Math.max(...xs), r = hi - lo || 1;
  const pts = xs.map((v, i) => `${(i / Math.max(1, xs.length - 1)) * w},${h - 3 - ((v - lo) / r) * (h - 6)}`).join(" ");
  const first = xs[0], last = xs[xs.length - 1], up = last >= first;
  const better = good === "down" ? !up : up;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" role="img" aria-label={`${label}: from ${Math.round(first)} to ${Math.round(last)}`} preserveAspectRatio="none">
      <polyline points={pts} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className={better ? "stroke-success" : "stroke-warning"} />
    </svg>
  );
}

export function ControlPlane() {
  const { dom, rt, fac, kn, lc, gates, autonomyRows, act, prefs } = useWb();
  const { s } = useLoom();
  const pendingOrders = s.work.flatMap(item => {
    const order = item.outcomeOrder;
    const owner = order && ownerRole(order.status);
    return order && owner ? [{ order, owner }] : [];
  });
  const [range, setRange] = useState<"live" | "all">("live");
  const go = (v: string) => act.setView(v);

  const m = useMemo(() => {
    const ev = dom.evidence; const passed = ev.filter((e) => e.state === "passed" || e.state === "approved").length;
    const failed = ev.filter((e) => e.state === "failed" || e.state === "blocked").length;
    const review = ev.filter((e) => e.state === "needs-review").length;
    const open = gates.filter((g) => g.status === "open").length; const stale = gates.filter((g) => g.status === "stale").length;
    const tasks = Object.values(rt.tasks); const running = tasks.filter((t) => t.state === "running" || t.state === "claimed").length;
    const spent = dom.cost; const ceiling = dom.plan?.estimate.ceiling ?? null;
    const reqs = lc.reqs; const approved = reqs.filter((r) => r.status === "approved").length;
    const fed = reqs.filter((r) => r.origin === "incident" || r.origin === "evolution").length;
    const openInc = lc.incidents.filter((i) => i.state !== "resolved");
    const openFind = lc.findings.filter((f) => f.state === "open");
    const prov = PROV.map((p) => fac.prov[p.id]?.level ?? "not-configured");
    const healthy = prov.filter((l) => l === "validated").length; const critical = prov.filter((l) => l === "failed").length;
    const warning = prov.length - healthy - critical;
    return { passed, failed, review, total: ev.length, open, stale, running, tasks: tasks.length, spent, ceiling, reqs: reqs.length, approved, fed, openInc, openFind, healthy, warning, critical, provTotal: prov.length };
  }, [dom, rt, fac, lc, gates]);

  /* the nine-stage spine, each stage counted from real state */
  const flow = useMemo(() => {
    const adrOpen = lc.adrs.filter((a) => a.state !== "approved" && a.state !== "rejected").length;
    const rel = lc.rel.deployed.length;
    type S = { n: number; label: string; count: number; unit: string; tone: Tone; view: string };
    const s: S[] = [
      { n: 1, label: "Talk", count: dom.messages.filter((x) => x.from === "user").length, unit: "asks", tone: dom.messages.some((x) => x.from === "user") ? "ok" : "idle", view: "conversation" },
      { n: 2, label: "Understand", count: lc.estate.discovered.length, unit: "assets", tone: lc.estate.discovered.length ? "ok" : "idle", view: "l-estate" },
      { n: 3, label: "Plan", count: m.reqs, unit: "reqs", tone: m.reqs === 0 ? "idle" : m.approved === m.reqs ? "ok" : "warn", view: "l-req" },
      { n: 4, label: "Design", count: adrOpen, unit: "open ADRs", tone: adrOpen ? "warn" : lc.adrs.length ? "ok" : "idle", view: "l-arch" },
      { n: 5, label: "Execute", count: m.running, unit: "running", tone: rt.status === "blocked" ? "bad" : rt.status === "running" ? "ok" : rt.status === "done" ? "ok" : "idle", view: "execution" },
      { n: 6, label: "Verify", count: m.passed, unit: `/${m.total} passed`, tone: m.failed ? "bad" : m.review ? "warn" : m.total && m.passed === m.total ? "ok" : "idle", view: "verify" },
      { n: 7, label: "Release", count: rel, unit: "envs live", tone: lc.rel.halted ? "bad" : rel ? "ok" : "idle", view: "l-release" },
      { n: 8, label: "Operate", count: m.openInc.length, unit: "open", tone: m.openInc.length ? "bad" : "ok", view: "l-ops" },
      { n: 9, label: "Evolve", count: m.openFind.length, unit: "findings", tone: m.openFind.length ? "warn" : "ok", view: "l-evolve" },
    ];
    return s;
  }, [dom, rt, lc, m]);

  /* everything that needs a person, in one list */
  const asks = useMemo(() => {
    type A = { id: string; text: string; tone: Tone; view: string; kind: string };
    const a: A[] = [];
    if (rt.pending) a.push({ id: "pend", kind: "Approval", tone: "bad", view: "execution", text: `${rt.pending.agent} wants to: ${rt.pending.action}` });
    if (dom.delivery === "ready") a.push({ id: "deliv", kind: "Delivery", tone: "warn", view: "delivery", text: "Verified change is ready for delivery approval" });
    if (m.failed) a.push({ id: "fail", kind: "Verify", tone: "bad", view: "verify", text: `${m.failed} verification check${m.failed > 1 ? "s" : ""} failed or blocked` });
    if (m.review) a.push({ id: "rev", kind: "Verify", tone: "warn", view: "verify", text: `${m.review} evidence item${m.review > 1 ? "s" : ""} need a human review` });
    lc.adrs.filter((x) => x.state === "in-review").forEach((x) => a.push({ id: x.id, kind: "Architecture", tone: "warn", view: "l-arch", text: `${x.id}: ${x.title} awaits review` }));
    m.openInc.forEach((i) => a.push({ id: i.id, kind: "Incident", tone: "bad", view: "l-ops", text: `${i.id} ${i.sev}: ${i.title} (${i.state})` }));
    lc.exps.filter((x) => x.state === "measured").forEach((x) => a.push({ id: x.id, kind: "Factory change", tone: "warn", view: "f-evolve", text: `${x.title}: measured, awaiting decision` }));
    kn.docs.filter((d) => d.state === "under-review").forEach((d) => a.push({ id: d.id, kind: "Knowledge", tone: "warn", view: "k-docs", text: `“${d.title}” is under review` }));
    kn.docs.filter((d) => d.state === "stale").forEach((d) => a.push({ id: "st" + d.id, kind: "Knowledge", tone: "warn", view: "k-docs", text: `“${d.title}” is stale` }));
    kn.sources.filter((s) => s.status === "inaccessible").forEach((s) => a.push({ id: s.id, kind: "Knowledge", tone: "bad", view: "k-sources", text: `Source ${s.name} is inaccessible, so its facts are unknown` }));
    lc.ct.items.forEach((x) => { const k = lc.ct.checks[x.id]; if (k && k.violations.length) a.push({ id: "ct" + x.id, kind: "Contract", tone: "bad", view: "l-contracts", text: `${x.name}: ${k.violations.length} contract violation${k.violations.length > 1 ? "s" : ""} found` }); else if (!x.owner) a.push({ id: "ctown" + x.id, kind: "Contract", tone: "warn", view: "l-contracts", text: `${x.name} has no owner` }); });
    if (m.stale) a.push({ id: "gstale", kind: "Factory", tone: "bad", view: "f-commission", text: "Configuration changed since acceptance. Re-commission the factory" });
    if (lc.outage) a.push({ id: "outage", kind: "Factory", tone: "bad", view: "f-ops", text: "Factory outage is active" });
    lc.alerts.forEach((t, i) => a.push({ id: "al" + i, kind: "Factory", tone: "warn", view: "f-ops", text: t }));
    if (!fac.acceptance) a.push({ id: "uncomm", kind: "Factory", tone: "warn", view: "f-overview", text: "Factory is not commissioned. Work cannot run until the development gate opens" });
    return a;
  }, [rt, dom, m, lc, kn, fac]);

  const work = useMemo(() => {
    type W = { id: string; title: string; stage: string; tone: Tone; view: string };
    const w: W[] = [];
    if (dom.plan) w.push({ id: "WI", title: dom.plan.problem.slice(0, 70), stage: dom.stage.replace("-", " "), tone: rt.status === "blocked" ? "bad" : dom.stage === "delivered" ? "ok" : "warn", view: "conversation" });
    lc.reqs.filter((r) => r.status !== "rejected").slice(0, 6).forEach((r) => w.push({ id: r.id, title: r.text.slice(0, 70), stage: r.status === "approved" ? (r.adr ? "designed" : "approved") : "draft", tone: r.status === "approved" ? "ok" : "warn", view: "l-req" }));
    m.openInc.forEach((i) => w.push({ id: i.id, title: i.title, stage: `incident ${i.state}`, tone: "bad", view: "l-ops" }));
    if (lc.rel.build) w.push({ id: "REL", title: `Release ${lc.rel.build}`, stage: lc.rel.halted ? "halted" : lc.rel.started ? `canary ${lc.rel.canary}%` : lc.rel.deployed.length ? "deployed" : "preparing", tone: lc.rel.halted ? "bad" : "warn", view: "l-release" });
    return w;
  }, [dom, rt, lc, m]);

  const feed = useMemo(() => {
    const e: { at: string; who: string; text: string; tone: Tone }[] = [];
    rt.timeline.slice(-8).forEach((t) => e.push({ at: t.at, who: t.agent, text: t.text, tone: t.kind === "blocker" ? "bad" : t.kind === "verified" ? "ok" : "idle" }));
    lc.log.slice(0, 8).forEach((l) => e.push({ at: l.at, who: l.by, text: l.text, tone: "idle" }));
    dom.audit.slice(-8).forEach((a) => e.push({ at: a.at, who: a.who, text: `${a.action}${a.allowed ? "" : " (refused)"}`, tone: a.allowed ? "idle" : "bad" }));
    kn.trail.slice(-6).forEach((k) => e.push({ at: k.at, who: k.by, text: k.action, tone: "idle" }));
    return e.slice(range === "live" ? -10 : -40).reverse();
  }, [rt, lc, dom, kn, range]);

  const teams = useMemo(() => {
    const byAgent = (id: string) => Object.values(rt.tasks).filter((t) => t.agent === id);
    return AGENTS.map((a) => {
      const t = byAgent(a.id); const run = t.filter((x) => x.state === "running" || x.state === "claimed").length;
      const wait = t.filter((x) => x.state === "queued" || x.state === "blocked").length; const done = t.filter((x) => x.state === "verified").length;
      const tone: Tone = t.some((x) => x.state === "blocked") ? "bad" : run ? "ok" : wait ? "warn" : "idle";
      return { a, run, wait, done, tone };
    });
  }, [rt]);

  const knowledge = {
    published: kn.docs.filter((d) => d.state === "published" || d.state === "approved").length, docs: kn.docs.length,
    ver: kn.records[0]?.v ?? null, claims: kn.claims.length, evidence: kn.evidence.length, rev: kn.rev,
    answered: kn.cold ? kn.cold.filter((c) => c.state === "passed").length : null,
  };

  const hist = useMemo(() => ({ cost: DELIVERED.map(costOf), cycle: DELIVERED.map((d) => d.cycle), rework: DELIVERED.map((d) => d.rework) }), []);
  const auto = wfStats("autonomous"); const trad = wfStats("traditional");
  const pct = m.provTotal ? Math.round((m.healthy / m.provTotal) * 100) : 0;
  const overall: { t: Tone; label: string } = m.critical || lc.outage || m.stale || m.failed ? { t: "bad", label: "Attention needed" } : asks.length ? { t: "warn", label: `${asks.length} need a decision` } : fac.acceptance ? { t: "ok", label: "All systems healthy" } : { t: "idle", label: "Not commissioned" };
  const circ = 2 * Math.PI * 42;
  const seg = (n: number) => (m.provTotal ? (n / m.provTotal) * circ : 0);

  const kpis: { label: string; value: string; sub: string; real: boolean; view: string; tone: Tone }[] = [
    { label: "Gates open", value: `${m.open} / 3`, sub: m.stale ? "config changed" : fac.acceptance ? "commissioned" : "not commissioned", real: true, view: "f-commission", tone: m.stale ? "bad" : m.open ? "ok" : "idle" },
    { label: "Verification rate", value: m.total ? `${Math.round((m.passed / m.total) * 100)}%` : "n/a", sub: m.total ? `${m.passed} of ${m.total} checks passed` : "no checks run yet", real: true, view: "verify", tone: m.failed ? "bad" : m.total && m.passed === m.total ? "ok" : "idle" },
    { label: "Agents working", value: `${m.running}`, sub: `${m.tasks} task${m.tasks === 1 ? "" : "s"} in the run`, real: true, view: "execution", tone: m.running ? "ok" : "idle" },
    { label: "Needs a decision", value: `${asks.length}`, sub: asks.length ? "listed below" : "nothing waiting", real: true, view: "conversation", tone: asks.some((x) => x.tone === "bad") ? "bad" : asks.length ? "warn" : "ok" },
    { label: "Spent vs ceiling", value: m.ceiling ? `${m.spent} / ${m.ceiling}` : `${m.spent}`, sub: m.ceiling ? "units, current work item" : "units, no plan yet", real: true, view: "economics", tone: m.ceiling && m.spent > m.ceiling ? "bad" : "idle" },
  ];

  const ICONS = [MessageSquare, Search, ListChecks, PencilRuler, Code2, ShieldCheck, Rocket, Activity, Sprout];
  const ACC: Record<string, { box: string; icon: string }> = {
    indigo: { box: "from-indigo-500/20 to-indigo-500/0 border-indigo-500/30", icon: "bg-indigo-500/20 text-indigo-400" },
    emerald: { box: "from-emerald-500/20 to-emerald-500/0 border-emerald-500/30", icon: "bg-emerald-500/20 text-emerald-400" },
    sky: { box: "from-sky-500/20 to-sky-500/0 border-sky-500/30", icon: "bg-sky-500/20 text-sky-400" },
    amber: { box: "from-amber-500/20 to-amber-500/0 border-amber-500/30", icon: "bg-amber-500/20 text-amber-400" },
    teal: { box: "from-teal-500/20 to-teal-500/0 border-teal-500/30", icon: "bg-teal-500/20 text-teal-400" },
  };
  const kIcons = [Factory, BadgeCheck, Zap, Hourglass, Coins]; const kAcc = ["indigo", "emerald", "sky", "amber", "teal"];
  const col = 980 / 9; const cx = (i: number) => (i + 0.5) * col;
  const metrics: { l: string; v: string; s: string; xs: number[]; c: string }[] = [
    { l: "Cost per change", v: `${Math.round(auto.perTask)}`, s: `units, autonomous; traditional ${Math.round(trad.perTask)}`, xs: hist.cost, c: "stroke-sky-400" },
    { l: "Cycle time", v: `${auto.cycle.toFixed(1)}d`, s: `autonomous; traditional ${trad.cycle.toFixed(1)}d`, xs: hist.cycle, c: "stroke-emerald-400" },
    { l: "Rework cost", v: `${Math.round(hist.rework.reduce((a, b) => a + b, 0) / hist.rework.length)}`, s: "units per change, all samples", xs: hist.rework, c: "stroke-amber-400" },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-6 md:px-6" data-testid="control-plane">
      <header className="flex flex-wrap items-end justify-between gap-3 rounded-xl border bg-gradient-to-br from-primary/15 via-transparent to-transparent p-4">
        <div className="space-y-1"><Eyebrow>Control plane</Eyebrow><h2 className="text-2xl font-semibold" data-testid="cp-name">{lc.factories.find((f) => f.id === lc.active)?.name ?? "Factory"}</h2>
          <p className="text-sm text-muted-foreground">Coordinate the factory, manage the software lifecycle and keep quality, governance and continuity in view. Role: <b className="text-foreground">{prefs.role}</b>.</p></div>
        <span data-testid="cp-overall" className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium", TONE[overall.t])}><span className={cn("h-2 w-2 rounded-full", DOT[overall.t])} aria-hidden />{overall.label}</span>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="cp-kpis">
        {kpis.map((k, i) => { const I = kIcons[i]; const a = ACC[kAcc[i]]; return (
          <button key={k.label} onClick={() => go(k.view)} className={cn("flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3 rounded-xl border bg-gradient-to-br p-3 text-left transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2", a.box)}>
            <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-lg", a.icon)}><I className="h-5 w-5" aria-hidden /></span>
            <span className="w-full min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1"><span className="text-2xl font-semibold tabular-nums leading-tight">{k.value}</span><span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[k.tone])} aria-hidden /></span>
              <span className="block text-xs font-medium">{k.label}</span>
              <span className="block text-[11px] text-muted-foreground">{k.sub}</span>
            </span>
          </button>); })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <Card title="Engineering flow" tag>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">Nine lifecycle stages, counted from this session. Select a stage to open it.</p>
              <div role="group" aria-label="Activity range" className="inline-flex overflow-hidden rounded-full border text-xs">
                {(["live", "all"] as const).map((r) => <button key={r} aria-pressed={range === r} onClick={() => setRange(r)} className={cn("px-3 py-1", range === r ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{r === "live" ? "Recent" : "Longer"}</button>)}
              </div>
            </div>
            <div className="overflow-x-auto pb-1"><div className="min-w-[800px]">
              <ol className="flex gap-0.5" data-testid="cp-flow">
                {flow.map((s, i) => { const I = ICONS[i]; return (
                  <li key={s.n} className="min-w-0 flex-1">
                    <button onClick={() => go(s.view)} aria-label={`${s.n}. ${s.label}: ${s.count} ${s.unit}`} data-tone={s.tone}
                      style={{ clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}
                      className={cn("flex h-[84px] w-full flex-col items-center justify-center gap-0.5 border-y px-3 text-center transition hover:brightness-125 focus-visible:outline focus-visible:outline-2", TONE[s.tone])}>
                      <I className="h-4 w-4" aria-hidden />
                      <span className="w-full truncate text-[11px] font-medium">{s.label} <span className="tabular-nums">({s.count})</span></span>
                      <span className="w-full truncate text-[11px]">{s.unit}</span>
                    </button>
                  </li>); })}
              </ol>
              <svg viewBox="0 0 980 84" className="h-[84px] w-full" aria-hidden data-testid="cp-loops">
                <defs><marker id="arr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" className="fill-current" /></marker></defs>
                <g className={m.failed ? "text-destructive" : "text-muted-foreground"}>
                  <path d={`M${cx(5)} 4 C${cx(5)} 30, ${cx(4)} 30, ${cx(4)} 6`} fill="none" strokeWidth="2" stroke="currentColor" markerEnd="url(#arr)" />
                  <text x={(cx(4) + cx(5)) / 2} y="44" textAnchor="middle" className="fill-current text-[11px]">Rework ({m.failed})</text>
                </g>
                <g className={m.fed ? "text-warning" : "text-muted-foreground"}>
                  <path d={`M${cx(8)} 4 C${cx(8)} 78, ${cx(2)} 78, ${cx(2)} 6`} fill="none" strokeWidth="2" stroke="currentColor" markerEnd="url(#arr)" />
                  <text x={(cx(2) + cx(8)) / 2} y="76" textAnchor="middle" className="fill-current text-[11px]">Feedback to Plan: requirements raised from incidents and findings ({m.fed})</text>
                </g>
              </svg>
            </div></div>
          </Card>

          <Card title="Needs a decision" tag>
            {pendingOrders.length > 0 && <ul className="grid gap-2" aria-label="Outcome order decisions">
              {pendingOrders.map(({ order, owner }) => <li key={order.id}>
                <a className="block break-words rounded-md border p-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" href={`/workbench?change=${order.id}&view=outcome-order`}>
                  <strong>{order.title}</strong><span className="block text-muted-foreground">{STATUS_LABEL[order.status]} · {ACTORS[owner]}</span>
                </a>
              </li>)}
            </ul>}
            <Link href="/work" className="inline-block text-sm underline underline-offset-4">Browse all orders</Link>
            {asks.length === 0 && pendingOrders.length > 0 ? null : asks.length === 0 ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden />Nothing is waiting on a person.</p> : (
              <ul className="grid gap-1.5 md:grid-cols-2" data-testid="cp-asks">
                {asks.slice(0, 10).map((a) => (
                  <li key={a.id}><button onClick={() => go(a.view)} className="flex h-full w-full items-start gap-2 rounded-lg border p-2 text-left text-sm hover:bg-muted">
                    <span className={cn("mt-0.5 shrink-0 rounded border px-1.5 py-px text-[11px]", TONE[a.tone])}>{a.kind}</span><span className="min-w-0 flex-1">{a.text}</span><ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button></li>
                ))}
                {asks.length > 10 && <li className="text-xs text-muted-foreground">{asks.length - 10} more not shown.</li>}
              </ul>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
            <Card title="Agent teams" tag>
              <ul className="grid gap-2 sm:grid-cols-2" data-testid="cp-teams">
                {teams.map(({ a, run, wait, done, tone }) => { const tot = run + wait + done; return (
                  <li key={a.id} className="space-y-2 rounded-lg border bg-muted/20 p-3 text-sm">
                    <div className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.name}</span><span className="block truncate text-xs text-muted-foreground">{a.role}</span></span><span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[tone])} aria-hidden /></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${done} of ${tot} tasks verified`}><div className="h-full bg-success" style={{ width: tot ? `${(done / tot) * 100}%` : "0%" }} /></div>
                    <p className="text-xs tabular-nums text-muted-foreground">{run} active · {wait} waiting · {done} verified</p>
                  </li>); })}
              </ul>
              <p className="text-xs text-muted-foreground">Task counts in the current run. Approved autonomy per capability: <button className="inline-block min-h-6 underline" onClick={() => go("g-policy")}>Governance</button>.{autonomyRows.length ? "" : ""}</p>
            </Card>
            <Card title="Factory health" tag>
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 -rotate-90" role="img" aria-label={`${pct}% of provisioning validated`}>
                  <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-muted" />
                  <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="butt" strokeDasharray={`${seg(m.healthy)} ${circ}`} className="stroke-success" />
                  <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeDasharray={`${seg(m.warning)} ${circ}`} strokeDashoffset={-seg(m.healthy)} className="stroke-warning" />
                  <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeDasharray={`${seg(m.critical)} ${circ}`} strokeDashoffset={-(seg(m.healthy) + seg(m.warning))} className="stroke-destructive" />
                </svg>
                <div className="min-w-0 space-y-0.5 text-sm" data-testid="cp-health">
                  <p className="text-2xl font-semibold tabular-nums">{pct}%</p>
                  <p className="text-success">Healthy {m.healthy}</p><p className="text-warning">Warning {m.warning}</p><p className="text-destructive">Critical {m.critical}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Of {m.provTotal} provisioning items, validated versus not yet or failed.</p>
              <ul className="space-y-1 text-xs">
                {gates.map((g) => <li key={g.env} className="flex items-center justify-between gap-2"><span className="capitalize">{g.env}</span><span className={cn("rounded border px-1.5 py-px", TONE[g.status === "open" ? "ok" : g.status === "stale" ? "bad" : "idle"])}>{g.status}</span></li>)}
              </ul>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Key metrics: delivery history" tag={false}>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3" data-testid="cp-metrics">
                {metrics.map((x) => (
                  <li key={x.l} className="space-y-1 rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{x.l}</p><p className="text-2xl font-semibold tabular-nums">{x.v}</p>
                    <svg viewBox="0 0 120 32" className="h-8 w-full" role="img" aria-label={x.l} preserveAspectRatio="none"><polyline fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className={x.c} points={x.xs.map((v, i) => `${(i / Math.max(1, x.xs.length - 1)) * 120},${29 - ((v - Math.min(...x.xs)) / (Math.max(...x.xs) - Math.min(...x.xs) || 1)) * 26}`).join(" ")} /></svg>
                    <p className="text-[11px] text-muted-foreground">{x.s}</p></li>
                ))}
              </ul>
              <MockNote>Scripted delivery history ({DELIVERED.length} sample changes), the same sample Economics uses. Not measured from this session.</MockNote>
            </Card>
            <Card title="Active work items" tag>
              {work.length === 0 ? <p className="text-sm text-muted-foreground">No work in flight. Start in Talk, or extract requirements.</p> : (
                <ul className="space-y-1.5" data-testid="cp-work">
                  {work.map((w) => (
                    <li key={w.id}><button onClick={() => go(w.view)} className="flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm hover:bg-muted">
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[w.tone])} aria-hidden /><span className="shrink-0 font-mono text-xs text-muted-foreground">{w.id}</span><span className="min-w-0 flex-1 truncate">{w.title}</span>
                      <span className={cn("shrink-0 rounded-full border px-2 py-px text-[11px] capitalize", TONE[w.tone])}>{w.stage}</span>
                    </button></li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <Card title="Live activity" tag>
            {feed.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet this session.</p> : (
              <ol className="relative max-h-[420px] space-y-3 overflow-y-auto pr-1 text-sm before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-border" data-testid="cp-feed">
                {feed.map((f, i) => <li key={i} className="relative flex gap-3"><span className={cn("relative z-10 mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ring-2 ring-card", DOT[f.tone])} aria-hidden /><span className="min-w-0 flex-1"><span className="break-words">{f.text}</span><span className="block text-xs text-muted-foreground">{f.who} · {f.at}</span></span></li>)}
              </ol>
            )}
          </Card>
          <Card title="Knowledge and traceability" tag>
            <ul className="space-y-2 text-sm" data-testid="cp-knowledge">
              <li className="flex justify-between gap-2"><span className="flex items-center gap-2"><BookOpenCheck className="h-4 w-4 text-muted-foreground" aria-hidden />Documents published</span><b className="tabular-nums">{knowledge.published} / {knowledge.docs}</b></li>
              <li className="flex justify-between gap-2"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden />Software passport</span><b>{kn.ingested ? `revision ${knowledge.rev}` : "not built"}</b></li>
              <li className="flex justify-between gap-2"><span className="flex items-center gap-2"><CircleDot className="h-4 w-4 text-muted-foreground" aria-hidden />Continuity record</span><b>{knowledge.ver ? `v${knowledge.ver}` : "none"}</b></li>
              <li className="flex justify-between gap-2"><span className="flex items-center gap-2"><Gauge className="h-4 w-4 text-muted-foreground" aria-hidden />Claims, evidence links</span><b className="tabular-nums">{knowledge.claims}, {knowledge.evidence}</b></li>
              <li className="flex justify-between gap-2"><span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-muted-foreground" aria-hidden />Cold-start questions</span><b>{knowledge.answered === null ? "not run" : `${knowledge.answered} / ${kn.cold?.length}`}</b></li>
            </ul>
            <button onClick={() => go("k-explorer")} className="inline-block min-h-6 text-xs underline">Open the knowledge explorer</button>
          </Card>
        </div>
      </div>

      <MockNote>Counts, gates, approvals, activity and health are computed from this session&apos;s state. Incidents, findings, agent behaviour and delivery history are scripted, and nothing here is connected to a real system or measured over time. There are no trend deltas because there is no previous period to compare with.</MockNote>
    </div>
  );
}
