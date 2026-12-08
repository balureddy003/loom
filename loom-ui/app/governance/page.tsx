"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AuditTrail } from "@/components/loom/audit-trail";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { CAPS, MODE_LABEL } from "@/lib/seed";
import { useLoom } from "@/lib/store";

const POLICIES = [
  { name: "Network allowlist", rule: "Package registries only, plus approved mirror", v: "v2" },
  { name: "Protected paths", rule: "src/legacy/, infra/, policy files are read-only", v: "v1" },
  { name: "Spend and retries", rule: "Per-work-item ceiling, 3 repair loops, stop at 1.0x ceiling", v: "v1" },
  { name: "Approvals", rule: "Plan, accept and any permission change need a person", v: "v1" },
];

export default function GovernancePage() {
  const { s, A } = useLoom();
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <>
      <PageHeader title="Governance" description="Capabilities, policies, identities and the audit trail. Desired, observed and approved state are kept separate." />
      <TodayNote level="partial">A Cedar policy harness, protected files and a hash-chained audit log exist. Accounts, roles, capability grants and revocation do not; who accepted an order is self-declared.</TodayNote>

      <Card>
        <CardHeader><CardTitle>Capabilities</CardTitle><CardDescription>Granted per capability, scope and mode. Revoking takes effect immediately for new runs.</CardDescription></CardHeader>
        <CardContent className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Capability</th><th className="py-2 pr-3 font-medium">Mode</th><th className="py-2 pr-3 font-medium">Scope</th><th className="py-2 font-medium"><span className="sr-only">Action</span></th></tr></thead>
            <tbody>
              {s.grants.length === 0 && <tr className="border-t"><td colSpan={4} className="py-3 text-muted-foreground">No capabilities granted. Commission the factory first.</td></tr>}
              {s.grants.map((g) => (
                <tr key={g.cap} className="border-t"><td className="py-2 pr-3">{CAPS.find((c) => c.id === g.cap)?.label}</td><td className="py-2 pr-3">{g.revoked ? <Badge variant="destructive">Revoked</Badge> : <Badge variant="success">{MODE_LABEL[g.mode]}</Badge>}</td><td className="py-2 pr-3 text-muted-foreground">{g.scope}</td>
                  <td className="py-2 text-right">{!g.revoked && (confirm === g.cap ? <span className="inline-flex gap-1"><Button size="sm" variant="destructive" onClick={() => { A.revoke(g.cap); setConfirm(null); }}>Confirm revoke</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button></span> : <Button size="sm" variant="outline" onClick={() => setConfirm(g.cap)}>Revoke</Button>)}</td></tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Deploy to production</CardTitle><CardDescription>Desired, observed and approved are three different facts and must not collapse into one status.</CardDescription></CardHeader>
        <CardContent><dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">Desired</dt><dd>Someone may ask for it</dd></div>
          <div className="rounded-md border border-dashed p-3"><dt className="text-xs text-muted-foreground">Observed</dt><dd className="text-muted-foreground">Unknown. No environment is connected.</dd></div>
          <div className="rounded-md border p-3"><dt className="text-xs text-muted-foreground">Approved</dt><dd><Badge variant="destructive">Not granted</Badge> Mandatory gate</dd></div>
        </dl></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Policies</CardTitle><CardDescription>Versioned. A change needs a person.</CardDescription></CardHeader>
        <CardContent><ul className="flex flex-col gap-2 text-sm">{POLICIES.map((p) => <li key={p.name} className="flex flex-wrap items-center justify-between gap-2"><span><b className="font-medium">{p.name}</b> <span className="text-muted-foreground">{p.rule}</span></span><Badge variant="outline">{p.name === "Network allowlist" && !s.s6Remediated ? "v1" : p.v}</Badge></li>)}</ul></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Emergency stop</CardTitle><CardDescription>Stops new runs for the whole factory. Work already accepted is not undone.</CardDescription></CardHeader>
        <CardContent className="flex items-center gap-3"><Switch id="stop" checked={s.factory.stopped} onCheckedChange={(v) => A.setStop(v)} /><Label htmlFor="stop">{s.factory.stopped ? "Stopped" : "Running normally"}</Label></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Audit trail</CardTitle><CardDescription>Who or what did each thing. People, AI agents and the engine have different icons.</CardDescription></CardHeader>
        <CardContent><AuditTrail events={s.audit} /></CardContent>
      </Card>
    </>
  );
}
