"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BasisBadge } from "@/components/loom/evidence-basis";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/loom/page-header";
import { OrderActions, Packet } from "@/components/loom/outcome-order";
import { formatUnits, OUTCOME_TEMPLATES, ownerRole, STATUS_LABEL, totalUnits } from "@/lib/outcome";
import { PILOT_WORKFLOWS, templateOptionLabel, type PilotIntent, type PilotRole, type PilotTemplateRevision, type PilotView, type SignedReceipt } from "@/lib/pilot-contract";
import Link from "next/link";

type Session = { id: string; code: string };
type Result = { view: PilotView; invitations?: Partial<Record<PilotRole, string>>; message?: string };
const key = "loom.local-pilot.session";
const roles = ["coordinator", "executor", "reviewer"] as const;

async function request(session?: Session, body?: unknown): Promise<Result> {
  const url = session ? `/api/pilot?id=${encodeURIComponent(session.id)}` : "/api/pilot";
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(session ? { Authorization: `Bearer ${session.code}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "The pilot could not be opened.");
  return result;
}

function downloadReceipt(receipt: SignedReceipt) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "loom-pilot-receipt.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PilotPage() {
  const [session, setSession] = useState<Session>();
  const [view, setView] = useState<PilotView>();
  const [invites, setInvites] = useState<Result["invitations"]>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [templates, setTemplates] = useState<PilotTemplateRevision[]>([]);
  const [selected, setSelected] = useState("onboarding");

  useEffect(() => {
    let active = true;
    void fetch("/api/pilot?templates", { cache: "no-store" }).then(response => response.json()).then(data => {
      if (active && Array.isArray(data.templates)) setTemplates(data.templates);
    }).catch(() => { /* creation reports the server error */ });
    return () => { active = false; };
  }, []);
  const selectedTemplate = templates.find(template => template.id === selected);
  const participantRoles: PilotRole[] = selectedTemplate?.customerSignOff ? [...roles, "customer"] : [...roles];

  function connect(next: Session, nextView: PilotView) {
    setSession(next);
    setView(nextView);
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* session remains open until reload */ }
  }

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) setSession(JSON.parse(saved));
    } catch { /* user can re-enter the invitation */ }
  }, []);
  useEffect(() => {
    if (!session) return;
    let active = true;
    const refresh = async () => {
      try {
        const result = await request(session);
        if (active) setView(current => !current || current.version <= result.view.version ? result.view : current);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to refresh the pilot.");
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 2000);
    return () => { active = false; window.clearInterval(interval); };
  }, [session]);

  async function start(event: FormEvent<HTMLFormElement>, mode: "create" | "join") {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "create") {
        const selection = selectedTemplate
          ? { templateId: selectedTemplate.id, templateVersion: selectedTemplate.version }
          : { template: selected };
        const result = await request(undefined, { ...Object.fromEntries(form.entries()), ...selection });
        if (!result.invitations?.coordinator) throw new Error("The server did not issue invitations.");
        setInvites(result.invitations);
        connect({ id: result.view.order.id, code: result.invitations.coordinator }, result.view);
      } else {
        const next = { id: String(form.get("id")).trim(), code: String(form.get("code")).trim() };
        const result = await request(next);
        connect(next, result.view);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The pilot could not be opened.");
    } finally { setBusy(false); }
  }

  async function send(intent: PilotIntent) {
    if (!session || !view || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await request(session, { version: view.version, intent });
      setView(current => !current || current.version <= result.view.version ? result.view : current);
      setNotice(result.message ?? "Saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The action could not be saved.");
    } finally { setBusy(false); }
  }

  function leave() {
    setSession(undefined); setView(undefined); setInvites(undefined); setError(""); setNotice("");
    try { sessionStorage.removeItem(key); } catch { /* storage unavailable */ }
  }

  const attempt = view?.order.attempts.at(-1);
  const customerWaiting = view?.template?.customerSignOff && view.order.status === "review" &&
    !view.customerDecisions.some(decision => decision.revision === attempt?.revision && decision.approved);
  const decisionOwner = customerWaiting ? "customer" : view ? ownerRole(view.order.status) : undefined;
  const workflow = view && view.order.template !== "software" ? PILOT_WORKFLOWS[view.order.template] : undefined;
  const nextRevision = (view?.order.attempts.length ?? 0) + 1;
  const needsBaseline = view?.role === "coordinator" && !!workflow?.checkpoint &&
    ownerRole(view.order.status) === "coordinator" && !view.baselines.some(row => row.revision === nextRevision);

  return <>
    <PageHeader title="Shared Outcome Order pilot" description="Use separate browsers on the same local Loom server. Each participant uses the invitation for their assigned role." />
    {error && <p role="alert" className="rounded-md border p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {!session && <div className="grid gap-4 md:grid-cols-2">
      <form className="grid content-start gap-3 rounded-xl border bg-card p-4" onSubmit={event => void start(event, "create")}>
        <h2 className="font-semibold">Create a pilot</h2>
        <label className="grid gap-1.5 text-sm">Workflow
          <select aria-label="Workflow" value={selected} onChange={event => setSelected(event.target.value)} className="rounded-md border bg-background p-2">
            {Object.entries(PILOT_WORKFLOWS).map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}
            {templates.map(template => <option key={template.id} value={template.id}>{templateOptionLabel(template, templates)}</option>)}
          </select>
        </label>
        {participantRoles.map(role => <label key={role} className="grid gap-1.5 text-sm capitalize">{role} name<Input name={role} required maxLength={80} /></label>)}
        <div><Button disabled={busy}>Create pilot and invitations</Button></div>
      </form>
      <form className="grid content-start gap-3 rounded-xl border bg-card p-4" onSubmit={event => void start(event, "join")}>
        <h2 className="font-semibold">Join a pilot</h2>
        <label className="grid gap-1.5 text-sm">Pilot ID<Input name="id" required maxLength={36} /></label>
        <label className="grid gap-1.5 text-sm">Invitation code<Input name="code" type="password" autoComplete="off" required maxLength={43} /></label>
        <div><Button disabled={busy}>Join pilot</Button></div>
      </form>
    </div>}
    {session && !view && <div><p role="status">Opening your saved pilot…</p><Button variant="outline" onClick={leave}>Disconnect</Button></div>}
    {view && <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p><strong>{view.name}</strong> · {view.role} · {STATUS_LABEL[view.order.status]}</p>
        <Button variant="outline" onClick={leave}>Disconnect</Button>
      </div>
      {invites && <details className="space-y-2 rounded-md border p-4">
        <summary className="cursor-pointer font-semibold">Participant invitations</summary>
        <p className="break-all text-sm">Pilot ID {view.order.id}</p>
        <p className="text-sm text-muted-foreground">Share each code only with its named participant. Invitations expire after seven days.</p>
        {Object.entries(invites).map(([role, invitation]) => <label className="grid gap-1 text-sm capitalize" key={role}>{role} invitation<Input readOnly value={invitation} /></label>)}
      </details>}
      {view.role === "coordinator" && session && <TemplatePublisher session={session} templates={templates} onPublish={template => {
        setTemplates(items => [...items.filter(item => item.id !== template.id), template]);
        setSelected(template.id);
      }} />}
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">{view.order.title}</h2>
        {view.template && <p className="text-sm text-muted-foreground">Pinned template: {view.template.label} · v{view.template.version}</p>}
        <p>{view.order.outcome}</p>
        {workflow && <ol className="flex flex-wrap gap-2 text-xs" aria-label="Workflow stages">
          {(view.template
            ? [...(workflow.checkpoint ? ["Approve recovery baseline"] : []), view.template.station, "Submit",
              ...(view.template.customerSignOff ? ["Customer sign-off"] : []), "Verify and accept"]
            : workflow.stages).map(stage => <li key={stage} className="rounded border px-2 py-1">{stage}</li>)}
        </ol>}
        {view.baselines.length > 0 && <ul className="space-y-1 text-sm" aria-label="Approved recovery baselines">
          {view.baselines.map(row => <li key={row.revision}>Revision {row.revision} · {row.reference} · approved by {row.approvedBy}</li>)}
        </ul>}
        <ul className="list-disc pl-5 text-sm">{view.order.criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>
        <p className="text-sm">{formatUnits(totalUnits(view.order))} of {formatUnits(view.order.ceilingUnits)} demo units used or reserved <BasisBadge basis={view.order.attempts.some(attempt => attempt.incurred === undefined) ? "estimate" : "scripted"} /></p>
        <p className="text-xs text-muted-foreground"><BasisBadge basis="enforced" /> The pilot checks each new assignment against the ceiling.</p>
        {needsBaseline ? <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void send({ kind: "baseline", reference: String(data.get("reference")) });
        }}>
          <p className="text-sm text-muted-foreground">{workflow?.checkpoint} Required for revision {nextRevision}.</p>
          <label className="grid gap-1.5 text-sm">Recovery baseline<Input name="reference" maxLength={200} required /></label>
          <div><Button disabled={busy}>Approve recovery baseline</Button></div>
        </form> : customerWaiting && view.role === "customer" && attempt?.packet ?
          <form key={attempt.revision} className="space-y-3" onSubmit={event => {
            event.preventDefault();
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
            if (!action || !attempt.packet) return;
            const note = String(new FormData(event.currentTarget).get("note") ?? "");
            void send({ kind: "customer", revision: attempt.revision, packetDigest: attempt.packet.sha256, approved: action === "approve", note });
          }}>
            <h3 className="font-semibold">Sign off revision {attempt.revision}</h3>
            <Packet packet={attempt.packet} />
            <label className="grid gap-1.5 text-sm">Sign-off note <Textarea name="note" maxLength={4000} placeholder="Required when returning work" /></label>
            <div className="flex flex-wrap gap-2">
              <Button value="approve" disabled={busy}>Approve customer sign-off</Button>
              <Button value="return" variant="outline" disabled={busy}>Return to {view.order.station}</Button>
            </div>
          </form> : decisionOwner === view.role ? <fieldset disabled={busy}>
          <OrderActions key={`${view.order.status}-${view.order.attempts.length}`} order={view.order} stopped={false}
            act={action => void send({ kind: "order", action })} humanOnly />
        </fieldset> : <p className="text-sm text-muted-foreground">
          {view.order.status === "accepted" ? "Order accepted." : `Waiting for the ${decisionOwner}. This view refreshes automatically.`}
        </p>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Evidence and independent ledger</h2>
        {view.order.attempts.map(attempt => {
          const entry = view.ledger.find(row => row.revision === attempt.revision);
          const matches = entry && entry.units === attempt.incurred && entry.source === attempt.costSource;
          return <article key={attempt.revision} className="space-y-2 border-t pt-3 text-sm">
            <h3 className="font-medium">Revision {attempt.revision}</h3>
            {attempt.evidence && <p className="whitespace-pre-wrap break-words">{attempt.evidence}</p>}
            {attempt.packet && <Packet packet={attempt.packet} />}
            {view.customerDecisions.filter(decision => decision.revision === attempt.revision).map(decision =>
              <p key={decision.at}>{decision.actor} · {decision.approved ? "Customer sign-off approved" : "Customer sign-off returned"} · {decision.note}</p>)}
            {attempt.decision && <p>{attempt.decision.reviewer} · {attempt.decision.checked.length === view.order.criteria.length ? "Accepted" : "Returned"} · {attempt.decision.note}</p>}
            {attempt.incurred !== undefined && <p>Reported {formatUnits(attempt.incurred)} units · {attempt.costSource} <BasisBadge basis="scripted" /></p>}
            {entry && <p>Ledger {formatUnits(entry.units)} units · {entry.source} · {entry.recordedBy}  <BasisBadge basis="scripted" /> · {matches ? "Matches submission" : "Mismatch"} <BasisBadge basis="enforced" /></p>}
            {!entry && attempt.evidence && <p className="text-muted-foreground">Awaiting the coordinator’s ledger entry.</p>}
            {view.role === "coordinator" && attempt.evidence && view.order.status !== "accepted" &&
              <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void send({ kind: "ledger", revision: attempt.revision, amount: Number(data.get("amount")), source: String(data.get("source")) });
              }}>
                <label className="grid gap-1">Ledger amount<Input name="amount" type="number" step=".01" min="0" max="1000000" required /></label>
                <label className="grid gap-1">Ledger reference<Input name="source" maxLength={200} required /></label>
                <Button disabled={busy}>Save ledger entry</Button>
              </form>}
          </article>;
        })}
      </section>
      {view.signedReceipt && view.order.receipt && <section className="space-y-2 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Signed acceptance receipt</h2>
        <p>Revision {view.order.receipt.revision} · {view.order.receipt.reviewer} · {formatUnits(view.order.receipt.total)} reconciled demo units <BasisBadge basis="scripted" /></p>
        <p className="break-all font-mono text-xs">Signer SHA-256 {view.signerFingerprint}</p>
        <Link href="/work/verify-receipt" className="block text-sm underline">Verify a downloaded receipt</Link>
        <Button onClick={() => downloadReceipt(view.signedReceipt!)}>Download signed receipt</Button>
      </section>}
      {view.history.length > 0 && <details className="space-y-2 rounded-md border p-4">
        <summary className="cursor-pointer font-semibold">Pilot activity</summary>
        <ul className="space-y-1 text-sm">{view.history.map((entry, i) => <li key={i}>{entry.actor} · {entry.message}</li>)}</ul>
      </details>}
    </>}
  </>;
}


function TemplatePublisher({ session, templates, onPublish }: {
  session: Session; templates: PilotTemplateRevision[]; onPublish: (template: PilotTemplateRevision) => void;
}) {
  const [source, setSource] = useState("onboarding");
  const [update, setUpdate] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = templates.find(template => template.id === source);
  const base = selected?.base ?? (source === "continuity" ? "continuity" : "onboarding");
  const defaults = OUTCOME_TEMPLATES[base];

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await fetch(`/api/pilot?templates&id=${encodeURIComponent(session.id)}`, {
        method: "POST", headers: { Authorization: `Bearer ${session.code}`, "Content-Type": "application/json" },
        body: JSON.stringify({ base, label: form.get("label"), station: form.get("station"),
          criteria: String(form.get("criteria")).split("\n").map(line => line.trim()).filter(Boolean),
          ceiling: Number(form.get("ceiling")), customerSignOff: form.has("customer"),
          ...(update && selected ? { id: selected.id, version: selected.version } : {}) }),
      });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error ?? "Template could not be published.");
      onPublish(data.template);
      setMessage(`Published ${data.template.label} v${data.template.version}. Available when creating a pilot.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Template could not be published.");
    } finally { setBusy(false); }
  }

  return <details className="space-y-3 rounded-xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Publish a Factory Template</summary>
    <p className="text-sm text-muted-foreground">New pilots use the published revision. Existing pilots keep their pinned route and criteria.</p>
    <label className="grid gap-1.5 text-sm">Starting template
      <select aria-label="Starting template" value={source} onChange={event => { setSource(event.target.value); setUpdate(false); }} className="rounded-md border bg-background p-2">
        {Object.entries(PILOT_WORKFLOWS).map(([id, flow]) => <option value={id} key={id}>{flow.label}</option>)}
        {templates.map(template => <option value={template.id} key={template.id}>{templateOptionLabel(template, templates)}</option>)}
      </select>
    </label>
    <form key={`${source}-${selected?.version ?? 0}`} className="grid gap-3" onSubmit={event => void publish(event)}>
      <label className="grid gap-1.5 text-sm">Template name<Input name="label" required maxLength={120} defaultValue={selected?.label ?? `${PILOT_WORKFLOWS[base].label} copy`} /></label>
      <label className="grid gap-1.5 text-sm">Configuration station<Input name="station" required maxLength={120} defaultValue={selected?.station ?? defaults.station} /></label>
      <label className="grid gap-1.5 text-sm">Acceptance criteria, one per line<Textarea name="criteria" required rows={4} defaultValue={(selected?.criteria ?? defaults.criteria).join("\n")} /></label>
      <label className="grid gap-1.5 text-sm">Order ceiling (demo units)<Input name="ceiling" type="number" min=".01" max="1000000" step=".01" required defaultValue={selected?.ceiling ?? defaults.ceiling} /></label>
      <label className="flex items-center gap-2 text-sm"><input name="customer" type="checkbox" defaultChecked={selected?.customerSignOff ?? false} />Require customer sign-off before final review</label>
      <p className="text-sm text-muted-foreground">A declined sign-off returns the work to the configuration station. Any revised submission requires fresh sign-off.</p>
      {selected && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={update} onChange={event => setUpdate(event.target.checked)} />Publish a new revision of this template</label>}
      <div><Button disabled={busy}>Publish template</Button></div>
    </form>
    {message && <p role="status" className="text-sm">{message}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </details>;
}
