"use client";

import Link from "next/link";
import { useState } from "react";
import { BasisBadge } from "./evidence-basis";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { serializeHandoff, TRANSFER_LIMIT } from "@/lib/outcome-transfer";
import { useLoom } from "@/lib/store";
import { ACTORS, EXECUTORS, MAX_PACKET_BYTES, OUTCOME_TEMPLATES, STATUS_LABEL, formatUnits, ownerRole, totalUnits, transition,
  type EvidencePacket, type Outcome, type OutcomeAction, type OutcomeRole } from "@/lib/outcome";

export function OutcomeOrder({ order, workbench = false }: { order: Outcome; workbench?: boolean }) {
  const { s, A, storageWarning } = useLoom();
  const [role, setRole] = useState<OutcomeRole>("coordinator");
  const [notice, setNotice] = useState("");
  const owner = ownerRole(order.status);
  const attempt = order.attempts.at(-1);
  const total = totalUnits(order);
  const reported = order.attempts.reduce((sum, a) => sum + (a.incurred ?? 0), 0);
  const reviewedCosts = order.attempts.reduce((sum, a) => sum + (a.decision?.costReviewed ? (a.incurred ?? 0) : 0), 0);
  const reserved = order.status === "assigned" ? attempt?.committed ?? 0 : 0;
  const stopped = s.factory.stopped;
  const followups = s.work.find(item => item.id === order.id)?.followups ?? [];

  function exportHandoff() {
    if (!order.transfer) return;
    const file = new Blob([serializeHandoff(order.transfer)], { type: "application/json" });
    if (file.size > TRANSFER_LIMIT || order.transfer.steps.length > 150) {
      setNotice("This order is too large to transfer as a demo file.");
      return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `loom-order-${order.id}.json`;
    link.click();
    setNotice("Unsigned handoff downloaded. Import it from Work in the other browser.");
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function act(action: OutcomeAction) {
    if (stopped && action.kind === "assign") { setNotice("The factory emergency stop is active."); return; }
    const result = transition(order, action, role, "");
    setNotice(result.message);
    if (result.order !== order) A.updateOutcome(order.id, action, role);
  }

  return <div className="mx-auto grid w-full max-w-5xl gap-5" data-testid="outcome-order">
    {storageWarning && <p role="alert" className="rounded-md border p-3 text-sm text-warning">{storageWarning}</p>}
    <header className="grid gap-3">
      <nav className="flex flex-wrap gap-4 text-sm" aria-label="Order navigation">
        <Link className="underline underline-offset-4" href="/work">All orders</Link>
        <Link className="underline underline-offset-4" href={workbench ? `/work/${order.id}` : `/workbench?change=${order.id}&view=outcome-order`}>
          {workbench ? "Open order page" : "Open in Workbench"}
        </Link>
      </nav>
      <p className="text-sm text-muted-foreground">#{order.id} · {OUTCOME_TEMPLATES[order.template].name} v{order.templateVersion} · Local demo</p>
      <h1 className="break-words text-2xl font-semibold">{order.title}</h1>
      <p className="break-words text-muted-foreground">{order.outcome}</p>
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{STATUS_LABEL[order.status]}</Badge>
        {order.transfer && <Button variant="outline" size="sm" onClick={exportHandoff}>Download handoff</Button>}
      </div>
      {order.transfer && <p className="text-xs text-muted-foreground">To continue in another browser, download this copy and open Work → Import handoff there. Continue from the latest copy only. This unsigned file includes the demo identities and packet contents and cannot establish who authored them.</p>}
    </header>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4" aria-labelledby="order-action">
        <h2 id="order-action" className="font-semibold">Next action</h2>
        {owner ? <>
          <p className="text-sm">Decision owner: <strong>{ACTORS[owner]}</strong></p>
          <label className="grid max-w-xs gap-1.5 text-sm">Preview as
            <Select value={role} onChange={e => { setRole(e.target.value as OutcomeRole); setNotice(""); }}>
              {Object.entries(ACTORS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </label>
          {owner === role ? <OrderActions key={`${role}-${order.status}-${attempt?.revision ?? 0}`} order={order} stopped={stopped} act={act} />
            : <p className="text-sm text-muted-foreground">Switch to the decision owner to continue this demo.</p>}
        </> : <p className="text-sm">Revision {order.receipt?.revision} accepted by {order.receipt?.reviewer}. <a href="#outcome-receipt" className="underline">Inspect receipt</a></p>}
        <p role="status" className="min-h-5 break-words text-sm text-muted-foreground">{notice}</p>
      </section>
      <aside className="min-w-0 space-y-3 rounded-xl border bg-card p-4" aria-labelledby="order-cost">
        <h2 id="order-cost" className="font-semibold">Order economics</h2>
        <p><strong>{formatUnits(total)}</strong> of {formatUnits(order.ceilingUnits)} units used or reserved</p>
        <progress className="w-full accent-current" aria-label="Committed cost against ceiling" value={total} max={order.ceilingUnits} />
        <dl className="grid grid-cols-2 gap-1 text-sm"><dt>Reported incurred</dt><dd>{formatUnits(reported)} <BasisBadge basis="scripted" /></dd>
          <dt>Reviewed demo sources</dt><dd>{formatUnits(reviewedCosts)} <BasisBadge basis="scripted" /></dd>
          <dt>Estimates awaiting a source</dt><dd>{formatUnits(total - reserved - reported)} <BasisBadge basis="estimate" /></dd>
          <dt>Reserved</dt><dd>{formatUnits(reserved)} <BasisBadge basis="estimate" /></dd><dt>{total > order.ceilingUnits ? "Over ceiling" : "Available"}</dt><dd>{formatUnits(Math.abs(order.ceilingUnits - total))}</dd></dl>
        <p className="text-xs text-muted-foreground"><BasisBadge basis="enforced" /> The local order checks this ceiling before committing an assignment. Amounts use demo units.</p>
      </aside>
    </div>
    <section className="min-w-0 space-y-2 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Pinned acceptance criteria</h2>
      <p className="break-words text-sm text-muted-foreground">{order.station} · {order.artifact}</p>
      <ul className="list-disc space-y-1 break-words pl-5 text-sm">{order.criteria.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </section>
    <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Evidence and revisions</h2>
      {!order.attempts.length && <p className="text-sm text-muted-foreground">Evidence will appear here when an executor submits a deliverable.</p>}
      {order.attempts.map(a => <article key={a.revision} className="space-y-2 break-words border-t pt-3 text-sm">
        <h3 className="font-medium">Revision {a.revision} · {EXECUTORS[a.executor].name}</h3>
        <p className="text-muted-foreground">{formatUnits(a.committed)} units · {EXECUTORS[a.executor].source} <BasisBadge basis={EXECUTORS[a.executor].basis} /></p>
        {a.incurred !== undefined && <p>{formatUnits(a.incurred)} units reported · {a.costSource} · {a.decision?.costReviewed ? "Source reviewed" : "Source not reviewed"} <BasisBadge basis="scripted" /></p>}
        <p className="whitespace-pre-wrap">{a.evidence ?? "Awaiting evidence"}</p>
        {a.packet && <Packet packet={a.packet} />}
        {a.decision && <><p>{a.decision.reviewer} · {a.decision.checked.length === order.criteria.length ? "Accepted" : "Returned"}</p>
          <ul className="list-disc pl-5">{order.criteria.map((c, i) => <li key={i}>{a.decision!.checked.includes(i) ? "Passed" : "Failed"} · {c}</li>)}</ul>
          {a.decision.note && <p>{a.decision.note}</p>}</>}
      </article>)}
    </section>
    {order.receipt && <section id="outcome-receipt" className="space-y-2 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Acceptance receipt</h2>
      <p className="text-sm">Order #{order.id} · revision {order.receipt.revision} · {order.receipt.reviewer}</p>
      <p className="text-sm">{formatUnits(order.receipt.total)} units across {order.attempts.length} {order.attempts.length === 1 ? "attempt" : "attempts"} · {order.receipt.at.slice(0, 10)}</p>
      <p className="text-sm">{formatUnits(reviewedCosts)} units with reviewed sources · {formatUnits(reported - reviewedCosts)} reported and unreviewed · {formatUnits(total - reported)} estimated</p>
      {order.receipt.packetDigest && <p className="break-all font-mono text-xs">Packet SHA-256 {order.receipt.packetDigest}</p>}
      <p className="text-xs text-muted-foreground">Unsigned browser-local example.</p>
      <Button size="sm" asChild variant="outline"><a href={`/workbench?change=${order.id}&view=l-ops`}>Continue to example Operations</a></Button>
    </section>}
    {followups.length > 0 && <section className="space-y-2 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Linked follow-ups</h2>
      <ul className="space-y-3">{followups.map(item => <li key={item.id} className="break-words border-t pt-2 text-sm">
        <strong>{item.title}</strong><p className="text-muted-foreground">{item.source}</p>
        <ul className="list-disc pl-5">{item.criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>
      </li>)}</ul>
    </section>}
    <details className="space-y-2 rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Audit timeline</summary>
      <ol className="space-y-2 break-words text-sm">{order.events.map((event, i) => <li key={i}><time className="text-muted-foreground" dateTime={event.at}>{event.at.slice(11, 19)} UTC</time> · {event.text}</li>)}</ol>
    </details>
  </div>;
}

export function Packet({ packet }: { packet: EvidencePacket }) {
  return <details className="rounded-md border p-3">
    <summary className="cursor-pointer break-all font-medium">Open {packet.name}</summary>
    <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-xs">{packet.text}</pre>
    <p className="mt-2 break-all font-mono text-xs text-muted-foreground">SHA-256 {packet.sha256}</p>
  </details>;
}

export function OrderActions({ order, stopped, act, humanOnly = false }: { order: Outcome; stopped: boolean; act: (action: OutcomeAction) => void; humanOnly?: boolean }) {
  const [executor, setExecutor] = useState<keyof typeof EXECUTORS>("human");
  const [text, setText] = useState("");
  const [costReviewed, setCostReviewed] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [ceiling, setCeiling] = useState(order.ceilingUnits / 100 + 1);
  const latest = order.attempts.at(-1);
  const [incurred, setIncurred] = useState("");
  const [costSource, setCostSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [packetError, setPacketError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("packet");
    setPacketError("");
    const costs = { incurred: incurred === "" ? undefined : Number(incurred), costSource: costSource || undefined };
    if (!(file instanceof File) || !file.name) {
      act({ kind: "submit", evidence: text, ...costs });
      return;
    }
    if (!/\.(txt|md)$/i.test(file.name) || file.size > MAX_PACKET_BYTES) {
      setPacketError("Choose a .txt or .md packet up to 32 KiB.");
      return;
    }
    setBusy(true);
    try {
      const contents = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(contents));
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      act({ kind: "submit", evidence: text, ...costs, packet: { name: file.name, text: contents, sha256 } });
    } catch {
      setPacketError("The packet could not be read. Choose a UTF-8 text file.");
    } finally {
      setBusy(false);
    }
  }

  if (order.status === "assigned") return <form className="grid gap-3" onSubmit={submit}>
    <label className="grid gap-1.5 text-sm">Evidence for revision {latest?.revision}<Textarea required maxLength={10000} value={text} onChange={e => setText(e.target.value)} placeholder="Describe the deliverable and what was checked." /></label>
    <label className="grid gap-1.5 text-sm">Handoff packet <Input type="file" name="packet" accept=".txt,.md" aria-describedby="packet-hint" /></label>
    <p id="packet-hint" className="text-xs text-muted-foreground">Optional UTF-8 text file, up to 32 KiB. Stored in this browser. Use sample data.</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm">Incurred cost (demo units)<Input type="number" min="0" max="1000000" step=".01" value={incurred} onChange={e => setIncurred(e.target.value)} /></label>
      <label className="grid gap-1.5 text-sm">Cost source<Input maxLength={4000} placeholder="e.g. time log or vendor invoice reference" value={costSource} onChange={e => setCostSource(e.target.value)} /></label>
    </div>
    <p className="text-xs text-muted-foreground">Leave both fields blank to retain the estimate. Enter a source when reporting a cost.</p>
    {packetError && <p role="alert" className="text-sm text-destructive">{packetError}</p>}
    <div><Button type="submit" disabled={busy}>{busy ? "Reading packet…" : "Submit revision"}</Button></div>
  </form>;

  if (order.status === "review" && latest) return <div className="space-y-3">
    <div className="rounded-md border p-3 text-sm"><p className="font-medium">Review revision {latest.revision}</p><p className="whitespace-pre-wrap break-words">{latest.evidence}</p></div>
    {latest.packet && <Packet packet={latest.packet} />}
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">Confirm each passed criterion</legend>
      {order.criteria.map((c, i) => <label className="flex items-start gap-2 break-words text-sm" key={i}>
        <input type="checkbox" className="mt-1" checked={checked.includes(i)} onChange={e => setChecked(a => e.target.checked ? [...a, i] : a.filter(n => n !== i))} />{c}
      </label>)}
    </fieldset>
    {latest.incurred !== undefined && <label className="flex items-start gap-2 break-words text-sm">
      <input type="checkbox" className="mt-1" checked={costReviewed} onChange={e => setCostReviewed(e.target.checked)} />
      I checked the reported {formatUnits(latest.incurred)} units against this source: {latest.costSource}
    </label>}
    <label className="grid gap-1.5 text-sm">Review note<Textarea maxLength={4000} value={text} onChange={e => setText(e.target.value)} placeholder="Required when returning work" /></label>
    <div className="flex flex-wrap gap-2">{[true, false].map(accept => <Button key={String(accept)} variant={accept ? "default" : "outline"}
      onClick={() => act({ kind: "review", revision: latest.revision, packetDigest: latest.packet?.sha256, checked, costReviewed: costReviewed || undefined, note: text, accept })}>
      {accept ? "Accept revision" : "Return failed criteria"}
    </Button>)}</div>
  </div>;

  return <div className="space-y-3">
    {stopped && <p className="text-sm text-warning">The factory emergency stop is active.</p>}
    {order.attempts.at(-1)?.decision && <p className="break-words text-sm">Rework note: {order.attempts.at(-1)?.decision?.note}</p>}
    {order.status === "stopped" && <p className="text-sm text-warning">The previous assignment exceeded the available budget. Choose a lower-cost executor or amend the ceiling.</p>}
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid max-w-full gap-1.5 text-sm">Executor
        <Select value={executor} onChange={e => setExecutor(e.target.value as keyof typeof EXECUTORS)}>
          {Object.entries(EXECUTORS).filter(([id]) => !humanOnly || id === "human").map(([id, x]) => <option value={id} key={id}>{x.name} · {x.cost} units</option>)}
        </Select>
      </label>
      <Button disabled={stopped} onClick={() => act({ kind: "assign", executor })}>Assign work</Button>
    </div>
    {order.status === "stopped" && <details className="space-y-2">
      <summary className="cursor-pointer text-sm font-medium">Amend ceiling</summary>
      <form className="grid gap-2" onSubmit={e => { e.preventDefault(); act({ kind: "amend", ceiling, reason: text }); }}>
        <label className="grid gap-1.5 text-sm">New ceiling<Input required type="number" max="1000000" min={order.ceilingUnits / 100 + .01} step=".01" value={Number.isNaN(ceiling) ? "" : ceiling} onChange={e => setCeiling(e.target.valueAsNumber)} /></label>
        <label className="grid gap-1.5 text-sm">Reason<Input required maxLength={4000} value={text} onChange={e => setText(e.target.value)} /></label>
        <div><Button variant="outline" type="submit">Record amendment</Button></div>
      </form>
    </details>}
  </div>;
}
