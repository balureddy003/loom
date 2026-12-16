"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/loom/page-header";
import { ProvBadge } from "@/components/loom/prov-badge";
import { SetupStep, type StepState } from "@/components/loom/setup-step";
import { TodayNote } from "@/components/loom/today-note";
import { CAPS, MODE_LABEL } from "@/lib/seed";
import { hardOpen, profilesDone, requiredFoundations, setupAlternatives, useLoom } from "@/lib/store";
import type { CapId, Mode, Profile } from "@/lib/types";
import { useDemoSession } from "@/lib/demo-session";

export default function SetupPage() {
  const { s, A } = useLoom();
  const { profile, loaded } = useDemoSession();
  const [returnTo, setReturnTo] = useState("");
  useEffect(() => {
    const candidate = new URLSearchParams(window.location.search).get("returnTo") ?? "";
    if (/^\/work\/\d+$/.test(candidate)) setReturnTo(candidate);
  }, []);
  useEffect(() => {
    if (loaded && profile && s.factory.phase === "introduced") A.setFactoryName(profile.factoryName);
  }, [A, loaded, profile, s.factory.phase]);
  const ph = s.factory.phase;
  const rank = { introduced: 0, discovering: 0, discovered: 1, provisioning: 1, provisioned: 2, commissioning: 2, commissioned: 3 }[ph];
  const profOk = profilesDone(s);
  const reqF = requiredFoundations(s);
  const hardLeft = hardOpen(s).length;
  const canProvision = ph === "discovered" && profOk && hardLeft === 0 && !!s.factory.architecture && !!s.factory.knowledgeReviewed;
  const st = (n: number): StepState => (n < rank + 1 ? "done" : n === rank + 1 ? "active" : "locked");

  const failed = s.scenarios.find((x) => x.result === "fail");
  const allPass = s.scenarios.every((x) => x.result === "pass");
  const running = ph === "commissioning";
  const [picks, setPicks] = useState<Record<string, { on: boolean; mode: Mode }>>(() => Object.fromEntries(CAPS.map((c) => [c.id, { on: c.defaultOn, mode: c.defaultMode }])));
  const eligible = (needs: string[]) => needs.every((id) => s.scenarios.find((x) => x.id === id)?.result === "pass");

  return (
    <>
      <PageHeader title="Set up the factory" description="Guided, but every step shows what it found and what it still does not know. Nothing here changes your repositories." />
      <TodayNote level="none">Loom has no discovery, provisioning or commissioning today. A person writes the factory definition and gates by hand; the lifecycle state and three checks (installation, operational, performance) are recorded manually in operations.yaml.</TodayNote>

      <SetupStep n={1} title="Introduce the estate" description="Purpose, criticality and repositories. Add more later; you do not need everything connected to start." state={rank >= 0 ? "done" : "active"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5"><Label htmlFor="purpose">Business purpose</Label><Input id="purpose" value={s.factory.purpose} onChange={(e) => A.setPurpose(e.target.value, s.factory.criticality)} disabled={rank > 0} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="crit">Criticality</Label>
            <Select id="crit" value={s.factory.criticality} onChange={(e) => A.setPurpose(s.factory.purpose, e.target.value)} disabled={rank > 0}><option>Experimental</option><option>Business-important</option><option>Business-critical</option></Select></div>
        </div>
        <ul className="grid gap-2 sm:grid-cols-3">{s.repos.map((r) => <li key={r.id} className="rounded-md border p-3 text-sm"><p className="font-mono">{r.name}</p><p className="text-muted-foreground">{r.summary}</p></li>)}</ul>
      </SetupStep>

      <SetupStep n={2} title="Discover and assess" description="Read-only. Facts are labelled observed or inferred; unknowns are listed instead of guessed." state={st(1)}>
        {ph === "introduced" && <div><Button onClick={() => A.discover()}>Run discovery</Button></div>}
        {ph === "discovering" && <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Reading 3 repositories. No files are changed.</p>}
        {rank >= 1 && <p className="text-sm">Found <b>{s.facts.length}</b> facts ({s.facts.filter((f) => f.prov === "observed").length} observed, {s.facts.filter((f) => f.prov === "inferred").length} inferred) and <b>{s.unknowns.length}</b> unknowns. <Link className="text-link underline-offset-4 hover:underline" href="/map">Open the software map</Link></p>}
      </SetupStep>

      <SetupStep n={3} title="Review profiles, owners and unknowns" description="Profiles are proposed per repository, not for the whole estate. Heritage code stays out of scope until its behaviour is captured." state={st(2)}>
        <ul className="flex flex-col gap-3">
          {s.repos.map((r) => (
            <li key={r.id} className="grid gap-3 rounded-md border p-3 md:grid-cols-[minmax(0,1fr)_9rem_12rem_auto_auto] md:items-end">
              <div className="min-w-0"><p className="font-mono text-sm">{r.name}</p><p className="text-sm text-muted-foreground">{r.summary}</p></div>
              <div className="flex flex-col gap-1.5"><Label htmlFor={`p-${r.id}`}>Profile</Label>
                <Select id={`p-${r.id}`} value={r.profile} disabled={ph !== "discovered"} onChange={(e) => A.setProfile(r.id, e.target.value as Profile)}><option value="greenfield">Greenfield</option><option value="brownfield">Brownfield</option><option value="heritage">Heritage</option></Select></div>
              <div className="flex flex-col gap-1.5"><Label htmlFor={`o-${r.id}`}>Owner (declared)</Label>
                <Input id={`o-${r.id}`} value={r.owner} placeholder="Name or team" disabled={ph !== "discovered"} onChange={(e) => A.setOwner(r.id, e.target.value)} /></div>
              {r.profileConfirmed ? <Badge variant="success">Profile confirmed</Badge> : <Button size="sm" variant="outline" disabled={ph !== "discovered"} onClick={() => A.confirmProfile(r.id)}>Confirm {r.profile}</Button>}
              <div className="flex items-center gap-2"><Switch id={`s-${r.id}`} checked={r.inScope} disabled={ph !== "discovered"} onCheckedChange={(v) => A.setScope(r.id, v)} /><Label htmlFor={`s-${r.id}`}>In scope</Label></div>
            </li>
          ))}
        </ul>
        {s.repos.some((r) => r.profile === "heritage" && !r.inScope) && <Alert variant="warning"><AlertTitle>billing-batch is out of scope</AlertTitle><AlertDescription>It is Heritage code with no tests. Including it adds four hard gates, including a behavioural baseline and explicit preservation rules.</AlertDescription></Alert>}
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Unknowns</p>
          {s.unknowns.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3 text-sm">
              <span className="min-w-0">{u.text}</span>
              {u.resolution ? <Badge variant="info">Declared: {u.resolution}</Badge> : <Button size="sm" variant="outline" disabled={ph !== "discovered"} onClick={() => A.resolveUnknown(u.id, "answered by you")}>Declare an answer</Button>}
            </div>
          ))}
        </div>
      </SetupStep>

      <SetupStep n={4} title="Choose an architecture" description="Compare the example options against the discovered estate and record the owner’s choice." state={rank >= 2 || s.factory.architecture ? "done" : ph === "discovered" && profOk ? "active" : "locked"}>
        {rank >= 2 && !s.factory.architecture && <p className="text-sm text-muted-foreground">This earlier demo configuration has no recorded architecture choice.</p>}
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">{setupAlternatives(s).map(a => (
          <li key={a.id} className="min-w-0 space-y-2 rounded-md border p-3 text-sm">
            <p className="font-medium">{a.name}</p><p className="text-muted-foreground">{a.summary}</p>
            <p className="text-xs text-muted-foreground">Example risks: {a.risks.join(" · ")}</p>
            {s.factory.architecture?.id === a.id ? <Badge variant="success">Approved by {s.factory.architecture.approvedBy}</Badge> : <Button size="sm" variant="outline" className="h-auto max-w-full whitespace-normal py-1.5 text-left" disabled={ph !== "discovered"} onClick={() => A.approveArchitecture(a.id)}>Choose {a.name}</Button>}
          </li>
        ))}</ul>
        <p className="text-xs text-muted-foreground">These are illustrative architecture options. No infrastructure is provisioned by this choice.</p>
      </SetupStep>

      <SetupStep n={5} title="Review knowledge" description="Check the example sources and open questions before provisioning." state={rank >= 2 || s.factory.knowledgeReviewed ? "done" : ph === "discovered" && s.factory.architecture ? "active" : "locked"}>
        <details className="rounded-md border p-3 text-sm"><summary className="cursor-pointer font-medium">Discovery sources ({s.facts.length})</summary>
          <ul className="mt-3 space-y-2">{s.facts.map(f => <li key={f.id}><b>{f.prov}</b> · {f.text}<span className="block text-xs text-muted-foreground">Source: {f.source}</span></li>)}</ul>
        </details>
        <p className="text-sm">Open questions: {s.unknowns.filter(u => !u.resolution).length}. Answers remain declarations until verified.</p>
        {s.factory.knowledgeReviewed ? <Badge variant="success">Knowledge review recorded</Badge> : <div><Button disabled={ph !== "discovered" || !s.factory.architecture} onClick={() => A.reviewKnowledge()}>Acknowledge sources and unknowns</Button></div>}
      </SetupStep>

      <SetupStep n={6} title="Establish foundations" description="Required foundations depend on the profiles in scope. Hard gates block provisioning." state={rank >= 2 ? "done" : ph === "discovered" && s.factory.knowledgeReviewed ? "active" : "locked"}>
        <ul className="grid gap-2 md:grid-cols-2">
          {reqF.map((f) => (
            <li key={f.id} className="flex items-start justify-between gap-3 rounded-md border p-3 text-sm">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-medium">{f.ready ? <CheckCircle2 className="h-4 w-4 text-success" aria-label="Ready" /> : <CircleDashed className="h-4 w-4 text-muted-foreground" aria-label="Missing" />}{f.label}{f.hard && <Badge variant="warning">Hard gate</Badge>}</p>
                <p className="text-muted-foreground">{f.outcome}</p>
              </div>
              {!f.ready && <Button size="sm" variant="outline" disabled={ph !== "discovered"} onClick={() => A.establish(f.id)}>Establish</Button>}
            </li>
          ))}
        </ul>
        {ph === "discovered" && (hardLeft > 0 || !profOk) && <p className="text-sm text-warning">{!profOk ? "Confirm a profile and owner for each in-scope repository. " : ""}{hardLeft > 0 ? `${hardLeft} hard gates are open.` : ""}</p>}
      </SetupStep>

      <SetupStep n={7} title="Provision" description="Declarative and versioned: runtime, sandboxes, policy pack, tool allowlist, cost metering. Not yet authorised for work." state={rank >= 2 ? "done" : ph === "discovered" && s.factory.knowledgeReviewed ? "active" : "locked"}>
        {ph === "discovered" && <div><Button disabled={!canProvision} onClick={() => A.provision()}>Provision configuration</Button>{!canProvision && <p className="mt-2 text-sm text-muted-foreground">Locked until profiles are confirmed and hard gates are ready.</p>}</div>}
        {ph === "provisioning" && <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Provisioning…</p>}
        {rank >= 2 && <div className="space-y-1 text-sm"><p>Configuration <span className="font-mono">v{s.factory.configVersion}</span> provisioned.</p><p>Architecture {s.factory.architecture?.name ?? "not recorded in this earlier demo"}</p><p className="text-muted-foreground">{s.factory.knowledgeReviewed ? "Example sources and unknowns reviewed." : "Knowledge review not recorded in this earlier demo."} Capability approval follows commissioning.</p></div>}
      </SetupStep>

      <SetupStep n={8} title="Commission" description="Prove the configured factory can do bounded work safely here. Failures are recorded, and blocked actions are never bypassed." state={rank >= 3 ? "done" : rank >= 2 ? "active" : "locked"}>
        <ol className="flex flex-col gap-1.5">
          {s.scenarios.map((x) => (
            <li key={x.id} className="flex items-start gap-2 rounded-md border p-2.5 text-sm">
              {x.result === "pass" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Passed" /> : x.result === "fail" ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="Failed" /> : x.result === "running" ? <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-label="Running" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label="Not run" />}
              <div className="min-w-0"><p>{x.label}</p>{x.note && <p className="text-muted-foreground">{x.note}</p>}</div>
            </li>
          ))}
        </ol>
        {rank === 2 && !allPass && (
          <div className="flex flex-wrap gap-2">
            {failed && !s.s6Remediated && <Button variant="outline" onClick={() => A.remediate()}>Approve allowlist change (policy v2)</Button>}
            <Button loading={running} onClick={() => A.runCommissioning()}>{failed ? "Re-run failed scenario" : "Run commissioning"}</Button>
          </div>
        )}
        {rank === 2 && allPass && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">Capability grants</p>
            <ul className="flex flex-col gap-2">
              {CAPS.map((c) => {
                const ok = c.offered && eligible(c.needs);
                const p = picks[c.id];
                return (
                  <li key={c.id} className={`grid gap-2 rounded-md border p-3 text-sm md:grid-cols-[minmax(0,1fr)_11rem_auto] md:items-center ${ok ? "" : "border-dashed text-muted-foreground"}`}>
                    <div><p className="font-medium">{c.label}</p><p className="text-xs">{ok ? "Evidence: scenarios " + c.needs.join(", ") + " passed" : c.why ?? "Required scenarios have not passed"}</p></div>
                    <Select aria-label={`${c.label} mode`} disabled={!ok} value={p.mode} onChange={(e) => setPicks({ ...picks, [c.id]: { ...p, mode: e.target.value as Mode } })}>
                      {(Object.keys(MODE_LABEL) as Mode[]).filter((m) => m !== "continuous").map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}</Select>
                    <div className="flex items-center gap-2"><Switch id={`g-${c.id}`} disabled={!ok} checked={ok && p.on} onCheckedChange={(v) => setPicks({ ...picks, [c.id]: { ...p, on: v } })} aria-label={`Grant ${c.label}`} /><Label htmlFor={`g-${c.id}`}>{ok && p.on ? "Grant" : "Off"}</Label></div>
                  </li>
                );
              })}
            </ul>
            <div><Button onClick={() => A.acceptCommissioning(CAPS.filter((c) => c.offered && eligible(c.needs) && picks[c.id].on).map((c) => ({ cap: c.id as CapId, mode: picks[c.id].mode })))}>Accept operating boundaries as accountable owner</Button></div>
          </div>
        )}
        {rank >= 3 && s.record && (
          <Alert variant="success"><AlertTitle>Commissioned: record {s.record.id} (example, unsigned)</AlertTitle>
            <AlertDescription>{s.record.capabilities.length} capabilities approved. Known limitations: {s.record.limitations.join("; ")}. Revalidate: {s.record.revalidate}. <Link className="text-link underline-offset-4 hover:underline" href={returnTo || "/work/new"}>{returnTo ? "Return to your saved draft" : "Create the first work item"}</Link></AlertDescription></Alert>
        )}
      </SetupStep>
    </>
  );
}
