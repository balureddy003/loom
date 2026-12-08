"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { canExecute, useLoom } from "@/lib/store";

export default function NewWorkPage() {
  const { s, A } = useLoom();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [outcome, setOutcome] = useState("");
  const [crit, setCrit] = useState(["", ""]);
  const [risk, setRisk] = useState<"low" | "medium" | "high">("low");
  const [err, setErr] = useState<{ title?: string; outcome?: string; crit?: string }>({});
  const block = canExecute(s);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const x: typeof err = {};
    if (title.trim().length < 6) x.title = "Give the change a short name, at least 6 characters.";
    if (outcome.trim().length < 20) x.outcome = "Describe the outcome in a full sentence.";
    if (crit.every((c) => c.trim() === "")) x.crit = "Add at least one acceptance criterion. Without one nothing can be accepted.";
    setErr(x);
    if (Object.keys(x).length) return;
    const id = A.createWork({ title: title.trim(), outcome: outcome.trim(), criteria: crit.filter((c) => c.trim()), risk });
    router.push(`/work/${id}`);
  }

  return (
    <>
      <PageHeader title="New work item" description="State the outcome and how it will be checked. The factory then resolves context, maps impact, asks about unknowns and proposes a plan." />
      <TodayNote level="partial">An Outcome Order is a YAML file or a GitHub issue today. Clarifying questions and impact mapping are design only.</TodayNote>
      {block && <Alert variant="warning"><AlertTitle>You can draft this, but it cannot run yet</AlertTitle><AlertDescription>{block} <button type="button" className="text-link underline-offset-4 hover:underline" onClick={() => router.push("/factory/setup")}>Go to setup</button></AlertDescription></Alert>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Card>
          <CardHeader><CardTitle>Outcome</CardTitle><CardDescription>What should be true when this is done?</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5"><Label htmlFor="title">Name</Label><Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!err.title} placeholder="Add customer preference API" />{err.title && <p className="text-sm text-destructive">{err.title}</p>}</div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="outcome">Outcome</Label><Textarea id="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-invalid={!!err.outcome} placeholder="A signed-in customer can read and update their notification preferences, and the web settings page shows them." />{err.outcome && <p className="text-sm text-destructive">{err.outcome}</p>}</div>
            <div className="flex flex-col gap-1.5 sm:w-56"><Label htmlFor="risk">Risk</Label><Select id="risk" value={risk} onChange={(e) => setRisk(e.target.value as typeof risk)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Acceptance criteria</CardTitle><CardDescription>Each must be something a gate or reviewer can pass or fail.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {crit.map((c, i) => (
              <div key={i} className="flex items-center gap-2"><Input aria-label={`Criterion ${i + 1}`} value={c} aria-invalid={!!err.crit} onChange={(e) => setCrit(crit.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "PUT /preferences rejects unknown channels with 400" : "Existing event consumers keep working"} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove criterion ${i + 1}`} disabled={crit.length === 1} onClick={() => setCrit(crit.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button></div>
            ))}
            {err.crit && <p className="text-sm text-destructive">{err.crit}</p>}
            <div><Button type="button" variant="outline" size="sm" onClick={() => setCrit([...crit, ""])}><Plus className="h-4 w-4" aria-hidden />Add a criterion</Button></div>
          </CardContent>
        </Card>
        <div><Button type="submit" size="lg">Create work item</Button></div>
      </form>
    </>
  );
}
