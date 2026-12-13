"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { AGENTS } from "@/lib/wb/data";
import { ROLES, ORG_LOCKS } from "@/lib/wb/policy";
import { useWb } from "@/lib/wb/store";
import { EvidenceBasisNote } from "@/components/loom/evidence-basis";
import { getComponent } from "@/lib/wb/registry";
import type { RoleId } from "@/lib/wb/types";
import { Denied, Empty, Eyebrow, MockNote } from "./atoms";
import { TaskPill } from "./atoms";

/* ---------- Agents ---------- */
export function AgentsView() {
  const { rt, dom, act, can, ws } = useWb();
  const ctl = can("agent.control");
  const used = new Set(Object.values(rt.tasks).map((t) => t.agent));
  const status = (id: string) => {
    if (id === "cartographer") return dom.analysis === "done" ? "Finished: map built" : dom.analysis === "running" ? "Analysing" : "Idle";
    if (id === "loom") return rt.status === "idle" ? "Waiting for work" : "Coordinating";
    const mine = Object.entries(rt.tasks).filter(([, t]) => t.agent === id);
    if (!mine.length) return "Idle (not needed yet)";
    return rt.status === "blocked" ? "Blocked: waiting for a human" : mine.every(([, t]) => t.state === "verified") ? "All tasks verified" : rt.status === "running" ? "Working" : "Paused or finished";
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header><Eyebrow>Agents</Eyebrow><h2 className="mt-1 text-xl font-semibold">Four agents, two in use</h2>
        <p className="mt-1 text-sm text-muted-foreground">Loom uses the smallest group that can do the work. Talking to one agent sends your next message only to it.</p></header>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Who are you talking to">
        {[["loom", "Loom (coordinator)"], ["builder", "Builder"], ["verifier", "Verifier"], ["agents", "Builder + Verifier"]].map(([id, label]) => (
          <Button key={id} size="sm" variant={ws.talkTo === id ? "default" : "outline"} aria-pressed={ws.talkTo === id} onClick={() => act.setTalkTo(id)}>{label}</Button>))}
      </div>
      <ul className="divide-y rounded-md border">{AGENTS.map((a) => (
        <li key={a.id} className="space-y-2 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2"><b className="text-base">{a.name}</b><span className="text-muted-foreground">{a.role}</span>
            <Badge variant={used.has(a.id) || a.id === "loom" ? "info" : "dashed"}>{status(a.id)}</Badge><Badge variant="outline">{a.autonomy}</Badge></div>
          <p>{a.objective}</p>
          <dl className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
            <div><dt className="font-medium text-foreground">Tools</dt><dd>{a.tools.join(", ")}</dd></div>
            <div><dt className="font-medium text-foreground">Context it uses</dt><dd>{a.reads.join(", ")}</dd></div>
            <div><dt className="font-medium text-foreground">Not permitted</dt><dd>{a.denied.join(", ")}</dd></div></dl>
          <div className="flex flex-wrap gap-1.5">{Object.entries(rt.tasks).filter(([, t]) => t.agent === a.id).map(([id, t]) => <span key={id} className="inline-flex items-center gap-1 text-xs"><span className="font-mono">{id}</span><TaskPill state={t.state} /></span>)}</div>
          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => { act.setTalkTo(a.id); act.setInput(`@${a.id} `); }}>Message {a.name}</Button>
        </li>))}</ul>
      {!ctl.allow && <Denied reason={ctl.reason} />}
      <MockNote>Agent roles and permissions are examples. Only Claude Code exists as a real executor in Loom today.</MockNote>
    </div>
  );
}

/* ---------- Economics ---------- */
export function EconomicsView() {
  const { dom } = useWb();
  const ceiling = dom.plan?.estimate.ceiling ?? 9;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-8">
      <header><Eyebrow>Engineering economics</Eyebrow><h2 className="mt-1 text-xl font-semibold">This work item</h2></header>
      <div className="space-y-2"><div className="flex items-baseline gap-2"><span className="font-mono text-3xl font-semibold">{dom.cost.toFixed(1)}</span><span className="text-sm text-muted-foreground">of {ceiling} units ceiling · 1 unit ≈ 1 USD of API spend (estimate)</span></div>
        <Progress label="Spend against ceiling" segments={[{ value: Math.min(100, (dom.cost / ceiling) * 100), className: dom.cost > ceiling * 0.8 ? "bg-warning" : "bg-primary" }]} /></div>
      {dom.plan && <p className="text-sm">Expected range <b className="font-mono">{dom.plan.estimate.low}–{dom.plan.estimate.high}</b> units. {dom.cost > dom.plan.estimate.high ? "Above the expected range." : "Within the expected range so far."}</p>}
      {!dom.plan && <p className="text-sm text-muted-foreground">No plan yet, so no estimate. Spend so far covers repository analysis only.</p>}
      <p className="text-sm text-muted-foreground">If spend would pass the ceiling, execution stops and asks you. The ceiling stop is real in the Loom runtime today; these numbers are scripted.</p>
      <Button asChild variant="outline" size="sm"><Link href="/economics">Open the full economics prototype</Link></Button>
    </div>
  );
}

/* ---------- Extensions ---------- */
export function ExtensionsView() {
  const { extensions, dom, act, can } = useWb();
  const m = can("extension.manage");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header><Eyebrow>Extensions</Eyebrow><h2 className="mt-1 text-xl font-semibold">Add capabilities without changing the workbench</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each extension declares what it contributes, what it may read and where it may appear. The organisation decides which are allowed.</p></header>
      {!m.allow && <Denied reason={m.reason} />}
      <ul className="divide-y rounded-md border">{extensions.map((e) => {
        const on = dom.ext.includes(e.id);
        return (
          <li key={e.id} className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b className="text-base">{e.name}</b><span className="font-mono text-xs text-muted-foreground">v{e.version}</span><span className="text-xs text-muted-foreground">{e.publisher}</span>
              {e.orgApproved ? <Badge variant="success">Org approved</Badge> : <Badge variant="warning">Awaiting organisation approval</Badge>}
              <span className="ml-auto flex items-center gap-2"><label htmlFor={`x-${e.id}`} className="text-xs">{on ? "Enabled" : "Disabled"}</label>
                <Switch id={`x-${e.id}`} checked={on} disabled={!m.allow || !e.orgApproved} onCheckedChange={() => act.toggleExtension(e.id)} /></span></div>
            <p>{e.blurb}</p>
            <dl className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
              <div><dt className="font-medium text-foreground">Capabilities</dt><dd>{e.capabilities.join(", ")}</dd></div>
              <div><dt className="font-medium text-foreground">Permissions asked</dt><dd className="font-mono">{e.permissions.join(", ")}</dd></div>
              <div><dt className="font-medium text-foreground">Appears in</dt><dd>{e.regions.join(", ")}</dd></div></dl>
            {e.contributes.views || e.contributes.panels || e.contributes.commands ? <p className="text-xs text-muted-foreground">Contributes: {[...(e.contributes.views ?? []).map((v) => `view “${v.label}”`), ...(e.contributes.panels ?? []).map((v) => `panel “${v.label}”`), ...(e.contributes.commands ?? []).map((c) => `command ${c.label.split(":")[0]}`)].join(" · ")}</p> : null}
            {!e.orgApproved && <p className="text-xs text-warning">Cannot be enabled until your organisation approves this publisher. The switch is locked by policy, not by this screen.</p>}
          </li>);})}</ul>
      <MockNote>Extensions are bundled manifests rendered through the component registry. Loading third-party code safely (sandboxing, signing) is not built.</MockNote>
    </div>
  );
}

/** Renders an extension-contributed component by registry id. The extension gets a narrow props contract. */
export function ExtensionSlot({ componentId, extId }: { componentId: string; extId: string }) {
  const { ws, extensions } = useWb();
  const registration = getComponent(componentId);
  const cfg = Object.fromEntries((extensions.find((e) => e.id === extId)?.config ?? []).map((c) => [c.key, c.value]));
  if (!registration) return <p className="p-4 text-sm text-destructive">Component “{componentId}” is not registered. The extension failed to load; the rest of the workbench is unaffected.</p>;
  const C = registration.component;
  return <><EvidenceBasisNote basis={registration.basis} detail={registration.detail} /><C selection={ws.node} config={cfg} /></>;
}

/* ---------- Workspace composition ---------- */
const TABS = ["context", "evidence", "decisions", "risks", "permissions", "artefacts"];
export function WorkspaceView() {
  const { prefs, layout, act, can } = useWb();
  const ind = prefs.individual;
  const tabs = ind.rightTabs ?? ROLES[prefs.role].template.rightTabs ?? TABS;
  const org = can("layout.org");
  const share = JSON.stringify({ name: "My layout", role: prefs.role, rightTabs: tabs, defaultView: ind.defaultView ?? layout.defaultView, individual: true }, null, 2);
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header><Eyebrow>Workspace composition</Eyebrow><h2 className="mt-1 text-xl font-semibold">Four layers, one result</h2>
        <p className="mt-1 text-sm text-muted-foreground">Organisation, factory, team and you. Each layer overrides the one before, then organisation policy clamps the result. Personalisation can never remove a control that policy requires.</p></header>
      <ol className="grid gap-px overflow-hidden rounded-md border bg-border text-sm sm:grid-cols-4">
        {[["Organisation", "Acme: evidence and permissions tabs are required; context panel cannot be closed."], ["Factory", "customer-platform: starts in conversation; pins map and plan."], ["Team", ROLES[prefs.role].template.name + " template for " + ROLES[prefs.role].label], ["You", ind.rightTabs || ind.defaultView ? "Your changes below." : "No personal changes yet."]].map(([t, d], i) => (
          <li key={t} className="space-y-1 bg-background p-3"><span className="font-mono text-[11px] text-muted-foreground">{i + 1}</span><p className="font-medium">{t}</p><p className="text-xs text-muted-foreground">{d}</p></li>))}</ol>

      <section className="space-y-3"><Eyebrow>Your layer</Eyebrow>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Tabs in the context panel</legend>
          <div className="flex flex-wrap gap-3">{TABS.map((t) => { const on = tabs.includes(t); const locked = ORG_LOCKS.requiredTabs.includes(t);
            return (<label key={t} className="flex items-center gap-2 text-sm capitalize"><input type="checkbox" checked={on} onChange={() => act.setIndividual((l) => ({ ...l, rightTabs: on ? tabs.filter((x) => x !== t) : [...tabs, t] }))} />{t}{locked && <Badge variant="outline" className="normal-case">required by org</Badge>}</label>); })}</div></fieldset>
        <label className="flex items-center gap-2 text-sm">Default view
          <select className="h-8 rounded-md border bg-background px-2" value={ind.defaultView ?? layout.defaultView} onChange={(e) => act.setIndividual((l) => ({ ...l, defaultView: e.target.value }))}>
            {["conversation", "map", "plan", "execution", "verify", "economics"].map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={layout.rightOpen} onChange={(e) => act.setIndividual((l) => ({ ...l, rightOpen: e.target.checked }))} />Show context panel</label>
        {prefs.notice && <Denied reason={prefs.notice} />}
        <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => act.resetLayout()}>Reset to team template</Button>
          <Button size="sm" variant="outline" onClick={() => { try { void navigator.clipboard.writeText(share); } catch { /* ignore */ } }}>Copy definition to share</Button></div>
        <pre className="overflow-x-auto rounded-md border bg-card p-3 font-mono text-xs" aria-label="Shareable layout definition">{share}</pre></section>

      <section className="space-y-2"><Eyebrow>Role templates</Eyebrow>
        <p className="text-xs text-muted-foreground">Switching role applies a template and changes what you may do. The work item and conversation stay the same.</p>
        <ul className="divide-y rounded-md border text-sm">{(Object.keys(ROLES) as RoleId[]).map((r) => (
          <li key={r} className="flex flex-wrap items-center gap-2 p-2.5"><span className="min-w-0 flex-1"><b>{ROLES[r].label}</b><span className="block text-xs text-muted-foreground">{ROLES[r].blurb}</span></span>
            <Button size="sm" variant={prefs.role === r ? "default" : "outline"} aria-pressed={prefs.role === r} onClick={() => act.setRole(r)}>{prefs.role === r ? "Current" : "Use"}</Button></li>))}</ul></section>
      <div className="flex flex-col items-start gap-2"><Button size="sm" variant="outline" disabled={!org.allow} onClick={() => undefined}>Edit organisation layer</Button>
        {!org.allow ? <span className="text-xs text-warning">{org.reason}</span> : <span className="text-xs text-muted-foreground">Organisation layer editing is not built in this slice.</span>}</div>
    </div>
  );
}

/* ---------- Areas outside this slice ---------- */
const ELSEWHERE: Record<string, { title: string; href: string; text: string }> = {
  portfolio: { title: "Portfolio", href: "/portfolio", text: "Cross-factory view of estates and capability." },
  factories: { title: "Factories", href: "/factory", text: "Factory set-up, commissioning and capability grants." },
  projects: { title: "Projects", href: "/map", text: "Repositories and their profiles." },
  operations: { title: "Operations", href: "/operations", text: "Runs and incidents." },
  governance: { title: "Governance", href: "/governance", text: "Grants, revocation, emergency stop and audit." },
};
export function ElsewhereView({ id }: { id: string }) {
  const e = ELSEWHERE[id];
  return <Empty icon={() => null} title={`${e?.title ?? "This area"} is outside this slice`} action={e && <Button asChild size="sm"><Link href={e.href}>Open the earlier prototype</Link></Button>}>{e?.text} The workbench slice covers one journey: understand, plan, execute, verify, deliver, remember. This area exists in the earlier eight-area prototype.</Empty>;
}
export const ELSEWHERE_IDS = Object.keys(ELSEWHERE);
