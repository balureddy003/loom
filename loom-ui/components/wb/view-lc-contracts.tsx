"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWb } from "@/lib/wb/store";
import { agentReady, diffBody, changed, FTYPES, toOdcs, type FType, type Sla } from "@/lib/wb/contracts";
import { Head, LcNote, MockNote, Sect, Wrap } from "./lc-atoms";

const save = (name: string, text: string) => { try { const u = URL.createObjectURL(new Blob([text], { type: "text/yaml" })); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u); } catch { /* download not available */ } };
const inp = "h-8 rounded-md border bg-background px-2 text-sm";

export function Contracts() {
  const { lc, act, can } = useWb(); const ed = can("arch.edit").allow, pub = can("arch.review").allow, chk = can("verify.run").allow;
  const [sel, setSel] = useState("ct-customers"); const [bumpK, setBumpK] = useState<"major" | "minor" | "patch">("minor");
  const [nf, setNf] = useState({ name: "", type: "string" as FType, required: false }); const [rule, setRule] = useState("");
  const [ow, setOw] = useState({ owner: "", support: "" }); const [qa, setQa] = useState({ q: "", a: "" }); const [odcs, setOdcs] = useState(false); const [imp, setImp] = useState("");
  const c = lc.ct.items.find((x) => x.id === sel) ?? lc.ct.items[0]; const chkRes = lc.ct.checks[c.id];
  const diff = useMemo(() => (c.pub ? diffBody(c.pub, c.draft) : null), [c]); const dirty = changed(c.pub, c.draft);
  const ready = agentReady(c, chkRes); const slaRows: [keyof Sla, string, string][] = [["latencyP95Ms", "p95 latency", "ms"], ["availabilityPct", "Availability", "%"], ["freshnessMin", "Freshness", "min"]];
  const go = (op: string, p: Record<string, unknown> = {}) => act.lc(op, { id: c.id, ...p });
  return (
    <Wrap>
      <Head eyebrow="Understand · contracts" title="What each interface promises, who owns it, and whether it still holds" need="arch.edit">A contract is a versioned promise from a provider: shape, quality, SLAs, ownership and how an agent may use it. Changes are checked for breaking effects before they can be published. A breaking change needs a new major version.</Head>
      <LcNote />
      <div className="grid gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
        <ul className="space-y-1" aria-label="Contracts" data-testid="ct-list">{lc.ct.items.map((x) => {
          const r = agentReady(x, lc.ct.checks[x.id]); return (
            <li key={x.id}><button onClick={() => setSel(x.id)} aria-current={x.id === c.id} className={cn("w-full rounded-md border p-2 text-left text-sm hover:bg-accent", x.id === c.id && "bg-accent")}>
              <span className="block font-medium">{x.name}</span><span className="block text-xs text-muted-foreground">{x.kind} · {x.assetId} · v{x.version}</span>
              <span className={cn("mt-1 inline-block rounded border px-1.5 py-px text-[11px]", x.pub ? "border-success/50 text-success" : "border-warning/50 text-warning")}>{x.pub ? "published" : "draft"}</span>{" "}
              <span className={cn("inline-block rounded border px-1.5 py-px text-[11px]", r.ready ? "border-success/50 text-success" : "text-muted-foreground")}>{r.ready ? "agent-ready" : "not agent-ready"}</span></button></li>);})}</ul>

        <div className="min-w-0 space-y-5" data-testid="ct-detail">
          <section className="space-y-2 rounded-md border p-3 text-sm">
            <p className="flex flex-wrap items-center gap-2"><b className="text-base">{c.name}</b><span className="font-mono text-xs">v{c.version}</span>{c.supported.map((s) => <span key={s.version} className="rounded border px-1.5 py-px text-xs">v{s.version} supported until {s.until}</span>)}</p>
            <p className="text-xs text-muted-foreground">Owner: <b className="text-foreground" data-testid="ct-owner">{c.owner ?? "none"}</b> · Support: <b className="text-foreground">{c.support ?? "none"}</b> · Consumers: {c.consumers.length ? c.consumers.join(", ") : "unknown"}</p>
            {(!c.owner || !c.support) && <div className="flex flex-wrap items-end gap-2"><input aria-label="Owner" placeholder="Owner team or role" className={inp} value={ow.owner} onChange={(e) => setOw({ ...ow, owner: e.target.value })} /><input aria-label="Support channel" placeholder="Support channel" className={inp} value={ow.support} onChange={(e) => setOw({ ...ow, support: e.target.value })} /><Button size="sm" disabled={!ed} onClick={() => go("ct.owner", { owner: ow.owner || c.owner || "", support: ow.support })}>Set ownership</Button></div>}
          </section>

          <Sect title="Schema (draft)">
            <div className="overflow-x-auto"><table className="w-full min-w-[400px] text-sm" aria-label="Schema"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 font-medium">Field</th><th className="font-medium">Type</th><th className="font-medium">Required</th><th className="font-medium">Notes</th><th /></tr></thead>
              <tbody>{c.draft.fields.map((f) => (
                <tr key={f.name} className="border-t"><td className="py-1.5 pr-2 font-mono text-xs">{f.name}</td>
                  <td className="pr-2"><select aria-label={`Type of ${f.name}`} disabled={!ed} value={f.type} onChange={(e) => go("ct.field.type", { name: f.name, type: e.target.value })} className="h-7 rounded-md border bg-background px-1 text-xs">{FTYPES.map((t) => <option key={t}>{t}</option>)}</select></td>
                  <td className="pr-2"><input type="checkbox" aria-label={`${f.name} required`} disabled={!ed} checked={f.required} onChange={() => go("ct.field.req", { name: f.name })} /></td>
                  <td className="pr-2 text-xs text-muted-foreground">{f.pii ? "personal data" : f.desc}</td>
                  <td><Button size="sm" variant="ghost" className="h-7" aria-label={`Remove ${f.name}`} disabled={!ed} onClick={() => go("ct.field.remove", { name: f.name })}>Remove</Button></td></tr>))}</tbody></table></div>
            <div className="flex flex-wrap items-end gap-2"><input aria-label="New field name" placeholder="new field" className={inp} value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} />
              <select aria-label="New field type" className={inp} value={nf.type} onChange={(e) => setNf({ ...nf, type: e.target.value as FType })}>{FTYPES.map((t) => <option key={t}>{t}</option>)}</select>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={nf.required} onChange={(e) => setNf({ ...nf, required: e.target.checked })} />required</label>
              <Button size="sm" variant="outline" disabled={!ed} onClick={() => { go("ct.field.add", nf); setNf({ ...nf, name: "" }); }}>Add field</Button></div>
          </Sect>
          <Sect title="Promises: SLAs and quality">
            <ul className="grid gap-2 sm:grid-cols-3">{slaRows.map(([k, l, u]) => <li key={k} className="space-y-1 rounded-md border p-2 text-sm"><label className="block text-xs text-muted-foreground">{l} ({u})<input aria-label={l} disabled={!ed} defaultValue={c.draft.sla[k] ?? ""} key={`${c.id}-${k}-${c.draft.sla[k] ?? ""}`} onBlur={(e) => { if (e.target.value !== String(c.draft.sla[k] ?? "")) go("ct.sla", { key: k, value: e.target.value }); }} className={cn(inp, "mt-1 block w-full text-foreground")} placeholder="none" /></label></li>)}</ul>
            <ul className="space-y-1 text-sm">{c.draft.quality.map((t) => <li key={t} className="flex items-center gap-2 rounded-md border p-2"><span className="min-w-0 flex-1">{t}</span><Button size="sm" variant="ghost" className="h-7" disabled={!ed} onClick={() => go("ct.quality.remove", { text: t })}>Remove</Button></li>)}{!c.draft.quality.length && <li className="text-xs text-muted-foreground">No quality promises yet.</li>}</ul>
            <div className="flex flex-wrap gap-2"><input aria-label="New quality promise" placeholder="e.g. amountCents is never negative" className={cn(inp, "min-w-[16rem] flex-1")} value={rule} onChange={(e) => setRule(e.target.value)} /><Button size="sm" variant="outline" disabled={!ed} onClick={() => { go("ct.quality.add", { text: rule }); setRule(""); }}>Add promise</Button></div>
          </Sect>

          <Sect title="Change check and publishing">
            <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="ct-diff">
              {!c.pub ? <p>Not published yet. Publishing needs an owner and creates version 1.0.0.</p> : !dirty ? <p className="text-muted-foreground">Draft matches the published version.</p> : (
                <><p className={cn("font-medium", diff!.breaking.length ? "text-destructive" : "text-success")}>{diff!.breaking.length ? `Breaking: needs a major version (${diff!.breaking.length})` : "Compatible: minor or patch is enough"}</p>
                  <ul className="list-disc pl-5 text-xs">{diff!.breaking.map((b) => <li key={b} className="text-destructive">{b}</li>)}{diff!.compatible.map((b) => <li key={b}>{b}</li>)}</ul></>)}
              <div className="flex flex-wrap items-center gap-2">
                {c.pub && <select aria-label="Version bump" className={inp} value={bumpK} onChange={(e) => setBumpK(e.target.value as "major" | "minor" | "patch")}><option value="patch">Patch</option><option value="minor">Minor</option><option value="major">Major</option></select>}
                <Button size="sm" disabled={!pub} onClick={() => go("ct.publish", { bump: bumpK })}>Publish {c.pub ? "new version" : "first version"}</Button>
                {c.pub && dirty && <Button size="sm" variant="outline" disabled={!ed} onClick={() => go("ct.discard")}>Discard draft changes</Button>}
                {!pub && <span className="text-xs text-muted-foreground">Publishing needs an architecture reviewer (CTO or enterprise architect), not the editor.</span>}</div>
              {c.history.length > 0 && <details className="text-xs"><summary className="cursor-pointer">Version history ({c.history.length})</summary><ul className="mt-1 space-y-1">{c.history.map((h) => <li key={h.version}><b>v{h.version}</b> · {h.at} · {h.by}: {h.change.join("; ")}</li>)}</ul></details>}
            </div>
          </Sect>

          <Sect title="Check against observed data">
            <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="ct-check">
              <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={!chk} onClick={() => go("ct.check")}>Run check</Button>{chkRes && <span className="text-xs text-muted-foreground">Last run {chkRes.at}</span>}</div>
              {chkRes ? (chkRes.violations.length ? <ul className="list-disc pl-5 text-xs text-destructive">{chkRes.violations.map((v) => <li key={v}>{v}</li>)}</ul> : <p className="text-xs text-success">Observed data matches the contract.</p>) : <p className="text-xs text-muted-foreground">Not checked. An unchecked contract is unverified, not healthy.</p>}</div>
          </Sect>

          <Sect title="For agents">
            <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="ct-agent">
              <p className={cn("font-medium", ready.ready ? "text-success" : "text-warning")}>{ready.ready ? "Agent-ready: complete and recently verified" : "Not agent-ready"}</p>
              {!ready.ready && <ul className="list-disc pl-5 text-xs text-muted-foreground">{ready.gaps.map((g) => <li key={g}>{g}</li>)}</ul>}
              <ul className="space-y-1 text-xs">{c.draft.agent.map((x, i) => <li key={x.q} className="flex flex-wrap items-center gap-2 rounded border p-2"><span className="min-w-0 flex-1"><b>Q:</b> {x.q} <b>A:</b> {x.a}</span><span className={x.verified ? "text-success" : "text-warning"}>{x.verified ? "verified" : "unverified"}</span>{!x.verified && <Button size="sm" variant="outline" className="h-7" disabled={!ed} onClick={() => go("ct.qa.verify", { i })}>Mark verified</Button>}</li>)}</ul>
              <div className="flex flex-wrap gap-2"><input aria-label="Agent question" placeholder="Question an agent might ask" className={cn(inp, "min-w-[12rem] flex-1")} value={qa.q} onChange={(e) => setQa({ ...qa, q: e.target.value })} /><input aria-label="Agent answer" placeholder="Answer" className={cn(inp, "min-w-[12rem] flex-1")} value={qa.a} onChange={(e) => setQa({ ...qa, a: e.target.value })} /><Button size="sm" variant="outline" disabled={!ed} onClick={() => { go("ct.qa.add", qa); setQa({ q: "", a: "" }); }}>Add</Button></div></div>
          </Sect>

          <Sect title="Standard format (ODCS-shaped)">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setOdcs((v) => !v)}>{odcs ? "Hide" : "Preview"} YAML</Button><Button size="sm" variant="outline" onClick={() => save(`${c.id}.odcs.yaml`, toOdcs(c))}>Download YAML</Button></div>
              {odcs && <pre aria-label="ODCS preview" className="max-h-80 overflow-auto rounded-md border bg-muted/30 p-3 text-xs" data-testid="ct-yaml">{toOdcs(c)}</pre>}
              <div className="space-y-1.5 rounded-md border p-2"><p className="text-xs font-medium">Import ODCS-shaped YAML</p>
                <textarea aria-label="ODCS YAML to import" rows={5} value={imp} onChange={(e) => setImp(e.target.value)} placeholder="Paste YAML, or choose a file. An existing contract id updates its draft only." className="w-full rounded-md border bg-background p-2 font-mono text-xs" />
                <div className="flex flex-wrap items-center gap-2"><input type="file" aria-label="Choose YAML file" accept=".yaml,.yml,.txt" className="text-xs" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f || f.size > 200000) return; const r = new FileReader(); r.onload = () => setImp(String(r.result)); r.readAsText(f); }} />
                  <Button size="sm" variant="outline" onClick={() => act.lc("ct.validate", { text: imp })}>Check</Button><Button size="sm" disabled={!ed} onClick={() => act.lc("ct.import", { text: imp })}>Import</Button></div></div>
              <p className="text-xs text-muted-foreground">Exports the published version, or the draft if never published. Field names follow the Open Data Contract Standard as understood here; the export is <b>not validated</b> against the official schema. Import checks only what this prototype understands and warns about the rest; it never publishes. Adopting ODCS in <span className="font-mono">spec/</span> would need human approval.</p></div>
          </Sect>
        </div>
      </div>
      <MockNote>The three contracts, their observed samples and the agent answers are scripted. The breaking-change rules, version rules, publish gates, drift check, agent-readiness test and the export are real. Nothing is read from a live API, stream or file.</MockNote>
    </Wrap>
  );
}
