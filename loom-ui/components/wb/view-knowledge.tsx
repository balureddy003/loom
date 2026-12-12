"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ACCEPTED, claimsAt, health, lineDiff, PIPELINE, REVS, search, type Rev } from "@/lib/wb/knowledge-data";
import { useWb } from "@/lib/wb/store";
import { tplBody } from "@/lib/wb/contracts";
import { buildDocx, buildPdf, mdToBlocks, type Block } from "@/lib/wb/export";
import { MAX_BYTES, type Att } from "@/lib/wb/docs-extra";
import { LcNote } from "./lc-atoms";
import { Denied, Empty, Eyebrow, FactPill, KPill, MockNote, StatusPill } from "./atoms";

/* ---------------- sources and ingestion ---------------- */
const SRC_CLS: Record<string, string> = { synced: "text-success border-success/40", connected: "text-link border-link/40", inaccessible: "text-destructive border-destructive/40 bg-destructive/10", "not-connected": "text-muted-foreground border-dashed" };
export function KnowledgeSources() {
  const { kn, act, can } = useWb(); const ok = can("knowledge.ingest");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Knowledge · sources</Eyebrow><h2 className="mt-1 text-xl font-semibold">Where knowledge comes from</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each source keeps its identity, revision, last sync and access. A source Loom cannot read is shown as inaccessible, never as empty.</p></div>
        <div className="flex flex-col items-end gap-1"><Button disabled={!ok.allow || kn.running !== null} loading={kn.running !== null} onClick={() => act.ingest()}>{kn.ingested ? "Sync (incremental)" : "Connect and ingest"}</Button>{!ok.allow && <span className="max-w-xs text-right text-xs text-warning">{ok.reason}</span>}</div></header>
      <ul className="divide-y rounded-md border" aria-label="Knowledge sources">{kn.sources.map((s) => (
        <li key={s.id} className="grid gap-1 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
          <div className="min-w-0"><b>{s.name}</b> <span className="text-xs text-muted-foreground">{s.cls}</span><p className="break-all font-mono text-xs text-muted-foreground">{s.location}</p>
            <p className="text-xs text-muted-foreground">{s.note} · access: {s.access} · revision {s.rev} · last sync {s.lastSync}{s.items !== null ? ` · ${s.items} items` : ""}{s.excluded ? ` · ${s.excluded} withheld` : ""}</p></div>
          <span className={cn("h-fit rounded border px-1.5 py-0.5 text-xs font-medium", SRC_CLS[s.status])}>{s.status === "inaccessible" ? "Inaccessible" : s.status === "synced" ? "Synced" : s.status === "connected" ? "Connected (manual)" : "Not connected"}</span></li>))}</ul>
      <section className="space-y-2"><Eyebrow>Ingestion pipeline</Eyebrow>
        <ol className="grid gap-1 text-sm sm:grid-cols-2" aria-label="Pipeline stages">{PIPELINE.map((p, i) => {
          const state = kn.running !== null ? (i < kn.running ? "done" : i === kn.running ? "run" : "wait") : kn.ingested ? "done" : "wait";
          return <li key={p} className={cn("flex items-center gap-2", state === "wait" && "text-muted-foreground")}><span className="w-4 font-mono text-xs" aria-hidden>{state === "done" ? "✓" : state === "run" ? "…" : "○"}</span><span className="font-mono text-xs text-muted-foreground">{i + 1}</span>{p}</li>;
        })}</ol></section>
      <section className="space-y-1"><Eyebrow>What each piece of knowledge is</Eyebrow><p className="text-sm text-muted-foreground">Original source material, extracted information, AI-generated summaries, AI-inferred relationships, human-confirmed knowledge and independently verified facts are kept apart. An AI draft never becomes authoritative without a person.</p></section>
      {kn.events.length > 0 && <section className="space-y-1"><Eyebrow>Knowledge timeline</Eyebrow><ol className="space-y-1 text-sm">{kn.events.map((e, i) => <li key={i} className="flex gap-2"><span className="font-mono text-xs text-muted-foreground">{e.at}</span><span><b className="font-medium">{e.kind}</b> {e.text}</span></li>)}</ol></section>}
      <MockNote>No connector is real. Sources, revisions and content are example data; the access rules, the inaccessible-not-empty rule and the incremental sync check are real code.</MockNote>
    </div>
  );
}

/* ---------------- documentation workspace ---------------- */
const TEMPLATES: { id: string; type: string; body: string }[] = [
  { id: "adr", type: "ADR", body: "# ADR: <decision>\n\n## Status\nProposed\n\n## Context\nWhat forces are at play?\n\n## Options\n1. \n2. \n\n## Decision\n\n## Consequences\n" },
  { id: "runbook", type: "Runbook", body: "# Runbook: <service>\n\n## When to use\n\n## Steps\n1. \n\n## Rollback\n\n## Who to call\nA role, not a person.\n" },
  { id: "incident", type: "Incident report", body: "# Incident <id>\n\n## Summary\n\n## Timeline\n\n## Root cause\nState what is known and what is inferred.\n\n## Actions\n" },
  { id: "testplan", type: "Test plan", body: "# Test plan: <change>\n\n## Scope\n\n## Risks\n\n## Cases\n| Case | Expected |\n|---|---|\n\n## Exit criteria\n" },
  { id: "release", type: "Release notes", body: "# Release <version>\n\n## What changed\n\n## Who is affected\n\n## Rollback\n" },
  { id: "migration", type: "Migration plan", body: "# Migration plan: <system>\n\n## Behaviour to preserve\n\n## Steps\n\n## Rollback\n\n## Evidence required\n" },
  { id: "security", type: "Security assessment", body: "# Security assessment: <asset>\n\n## Scope\n\n## Findings\n\n## Verification\n" },
  { id: "commission", type: "Commissioning report", body: "# Commissioning report\n\n## Validated\n\n## Not passed\n\n## Limitations\n\n## Decision\n" },
];
const download = (name: string, text: string) => { try { const u = URL.createObjectURL(new Blob([text], { type: "text/markdown" })); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 500); } catch { /* ignore */ } };
const asMd = (d: { id: string; title: string; type: string; state: string; steward: string; asset: string; versions: { v: number; rev: string; body: string }[] }) => { const c = d.versions[d.versions.length - 1]; return `---\nid: ${d.id}\ntitle: ${d.title}\ntype: ${d.type}\nstate: ${d.state}\nasset: ${d.asset}\nsteward: ${d.steward} (role)\nversion: ${c.v}\nrevision: ${c.rev}\n---\n\n${c.body}\n`; };

const downloadBin = (name: string, bytes: Uint8Array, type: string) => { try { const u = URL.createObjectURL(new Blob([bytes as BlobPart], { type })); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 500); } catch { /* ignore */ } };
const docBlocks = (d: { title: string; type: string; state: string; steward: string; versions: { v: number; body: string }[] }, atts: Att[]): Block[] => {
  const cur = d.versions[d.versions.length - 1];
  return [{ t: "h1", text: d.title }, { t: "p", text: `${d.type} - ${d.state} - steward: ${d.steward} - version ${cur.v}` }, ...mdToBlocks(cur.body),
    ...(atts.length ? [{ t: "h2" as const, text: "Attachments" }, ...atts.map((a) => ({ t: "li" as const, text: `${a.name} (${a.kind === "diagram" ? "diagram" : a.mime}, ${Math.ceil(a.size / 1024)} KB)${a.source ? ` - diagram source: ${a.source.replace(/\n/g, "; ")}` : ""}` }))] : [])];
};
const svgUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
export function KnowledgeDocs() {
  const { kn, act, can, ws, lc, prefs } = useWb();
  const [dgTitle, setDgTitle] = useState(""); const [dgSrc, setDgSrc] = useState(""); const [tplName, setTplName] = useState(""); const [tplSecs, setTplSecs] = useState(""); const [tplJson, setTplJson] = useState(""); const [mgr, setMgr] = useState(false);
  const [tpl, setTpl] = useState("adr"); const [sel, setSel] = useState("d-apiref"); const [edit, setEdit] = useState<string | null>(null); const [cmp, setCmp] = useState<number | null>(null); const [note, setNote] = useState(""); const [cm, setCm] = useState("");
  const edt = can("knowledge.edit"), rev = can("knowledge.review"), rs = can("knowledge.restricted");
  if (!kn.ingested) return <Empty icon={() => null} title="No documents yet" action={<Button size="sm" onClick={() => act.setView("k-sources")}>Open sources</Button>}>Documents appear after ingestion. Existing documentation stays where it lives; Loom does not require migration.</Empty>;
  const d = kn.docs.find((x) => x.id === sel) ?? kn.docs[0]; const cur = d.versions[d.versions.length - 1];
  const locked = d.restricted && !rs.allow;
  const prev = cmp !== null ? d.versions.find((v) => v.v === cmp) : null;
  const change = ws.view && kn.docs.find((x) => x.id === "d-apiref");
  void change;
  return (
    <div className="grid h-full min-h-0 md:grid-cols-[17rem_minmax(0,1fr)]">
      <nav aria-label="Documents" className="space-y-2 overflow-y-auto border-b p-3 md:border-b-0 md:border-r">
        <div className="flex flex-wrap items-center gap-1.5"><select aria-label="Template" className="h-7 max-w-[9rem] rounded-md border bg-background px-1 text-xs" value={tpl} onChange={(e) => setTpl(e.target.value)}>{[...TEMPLATES, ...lc.tpls.map((t) => ({ id: t.id, type: t.name, body: tplBody(t), draft: t.status !== "approved" }))].map((t) => <option key={t.id} value={t.id}>{t.type}{"draft" in t && t.draft ? " (draft)" : ""}</option>)}</select>
          <Button size="sm" variant="outline" className="h-7" disabled={!edt.allow} onClick={() => { const t = [...TEMPLATES, ...lc.tpls.map((x) => ({ id: x.id, type: x.name, body: tplBody(x) }))].find((x) => x.id === tpl) ?? TEMPLATES[0]; const id = act.newDoc(`${t.type}: new`, t.type, t.body); if (id) { setSel(id); setEdit(null); setCmp(null); } }}>New from template</Button>
        </div>
        <details className="text-xs"><summary className="cursor-pointer select-none py-1 text-muted-foreground hover:text-foreground">More actions</summary><div className="mt-1.5 flex flex-wrap gap-1.5"><Button size="sm" variant="outline" className="h-7" disabled={!edt.allow} onClick={() => { act.generateDoc("runbook"); setSel("d-runbook"); setEdit(null); setCmp(null); }}>Draft runbook</Button><Button size="sm" variant="outline" className="h-7" disabled={!edt.allow} onClick={() => { act.generateDoc("arch"); setSel("d-arch"); setEdit(null); setCmp(null); }}>Refresh architecture</Button><Button size="sm" variant="outline" className="h-7" aria-expanded={mgr} onClick={() => setMgr((v) => !v)}>Manage templates</Button><Button size="sm" variant="outline" className="h-7" onClick={() => download("loom-knowledge-export.md", kn.docs.filter((x) => !(x.restricted && !rs.allow)).map(asMd).join("\n---\n\n"))}>Export all</Button></div></details>
        {mgr && <div className="space-y-2 rounded-md border p-2 text-xs" data-testid="tpl-manager">
          <p className="font-medium">Your templates (this session only)</p>
          <input aria-label="Template name" placeholder="Template name" value={tplName} onChange={(e) => setTplName(e.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-sm" />
          <textarea aria-label="Template sections" placeholder={"One section per line\nPurpose\nOwner\nReview date"} value={tplSecs} onChange={(e) => setTplSecs(e.target.value)} rows={4} className="w-full rounded-md border bg-background p-2 text-sm" />
          <Button size="sm" disabled={!edt.allow} onClick={() => { act.lc("tpl.add", { name: tplName, sections: tplSecs.split("\n").map((x) => x.trim()).filter(Boolean) }); }}>Add template</Button>
          <textarea aria-label="Import template JSON" placeholder={'{"name":"...","sections":["..."]}'} value={tplJson} onChange={(e) => setTplJson(e.target.value)} rows={2} className="w-full rounded-md border bg-background p-2 font-mono text-xs" />
          <Button size="sm" variant="outline" disabled={!edt.allow} onClick={() => act.lc("tpl.import", { json: tplJson })}>Import JSON</Button>
          <LcNote />
          <ul className="space-y-1" data-testid="tpl-list">{lc.tpls.length === 0 && <li className="text-muted-foreground">None yet.</li>}{lc.tpls.map((t) => <li key={t.id} className="flex items-center gap-1 rounded border p-1.5"><span className="min-w-0 flex-1 truncate">{t.name} ({t.sections.length}) <span className={t.status === "approved" ? "text-success" : "text-warning"}>{t.status}</span></span>{t.status !== "approved" && <Button size="sm" variant="ghost" className="h-6 px-1" disabled={!rev.allow} onClick={() => act.lc("tpl.approve", { id: t.id })}>Approve</Button>}<Button size="sm" variant="ghost" className="h-6 px-1" onClick={() => download(`${t.id}.json`, JSON.stringify({ name: t.name, sections: t.sections }, null, 2))}>Export</Button><Button size="sm" variant="ghost" className="h-6 px-1" disabled={!edt.allow} onClick={() => act.lc("tpl.remove", { id: t.id })}>Remove</Button></li>)}</ul>
          <p className="text-muted-foreground">A new template is a draft. A different reviewer approves it before documents can be created from it. Not built: sharing across sessions or people, which needs a backend.</p></div>}
        <ul className="space-y-0.5">{kn.docs.map((x) => (
          <li key={x.id}><button onClick={() => { setSel(x.id); setEdit(null); setCmp(null); }} aria-current={x.id === d.id} className={cn("w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent", x.id === d.id && "bg-accent")}><span className="block truncate">{x.restricted && !rs.allow ? "🔒 Restricted document" : x.title}</span><span className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground"><KPill s={x.state} />{x.type}{x.origin === "ai-draft" && x.state !== "published" && x.state !== "approved" && <span className="text-warning">AI draft</span>}</span></button></li>))}</ul></nav>
      <div className="min-w-0 space-y-4 overflow-y-auto p-4 md:p-6">
        {locked ? <Denied reason="This document is restricted. Your role has no access, and it is withheld from search and agent context." /> : (<>
          <header className="space-y-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{d.title}</h2><KPill s={d.state} /></div>
            <p className="text-xs text-muted-foreground">{d.type} · steward: {d.steward} (a role, not a person) · source {d.sourceId} · version {cur.v} for {cur.rev} · review by {d.reviewBy}{d.origin !== "ai-draft" ? "" : d.state === "published" ? " · Drafted by AI, published after review" : d.state === "approved" ? " · Drafted by AI, approved, not yet published" : " · AI-generated draft, not authoritative until published"}</p></header>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => download(`${d.id}.md`, asMd(d))}>Export Markdown</Button><Button size="sm" variant="outline" onClick={() => downloadBin(`${d.id}.pdf`, buildPdf(docBlocks(d, lc.att[d.id] ?? [])), "application/pdf")}>Export PDF</Button><Button size="sm" variant="outline" onClick={() => downloadBin(`${d.id}.docx`, buildDocx(docBlocks(d, lc.att[d.id] ?? [])), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Export DOCX</Button>{!edit && <Button size="sm" variant="outline" disabled={!edt.allow} onClick={() => { setEdit(cur.body); setCmp(null); }}>Edit</Button>}
            {["draft"].includes(d.state) && <Button size="sm" disabled={!edt.allow} onClick={() => act.docState(d.id, "under-review")}>Submit for review</Button>}
            {d.state === "under-review" && <Button size="sm" disabled={!rev.allow || !!d.authors?.includes(prefs.role)} onClick={() => act.docState(d.id, "approved")}>Approve</Button>}
            {d.state === "under-review" && d.authors?.includes(prefs.role) && <span className="text-xs text-warning">You wrote or submitted this. A different reviewer must approve it.</span>}
            {d.state === "approved" && <Button size="sm" disabled={!rev.allow} onClick={() => act.docState(d.id, "published")}>Publish</Button>}
            {d.id === "d-guide" && d.state === "disputed" && <Button size="sm" disabled={!rev.allow} onClick={() => act.resolveConflict()}>Resolve conflict: use 50</Button>}
            {d.versions.length > 1 && <select aria-label="Compare with version" className="h-8 rounded-md border bg-background px-2 text-xs" value={cmp ?? ""} onChange={(e) => setCmp(e.target.value ? Number(e.target.value) : null)}><option value="">Compare with…</option>{d.versions.slice(0, -1).map((v) => <option key={v.v} value={v.v}>v{v.v} → v{cur.v}</option>)}</select>}
            {kn.docs.some((x) => x.id === "d-apiref") && d.id === "d-apiref" && <Button size="sm" variant="outline" disabled={!edt.allow} onClick={() => { act.generateDoc("change"); setSel("d-apiref"); setEdit(null); setCmp(null); }}>Draft updates from the delivered change</Button>}
          </div>
          {!edt.allow && <p className="text-xs text-warning">{edt.reason}</p>}
          {edit !== null ? (
            <div className="space-y-2"><Textarea aria-label="Markdown editor" className="min-h-[240px] font-mono text-xs" value={edit} onChange={(e) => setEdit(e.target.value)} /><Input aria-label="Change note" placeholder="What changed and why" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex gap-2"><Button size="sm" onClick={() => { act.saveDraft(d.id, edit, note); setEdit(null); setNote(""); }}>Save as draft v{cur.v + 1}</Button><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button></div>
              <p className="text-xs text-muted-foreground">Saving never overwrites: version {cur.v} stays in history, and the document returns to draft until reviewed.</p></div>
          ) : prev ? (
            <pre className="overflow-x-auto rounded-md border bg-card font-mono text-xs leading-6" aria-label={`Differences v${prev.v} to v${cur.v}`}>{lineDiff(prev.body, cur.body).map((r, i) => <div key={i} className={cn("flex px-3", r.t === "add" && "bg-success/10", r.t === "del" && "bg-destructive/10")}><span className="w-5 shrink-0 text-muted-foreground" aria-label={r.t === "add" ? "added" : r.t === "del" ? "removed" : "same"}>{r.t === "add" ? "+" : r.t === "del" ? "−" : " "}</span><code className="whitespace-pre-wrap">{r.text}</code></div>)}</pre>
          ) : <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border bg-card p-3 font-mono text-xs leading-6">{cur.body}</pre>}
                    <section className="space-y-2" aria-label="Attachments" data-testid="att"><Eyebrow>Attachments and diagrams</Eyebrow>
            {(lc.att[d.id] ?? []).length === 0 && <p className="text-xs text-muted-foreground">None.</p>}
            <ul className="space-y-2 text-xs">{(lc.att[d.id] ?? []).map((a, i) => (
              <li key={a.id} className="space-y-1 rounded-md border p-2"><div className="flex flex-wrap items-center gap-2"><b>{a.name}</b><span className="text-muted-foreground">{a.kind === "diagram" ? "diagram" : a.mime} · {Math.ceil(a.size / 1024)} KB · {a.by}</span><Button size="sm" variant="ghost" className="ml-auto h-6 px-1" disabled={!edt.allow} onClick={() => act.lc("att.remove", { doc: d.id, i })}>Remove</Button></div>
                {a.kind === "diagram" && a.svg && <img alt={`Diagram: ${a.name}`} src={svgUrl(a.svg)} className="max-h-56 max-w-full rounded border bg-white" />}
                {a.kind === "file" && a.data && a.mime?.startsWith("image/") && <img alt={a.name} src={a.data} className="max-h-40 max-w-full rounded border bg-white" />}
                {a.kind === "diagram" && <details><summary className="cursor-pointer text-muted-foreground">Diagram source</summary><pre className="mt-1 whitespace-pre-wrap font-mono">{a.source}</pre></details>}</li>))}</ul>
            <div className="flex flex-wrap items-center gap-2"><label className="text-xs">Attach a file <input type="file" aria-label="Attach file" disabled={!edt.allow} className="block max-w-full text-xs" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.size > MAX_BYTES) { act.lc("att.add", { doc: d.id, name: f.name, mime: f.type, size: f.size, data: "" }); return; } const r = new FileReader(); r.onload = () => act.lc("att.add", { doc: d.id, name: f.name, mime: f.type, size: f.size, data: String(r.result) }); r.readAsDataURL(f); }} /></label></div>
            <div className="space-y-1.5"><input aria-label="Diagram title" placeholder="Diagram title" value={dgTitle} onChange={(e) => setDgTitle(e.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-sm" />
              <textarea aria-label="Diagram source" rows={3} placeholder={"One connection per line:\nClient -> API\nAPI -> Database"} value={dgSrc} onChange={(e) => setDgSrc(e.target.value)} className="w-full rounded-md border bg-background p-2 font-mono text-xs" />
              <Button size="sm" variant="outline" disabled={!edt.allow} onClick={() => { act.lc("att.diagram", { doc: d.id, title: dgTitle, source: dgSrc }); }}>Add diagram</Button></div>
            <LcNote />
            <p className="text-[11px] text-muted-foreground">Session only. Accepted: PNG, JPEG, SVG, PDF, text, Markdown, CSV up to 2 MB, five per document, on documents that are still drafts or under review. Exports list attachments by name; images are not embedded. PDF export is plain text only.</p></section>
<section className="space-y-1"><Eyebrow>Version history</Eyebrow><ol className="space-y-1 text-xs">{[...d.versions].reverse().map((v) => <li key={v.v}><b>v{v.v}</b> · {v.at} · {v.by} · for {v.rev}: {v.note}</li>)}</ol></section>
          <section className="space-y-1"><Eyebrow>Review comments</Eyebrow>{(d.comments ?? []).length === 0 && <p className="text-xs text-muted-foreground">None.</p>}<ul className="space-y-1 text-sm">{(d.comments ?? []).map((c, i) => <li key={i}><b className="font-medium">{c.by}</b> <span className="text-xs text-muted-foreground">{c.at}</span>: {c.text}</li>)}</ul>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act.comment(d.id, cm); setCm(""); }}><Input aria-label="Add a review comment" placeholder="Add a comment…" value={cm} onChange={(e) => setCm(e.target.value)} disabled={!edt.allow} /><Button size="sm" type="submit" variant="outline" disabled={!edt.allow || !cm.trim()}>Comment</Button></form></section>
        </>)}
        <section className="space-y-1"><Eyebrow>Audit trail</Eyebrow>{kn.trail.length === 0 ? <p className="text-xs text-muted-foreground">No changes yet.</p> : <ul className="space-y-0.5 font-mono text-[11px]">{kn.trail.slice(0, 8).map((t, i) => <li key={i}>{t.at} · {t.by}: {t.action}</li>)}</ul>}</section>
      </div>
    </div>
  );
}

/* ---------------- passport ---------------- */
const SECTIONS: { id: "intent" | "behaviour" | "architecture" | "operations" | "continuity" | "quality"; label: string }[] = [
  { id: "intent", label: "Intent" }, { id: "behaviour", label: "Behaviour and invariants" }, { id: "architecture", label: "Architecture and dependencies" },
  { id: "operations", label: "Operations" }, { id: "continuity", label: "Continuity: decisions, risks, unknowns" }, { id: "quality", label: "Quality and security" },
];
export function KnowledgePassport() {
  const { kn, act, can, dom } = useWb(); const rv = can("knowledge.review");
  if (!kn.ingested) return <Empty icon={() => null} title="No passport yet" action={<Button size="sm" onClick={() => act.setView("k-sources")}>Open sources</Button>}>A passport is generated from ingested sources. billing-batch will not get one until its source is readable.</Empty>;
  const claims = claimsAt(kn.claims, kn.rev); const rec = kn.records.find((r) => r.rev === kn.rev) ?? kn.records[0];
  const evFor = (id: string) => kn.evidence.filter((e) => e.claim === id);
  const counts = claims.reduce<Record<string, number>>((a, c) => ({ ...a, [c.status]: (a[c.status] ?? 0) + 1 }), {});
  const exportMd = () => `# customer-api passport (revision ${kn.rev}, record v${rec.v})\n\n` + SECTIONS.map((s) => `## ${s.label}\n` + claims.filter((c) => c.section === s.id).map((c) => `- [${c.status}] ${c.statement} (source: ${c.src})`).join("\n")).join("\n\n");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">
      <header className="space-y-2"><Eyebrow>Software digital passport</Eyebrow>
        <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">customer-api</h2><label className="flex items-center gap-1.5 text-xs">True at revision <select aria-label="Revision" className="h-8 rounded-md border bg-background px-2 text-sm" value={kn.rev} onChange={(e) => act.setRev(e.target.value as Rev)}>{REVS.filter((r) => r === "1.7.0" || kn.records.some((x) => x.rev === r)).map((r) => <option key={r}>{r}</option>)}</select></label>
          <Button size="sm" variant="outline" onClick={() => { try { void navigator.clipboard.writeText(exportMd()); } catch { /* ignore */ } }}>Copy as Markdown</Button></div>
        <p className="text-sm text-muted-foreground">Identity: asset id <span className="font-mono">customer-api</span> · Node 20 / TypeScript · repository acme/customer-api · capability: customer management · business owner: Product, customer platform (role) · stewardship: Customer platform team (role, not a person).</p>
        <p className="text-xs text-muted-foreground">Continuity record v{rec.v} for {rec.rev}, created {rec.at} by {rec.by}. {rec.note}</p>
        <div className="flex flex-wrap gap-1.5">{Object.entries(counts).map(([k, v]) => <span key={k} className="inline-flex items-center gap-1"><FactPill s={k as never} /><span className="font-mono text-xs">{v}</span></span>)}</div></header>
      {kn.records.length > 1 && <p className="text-xs text-muted-foreground">Records: {kn.records.map((r) => `v${r.v} (${r.rev})`).join(" → ")}. Earlier records are never overwritten.</p>}
      {SECTIONS.map((s) => (
        <section key={s.id} className="space-y-2"><Eyebrow>{s.label}</Eyebrow>
          <ul className="divide-y rounded-md border text-sm">{claims.filter((c) => c.section === s.id).map((c) => (
            <li key={c.id} className="space-y-1 p-2.5"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1">{c.statement}</span><FactPill s={c.status} />
              {!ACCEPTED.includes(c.status) && c.status !== "conflicting" && c.status !== "stale" && c.status !== "unverified" && <Button size="sm" variant="outline" className="h-7" disabled={!rv.allow} onClick={() => act.confirmClaim(c.id)}>Confirm</Button>}</div>
              <p className="text-xs text-muted-foreground">Source: {c.src} · valid {c.from}{c.to ? ` to before ${c.to}` : " onward"} · re-verify on: {c.trigger}{evFor(c.id).length ? ` · evidence: ${evFor(c.id).map((e) => `${e.method} (${e.by})`).join(", ")}` : " · no evidence recorded"}</p></li>))}</ul></section>))}
      {!rv.allow && <p className="text-xs text-warning">{rv.reason}</p>}
      <section className="space-y-1"><Eyebrow>Relationships around this asset</Eyebrow>
        <ul className="grid gap-1 text-sm sm:grid-cols-2"><li>customer-web <span className="text-muted-foreground">→ calls →</span> customer-api <FactPill s="independently-verified" /></li><li>billing-batch <span className="text-muted-foreground">→ calls? →</span> customer-api <FactPill s="inferred" /></li><li>ADR-007 <span className="text-muted-foreground">→ constrains →</span> GET /customers <FactPill s="human-confirmed" /></li><li>Work item “Validate limit” <span className="text-muted-foreground">→ changes →</span> GET /customers {dom.delivery === "approved" ? <FactPill s="independently-verified" /> : <FactPill s="unverified" />}</li></ul></section>
      <MockNote>Claims are example data. Revision filtering, status rules and evidence links are real code. The generated passport is a proposal until people confirm it.</MockNote>
    </div>
  );
}

/* ---------------- search and context ---------------- */
export function KnowledgeSearch() {
  const { kn, act, can, ws, prefs } = useWb(); const rs = can("knowledge.restricted");
  const [q, setQ] = useState(""); const [type, setType] = useState(""); const [agent, setAgent] = useState("builder"); const [openPkg, setOpenPkg] = useState<string | null>(null);
  const r = search(q, { type, state: "" }, rs.allow, ws.node === "list" ? "customer-api" : "customer-api", kn.docs, kn.claims, kn.rev);
  const types = Array.from(new Set(kn.docs.map((d) => d.type)));
  const pkg = kn.packages.find((p) => p.id === openPkg) ?? kn.packages[kn.packages.length - 1];
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <section className="space-y-3"><div><Eyebrow>Knowledge search</Eyebrow><h2 className="mt-1 text-xl font-semibold">Find knowledge, with its source</h2><p className="mt-1 text-sm text-muted-foreground">Ranked by text match, relationship to this asset, freshness and source reliability: not by similarity alone. Your role: {prefs.role}.</p></div>
        {!kn.ingested ? <p className="text-sm text-muted-foreground">Nothing is indexed yet. <Button variant="link" className="h-auto p-0" onClick={() => act.setView("k-sources")}>Ingest sources</Button></p> : (<>
          <div className="flex flex-wrap gap-2"><Input aria-label="Search knowledge" placeholder="e.g. default page size, rollback, ADR cursor" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
            <select aria-label="Document type" className="h-10 rounded-md border bg-background px-2 text-sm" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
          {q && r.hits.length === 0 && <p className="text-sm text-muted-foreground">No results. {r.withheld ? `${r.withheld} result(s) withheld by permission.` : ""}</p>}
          <ul className="divide-y rounded-md border" aria-label="Results">{r.hits.map((h) => (
            <li key={h.kind + h.id} className="space-y-1 p-2.5 text-sm"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{h.kind}</Badge><b className="min-w-0 flex-1">{h.title}</b><span className="font-mono text-xs text-muted-foreground">{h.score.toFixed(2)}</span></div>
              <p className="text-xs">{h.snippet}</p><p className="text-xs text-muted-foreground">Source {h.source} · revision {h.rev} · status {h.status} · text {h.parts.lexical.toFixed(2)} · relation {h.parts.relation.toFixed(1)} · freshness {h.parts.freshness.toFixed(1)} · reliability {h.parts.reliability.toFixed(1)}</p></li>))}</ul>
          {q && r.withheld > 0 && <p className="text-xs text-warning">{r.withheld} result(s) withheld: restricted for your role. Counted, not shown.</p>}
        </>)}</section>

      <section className="space-y-3 border-t pt-6"><div><Eyebrow>Context inspector</Eyebrow><h3 className="mt-1 text-lg font-semibold">What an agent gets for this task</h3><p className="mt-1 text-sm text-muted-foreground">Each package records what is included, what is excluded or missing and why, and the revisions it pins. The same inputs give the same package id.</p></div>
        <div className="flex flex-wrap items-center gap-2"><select aria-label="Agent" className="h-9 rounded-md border bg-background px-2 text-sm" value={agent} onChange={(e) => setAgent(e.target.value)}><option value="builder">Builder</option><option value="verifier">Verifier</option><option value="cartographer">Cartographer</option></select>
          <Button size="sm" disabled={!kn.ingested} onClick={() => act.buildContext(agent)}>Build context package</Button></div>
        {pkg ? (
          <div className="space-y-2" aria-label="Context package"><p className="text-xs text-muted-foreground">Package <span className="font-mono">{pkg.id}</span> v{pkg.version} · agent {pkg.agent} · revision {pkg.rev} · {pkg.at} · work item “{pkg.workItem}”</p>
            {kn.packages.length > 1 && <select aria-label="Package" className="h-8 rounded-md border bg-background px-2 text-xs" value={pkg.id} onChange={(e) => setOpenPkg(e.target.value)}>{kn.packages.map((p) => <option key={p.id + p.version} value={p.id}>v{p.version} {p.agent} {p.id}</option>)}</select>}
            <ul className="divide-y rounded-md border text-sm">{pkg.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-start gap-2 p-2.5"><span className={cn("w-20 shrink-0 text-xs font-medium", i.included ? "text-success" : "text-warning")}>{i.included ? "Included" : "Excluded"}</span><span className="min-w-0 flex-1">{i.label}<span className="block text-xs text-muted-foreground">{i.kind} · {i.source} · {i.rev} · {i.why}</span></span>{i.warn && <Badge variant="warning">{i.warn}</Badge>}</li>))}</ul></div>
        ) : <p className="text-sm text-muted-foreground">No package yet. One is built automatically when execution starts.</p>}
      </section>
      <MockNote>Retrieval here is lexical plus metadata and relationship scoring over example content. No semantic index is built, and it is not claimed.</MockNote>
    </div>
  );
}

/* ---------------- health, validation, cold start ---------------- */
export function KnowledgeHealth() {
  const { kn, act, can, dom } = useWb(); const rv = can("knowledge.review");
  if (!kn.ingested) return <Empty icon={() => null} title="No knowledge to assess" action={<Button size="sm" onClick={() => act.setView("k-sources")}>Open sources</Button>}>Health needs ingested sources.</Empty>;
  const pkgDocs = kn.packages.at(-1)?.items.filter((i) => i.included).map((i) => i.id) ?? [];
  const items = health(kn.docs, kn.claims, kn.sources, pkgDocs, dom.delivery === "approved", kn.records.some((r) => r.rev === "1.8.0"));
  const cold = kn.cold;
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 md:px-8">
      <section className="space-y-3"><div className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Knowledge health</Eyebrow><h2 className="mt-1 text-xl font-semibold">{items.length} things need attention</h2></div>
        <Button size="sm" variant="outline" disabled={!rv.allow} onClick={() => act.validateKnowledge()}>Run validation</Button></div>
        {!rv.allow && <p className="text-xs text-warning">{rv.reason}</p>}
        <ul className="divide-y rounded-md border text-sm" aria-label="Health findings">{items.map((i) => (
          <li key={i.id} className="space-y-1 p-2.5"><div className="flex flex-wrap items-center gap-2"><Badge variant={i.sev === "high" ? "destructive" : i.sev === "medium" ? "warning" : "secondary"}>{i.sev}</Badge><b className="font-medium">{i.kind}</b></div><p>{i.text}</p><p className="text-xs text-muted-foreground">Affects: {i.affects.join(", ")} · Fix: {i.fix}</p></li>))}</ul>
        {kn.validated.length > 0 && <div className="space-y-1"><Eyebrow>Validation results</Eyebrow><ul className="list-disc space-y-0.5 pl-5 text-sm">{kn.validated.map((v) => <li key={v.claim}><span className="font-mono text-xs">{v.claim}</span> {v.outcome}</li>)}</ul></div>}</section>

      <section className="space-y-3 border-t pt-6"><div className="flex flex-wrap items-start gap-3"><div className="flex-1"><Eyebrow>Cold-start continuity test</Eyebrow><h3 className="mt-1 text-lg font-semibold">Can a new agent understand customer-api without the original conversation?</h3>
        <p className="mt-1 text-sm text-muted-foreground">The agent gets only the passport, the continuity record, the documents it may read and the evidence. Each answer must cite them. A gap is reported as a gap.</p></div>
        <Button size="sm" disabled={!rv.allow} onClick={() => act.runColdStart()}>{cold ? "Run again" : "Run test"}</Button></div>
        {cold && (<>
          <p className="text-sm"><b>{cold.filter((a) => a.state === "passed").length}</b> of 10 supported · {cold.filter((a) => a.state === "needs-review").length} rest on inferred or conflicting knowledge · {cold.filter((a) => a.state === "failed").length} have missing knowledge.</p>
          <ol className="divide-y rounded-md border text-sm">{cold.map((a) => (
            <li key={a.q.id} className="space-y-1 p-2.5"><div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1 font-medium">{a.q.q}</b><StatusPill state={a.state} /></div>
              {a.text && <p className="text-xs">{a.text}</p>}{a.cites.length > 0 && <p className="text-xs text-muted-foreground">Cites: {a.cites.join("; ")}</p>}{a.gaps.length > 0 && <ul className="list-disc pl-4 text-xs text-warning">{a.gaps.map((g) => <li key={g}>{g}</li>)}</ul>}</li>))}</ol></>)}
        <MockNote>The test checks whether the maintained knowledge supports each answer, by rule. It does not call a model, so it shows what a new agent could be given, not how it would reason. It is evidence for this asset and revision, not proof of understanding.</MockNote></section>
    </div>
  );
}
