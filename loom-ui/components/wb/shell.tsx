"use client";
import "./register";
import { OutcomeOrder } from "@/components/loom/outcome-order";
import { useLoom } from "@/lib/store";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Activity, BookOpen, Bot, Briefcase, ChevronDown, Factory, FolderGit2, Gauge, LayoutGrid, Map as MapIcon, Menu, MessageSquare, Moon, PanelRight, Puzzle, ShieldCheck, ShieldHalf, Sun, Triangle, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useDemoSession } from "@/lib/demo-session";
import { ROLES } from "@/lib/wb/policy";
import { EvidenceBasisNote } from "@/components/loom/evidence-basis";
import { getComponent } from "@/lib/wb/registry";
import { nextStep } from "@/lib/wb/next-step";
import { tabKeys } from "@/lib/wb/tab-keys";
import { useWb, WbProvider } from "@/lib/wb/store";
import type { RoleId } from "@/lib/wb/types";
import { ContextPanel } from "./context-panel";
import { InteractionBar } from "./interaction-bar";
import { ELSEWHERE_IDS, ElsewhereView, ExtensionSlot } from "./view-misc";

type Tab = { id: string; label: string; comp: string };
const T = (id: string, label: string, comp?: string): Tab => ({ id, label, comp: comp ?? `view.${id}` });
const FACTORY_TABS: Tab[] = [T("f-overview", "Overview"), T("f-discover", "Discovery"), T("f-assess", "Assessment"), T("f-blueprint", "Blueprint"), T("f-setup", "Setup"), T("f-commission", "Commissioning"), T("f-ops", "Operations"), T("f-evolve", "Evolution"), T("f-frontier", "Cost frontier"), T("f-registry", "Registry")];
const KNOWLEDGE_TABS: Tab[] = [T("k-explorer", "Explorer"), T("k-sources", "Sources"), T("k-docs", "Docs"), T("k-passport", "Passport"), T("k-search", "Search and context"), T("k-graph", "Graph"), T("k-timeline", "Timeline"), T("k-health", "Health")];
/** The lifecycle spine: each stage owns the views that serve it. */
const STAGES: { n: string; tabs: Tab[] }[] = [
  { n: "Talk", tabs: [T("conversation", "Conversation")] },
  { n: "Understand", tabs: [T("l-estate", "Software estate"), T("l-contracts", "Contracts"), T("map", "Map")] },
  { n: "Plan", tabs: [T("l-req", "Requirements"), T("l-est", "Estimation"), T("plan", "Plan")] },
  { n: "Design", tabs: [T("l-arch", "Architecture"), T("l-ux", "UX design")] },
  { n: "Execute", tabs: [T("l-dev", "Engineering"), T("execution", "Execution"), T("code", "Code")] },
  { n: "Verify", tabs: [T("verify", "Verify"), T("l-verif", "Verification")] },
  { n: "Release", tabs: [T("l-release", "Release"), T("delivery", "Delivery")] },
  { n: "Operate", tabs: [T("l-ops", "Operations")] },
  { n: "Evolve", tabs: [T("l-evolve", "Evolution")] },
];
const ADMIN_TABS: Tab[] = [T("c-plane", "Control plane"), T("g-policy", "Governance"), T("economics", "Economics"), T("agents", "Agents"), T("extensions", "Extensions"), T("workspace", "Workspace")];
const ALL_TABS: Tab[] = [...FACTORY_TABS, ...KNOWLEDGE_TABS, ...STAGES.flatMap((x) => x.tabs), ...ADMIN_TABS];
const stageOf = (view: string) => STAGES.find((x) => x.tabs.some((t) => t.id === view));
const isStage = (view: string) => !view.startsWith("f-") && !view.startsWith("k-") && !ADMIN_TABS.some((t) => t.id === view);

function useNav() {
  const { dom, rt } = useWb();
  // Navigation is contextual: items appear when there is something behind them.
  const items = [
    { id: "c-plane", label: "Home", icon: Gauge, show: true },
    { id: "conversation", label: "Work", icon: MessageSquare, show: true },
    { id: "k-explorer", label: "Knowledge", icon: BookOpen, show: true },
    { id: "f-overview", label: "Factory", icon: Factory, show: true },
  ].filter((i) => i.show);
  const more = [
    { id: "map", label: "Software map", icon: MapIcon }, { id: "g-policy", label: "Governance", icon: ShieldHalf }, { id: "economics", label: "Economics", icon: Wallet },
    { id: "agents", label: "Agents", icon: Bot }, { id: "extensions", label: "Extensions", icon: Puzzle },
    { id: "portfolio", label: "Portfolio", icon: Briefcase }, { id: "factories", label: "Factories", icon: Factory }, { id: "projects", label: "Projects", icon: FolderGit2 },
    { id: "operations", label: "Operations", icon: Activity }, { id: "workspace", label: "Workspace layout", icon: LayoutGrid },
  ];
  return { items, more, live: rt.status === "running" };
}

function NavList({ compact, onPick }: { compact?: boolean; onPick?: () => void }) {
  const { ws, prefs, act } = useWb();
  const { items, more } = useNav();
  const active = (id: string) => (id === "f-overview" ? ws.view.startsWith("f-") : id === "k-explorer" ? ws.view.startsWith("k-") : id === "conversation" ? isStage(ws.view) && ws.view !== "map" : ws.view === id);
  const Item = ({ id, label, icon: Icon }: { id: string; label: string; icon: React.ElementType }) => (
    <button onClick={() => { act.setView(id); onPick?.(); }} aria-current={active(id) ? "page" : undefined} title={label}
      className={cn("flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active(id) && "bg-accent text-foreground", compact && "justify-center px-0")}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden />{!compact && <span className="truncate">{label}</span>}</button>);
  return (
    <nav aria-label="Primary" className="space-y-0.5">
      <Link href="/work" className="flex h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-accent" aria-label="All orders" title="All orders"><Briefcase className="h-4 w-4" aria-hidden />{!compact && "All orders"}</Link>
      {items.map((i) => <Item key={i.id} {...i} />)}
      <button onClick={act.toggleNavMore} aria-expanded={prefs.navMore} className={cn("mt-2 flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground", compact && "justify-center px-0")}>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", prefs.navMore && "rotate-180")} aria-hidden />{!compact && "More"}</button>
      {prefs.navMore && more.map((i) => <Item key={i.id} {...i} />)}
    </nav>
  );
}

function TopBar() {
  const { prefs, dom, rt, act, ws, journey } = useWb();
  const { profile, signOut, loaded } = useDemoSession();
  const isOutcome = ws.view === "outcome-order";
  const attention = isOutcome ? null : rt.pending ? "Approval needed" : dom.evidence.some((e) => e.state === "needs-review") ? "Review needed" : dom.delivery === "ready" ? "Ready to approve" : rt.status === "blocked" ? "Blocked" : null;
  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b px-2 sm:gap-2 sm:px-3">
      <Button size="icon" variant="ghost" className="md:hidden" aria-label="Open navigation" onClick={() => act.drawer("nav", true)}><Menu className="h-4 w-4" /></Button>
      <Link href="/" className="flex items-center gap-1.5 font-semibold tracking-tight" aria-label="Loom home" title="Loom home"><Triangle className="h-3.5 w-3.5 fill-foreground" aria-hidden />Loom</Link>
      <span className="hidden text-muted-foreground sm:inline">/</span>
      <span className="hidden min-w-0 truncate text-sm sm:inline">{loaded ? profile?.workspaceName ?? "Demo workspace" : "Loading workspace…"} <span className="text-muted-foreground">·</span> {journey?.factoryName ?? (loaded ? profile?.factoryName ?? "Customer Platform" : "")} <span className="text-muted-foreground">·</span> {journey?.title ?? "Validate limit on GET /customers"}</span>
      <Badge variant="dashed" className="ml-1 hidden lg:inline-flex">Example data · scripted</Badge>
      <span className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
        {attention && <button onClick={() => act.setView(rt.pending ? "execution" : dom.delivery === "ready" ? "delivery" : "verify")} className="flex items-center gap-1 rounded border border-warning/50 bg-warning/10 px-2 py-1 text-xs font-medium text-warning"><span aria-hidden>▲</span>{attention}</button>}
        {!isOutcome && <><label className="sr-only" htmlFor="role">Role</label>
        <select id="role" value={prefs.role} onChange={(e) => act.setRole(e.target.value as RoleId)} className="h-8 w-24 min-w-0 max-w-[9.5rem] rounded-md sm:w-auto border bg-background px-1.5 text-xs">
          {(Object.keys(ROLES) as RoleId[]).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}</select></>}
        <Button asChild variant="ghost" size="sm" className="inline-flex px-1.5 text-xs sm:px-2"><Link href="/onboarding">Workspace</Link></Button>
        <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex"><Link href="/sign-in" onClick={signOut}>Sign out</Link></Button>
        <Button size="icon" variant="ghost" aria-label={prefs.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={() => act.setTheme(prefs.theme === "dark" ? "light" : "dark")}>{prefs.theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</Button>
        {!isOutcome && <><Button size="icon" variant="ghost" className="relative xl:hidden" aria-label="Open context panel" onClick={() => act.drawer("ctx", true)}><PanelRight className="h-4 w-4" />{attention && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning" aria-hidden />}</Button>
        <Button size="icon" variant="ghost" className="relative hidden xl:inline-flex" aria-label={ws.ctxDock ? "Hide context panel" : "Show context panel"} aria-pressed={ws.ctxDock} onClick={act.toggleDock}><PanelRight className="h-4 w-4" />{attention && !ws.ctxDock && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning" aria-hidden />}</Button></>}
      </span>
      {!isOutcome && <h1 className="sr-only" aria-live="polite">{ALL_TABS.find((t) => t.id === ws.view)?.label ?? "Loom workbench"}</h1>}
    </header>
  );
}

function ViewTabs() {
  const { ws, dom, extensions, act, rt, lc } = useWb();
  const extViews = extensions.filter((e) => dom.ext.includes(e.id)).flatMap((e) => (e.contributes.views ?? []).map((v) => ({ id: v.id, label: v.label, comp: v.component })));
  const isExt = extViews.some((v) => v.id === ws.view);
  const base: Tab[] = ws.view === "extensions" ? ADMIN_TABS : ws.view.startsWith("f-") ? FACTORY_TABS : ws.view.startsWith("k-") ? KNOWLEDGE_TABS : ADMIN_TABS.some((t) => t.id === ws.view) ? ADMIN_TABS : (isExt ? STAGES[1].tabs : (stageOf(ws.view)?.tabs ?? STAGES[0].tabs));
  const tabs = isExt || stageOf(ws.view)?.n === "Understand" || ws.view === "extensions" ? [...base, ...extViews] : base;
  const badge = (id: string) => (id === "execution" && rt.pending) || (id === "verify" && dom.evidence.some((e) => e.state === "needs-review" || e.state === "failed")) || (id === "delivery" && dom.delivery === "ready")
    || (id === "l-ops" && lc.incidents.some((i) => i.state !== "resolved")) || (id === "l-arch" && lc.adrs.some((a) => a.state === "in-review"));
  const has = (id: string) => ({ conversation: true, map: dom.analysis === "done", plan: !!dom.plan, execution: rt.timeline.length > 0, code: ["executed", "verifying", "verified", "delivered"].includes(dom.stage), verify: ["verified", "verifying", "executed", "delivered"].includes(dom.stage), delivery: dom.delivery !== "none" } as Record<string, boolean>)[id] ?? true;
  return (
    <div role="tablist" aria-label={ws.view.startsWith("f-") ? "Factory views" : ws.view.startsWith("k-") ? "Knowledge views" : "Views"} className="flex shrink-0 overflow-x-auto border-b px-2" onKeyDown={tabKeys}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={ws.view === t.id} tabIndex={ws.view !== t.id && tabs.some((x) => x.id === ws.view) ? -1 : 0} onClick={() => act.setView(t.id)}
          className={cn("relative h-10 shrink-0 px-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", ws.view === t.id && "font-medium text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-foreground", !has(t.id) && ws.view !== t.id && "opacity-50")}>
          {t.label}{badge(t.id) && <span className="ml-1 text-warning" aria-label="needs attention">▲</span>}</button>))}
    </div>
  );
}

function Spine() {
  const { ws, act } = useWb();
  const [expanded, setExpanded] = useState(false);
  if (!isStage(ws.view) && !ws.view.startsWith("l-")) return null;
  const cur = stageOf(ws.view)?.n ?? "Understand";
  const curIndex = Math.max(0, STAGES.findIndex((x) => x.n === cur));
  return (
    <nav aria-label="Software lifecycle" className="relative z-10 shrink-0 border-b px-3 py-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted-foreground">Step {curIndex + 1} of {STAGES.length} <span aria-hidden>·</span> <span className="font-medium text-foreground">{cur}</span></span>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((x) => !x)} className="rounded px-2 py-1 text-muted-foreground underline-offset-4 hover:bg-accent hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {expanded ? "Hide all stages" : "View all stages"}
        </button>
      </div>
      {expanded && <div role="group" aria-label="Lifecycle stages" className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
        {STAGES.map((x, i) => (
          <button key={x.n} type="button" onClick={() => act.setView(x.tabs[0].id)} aria-current={cur === x.n ? "step" : undefined}
            className={cn("relative z-10 rounded border px-1.5 py-0.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", cur === x.n && "border-foreground bg-accent font-medium")}>{i + 1}. {x.n}</button>))}
      </div>}
    </nav>
  );
}

function NextBar() {
  const { fac, dom, rt, kn, gates, ws, act, journey } = useWb();
  const ns = nextStep({ fac, dom, rt, kn, gateStale: gates[0].status === "stale", level: Object.values(fac.prov).filter((p) => p.level === "validated").length, stagesRun: Object.values(fac.stageRun).filter(Boolean).length });
  if (journey?.stage === "accepted" && ["l-ops", "l-evolve", "l-req"].includes(ws.view)) return null;
  if (!ns || ns.view === ws.view) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-accent/40 px-3 py-1.5 text-sm" role="region" aria-label="Next step">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Next</span>
      <span className="hidden min-w-0 flex-1 truncate sm:block">{ns.why}</span>
      <Button size="sm" className="ml-auto sm:ml-0" onClick={() => act.setView(ns.view)}>{ns.label}</Button>
    </div>
  );
}

function Canvas() {
  const { ws, extensions, dom, journey } = useWb();
  const { s } = useLoom();
  const order = s.work.find(w => w.id === journey?.id)?.outcomeOrder;
  if (ws.view === "outcome-order") return <main id="main" className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
    {order ? <OutcomeOrder key={order.id} order={order} workbench /> : <p>Order unavailable. <Link className="underline" href="/work">Open all orders</Link></p>}
  </main>;
  const ext = extensions.filter((e) => dom.ext.includes(e.id)).flatMap((e) => (e.contributes.views ?? []).map((v) => ({ ...v, ext: e.id }))).find((v) => v.id === ws.view);
  const core = ALL_TABS.find((t) => t.id === ws.view)?.comp;
  const registration = core ? getComponent(core) : undefined;
  const Comp = registration?.component;
  return (
    <main id="main" className="min-h-0 flex-1 overflow-y-auto" aria-live="off">
      {registration && Comp ? <><EvidenceBasisNote basis={registration.basis} detail={registration.detail} /><Comp selection={null} config={{}} /></> : ext ? <ExtensionSlot componentId={ext.component} extId={ext.ext} /> : ELSEWHERE_IDS.includes(ws.view) ? <ElsewhereView id={ws.view} /> : <ElsewhereView id="" />}
    </main>
  );
}

function Resizer({ side }: { side: "left" | "right" }) {
  const { prefs, act } = useWb();
  const start = useRef<{ x: number; w: number } | null>(null);
  const clamp = (n: number) => Math.max(side === "left" ? 180 : 280, Math.min(side === "left" ? 360 : 520, n));
  const move = (e: PointerEvent) => { if (!start.current) return; const dx = e.clientX - start.current.x; const w = clamp(start.current.w + (side === "left" ? dx : -dx)); side === "left" ? act.setWidths(w) : act.setWidths(undefined, w); };
  const up = () => { start.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  const w = side === "left" ? prefs.leftW : prefs.rightW;
  return (
    <div role="separator" aria-orientation="vertical" aria-label={`Resize ${side} panel`} aria-valuenow={w} aria-valuemin={side === "left" ? 180 : 280} aria-valuemax={side === "left" ? 360 : 520} tabIndex={0}
      onPointerDown={(e) => { start.current = { x: e.clientX, w }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); }}
      onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? -16 : e.key === "ArrowRight" ? 16 : 0; if (!d) return; const nw = clamp(w + (side === "left" ? d : -d)); side === "left" ? act.setWidths(nw) : act.setWidths(undefined, nw); }}
      className="hidden w-1 shrink-0 cursor-col-resize bg-border/0 hover:bg-border focus-visible:bg-ring lg:block" />
  );
}

function Drawer({ open, onClose, side, label, children }: { open: boolean; onClose: () => void; side: "left" | "right"; label: string; children: React.ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const panel = closeRef.current?.closest("[role=dialog]");
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab") return;
      const items = Array.from(panel?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']") ?? [])
        .filter(item => item.tabIndex >= 0 && item.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && document.activeElement === first && last) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && document.activeElement === last && first) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", h);
    return () => { document.removeEventListener("keydown", h); opener?.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose is a new function each render; re-running would lose the opener
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={label}>
      <div className="absolute inset-0 bg-background/70" aria-hidden="true" onClick={onClose} />
      <div className={cn("absolute inset-y-0 flex w-[min(22rem,90vw)] flex-col border bg-background shadow-xl", side === "left" ? "left-0" : "right-0")}>
        <div className="flex h-12 items-center justify-between border-b px-3"><b className="text-sm">{label}</b><Button ref={closeRef} size="icon" variant="ghost" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></Button></div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Frame() {
  const { prefs, ws, act, layout } = useWb();
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        {/* left: drawer on phones, icon rail on tablets, full column on desktop */}
        <aside className="hidden w-12 shrink-0 border-r p-1.5 md:block lg:hidden"><NavList compact /></aside>
        <aside className="hidden shrink-0 border-r p-2 lg:block" style={{ width: prefs.leftW }}><NavList /></aside>
        <Resizer side="left" />
        <section className="flex min-w-0 flex-1 flex-col" aria-label="Work canvas">
          {ws.view !== "outcome-order" && <><NextBar /><ViewTabs /><Spine /></>}<Canvas />{ws.view !== "outcome-order" && <InteractionBar />}
        </section>
        {ws.ctxDock && layout.rightOpen && !["c-plane", "outcome-order"].includes(ws.view) && <Resizer side="right" />}
        {ws.ctxDock && layout.rightOpen && !["c-plane", "outcome-order"].includes(ws.view) && <aside className="hidden shrink-0 border-l xl:block" style={{ width: prefs.rightW }} aria-label="Intelligence and context"><ContextPanel /></aside>}
      </div>
      <Drawer open={ws.navDrawer} onClose={() => act.drawer("nav", false)} side="left" label="Navigation"><div className="p-2"><NavList onPick={() => act.drawer("nav", false)} /></div></Drawer>
      <Drawer open={ws.ctxDrawer} onClose={() => act.drawer("ctx", false)} side="right" label="Context"><ContextPanel /></Drawer>
    </div>
  );
}

export function Workbench() { return <WbProvider><Frame /></WbProvider>; }
void Gauge;
