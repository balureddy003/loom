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
  const [crit, setCrit] = useState([""]);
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
      <PageHeader title="Draft a change" description="Say what should be different, then add a check that can show whether it worked." />
      <TodayNote level="partial">This saves a local example request. Nothing is connected to a repository, and execution requires factory setup.</TodayNote>
      {block && <Alert variant="warning"><AlertTitle>You can draft this, but it cannot run yet</AlertTitle><AlertDescription>{block} Complete factory setup after saving this draft; Loom will keep your work item here.</AlertDescription></Alert>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Card>
          <CardHeader><CardTitle>What should be different?</CardTitle><CardDescription>Describe the result in everyday language.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5"><Label htmlFor="title">Short name for this change</Label><Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!err.title} placeholder="Limit large customer searches" />{err.title && <p className="text-sm text-destructive">{err.title}</p>}</div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="outcome">Describe what should change</Label><Textarea id="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-invalid={!!err.outcome} placeholder="Customers should be able to find records without loading too many at once." />{err.outcome && <p className="text-sm text-destructive">{err.outcome}</p>}</div>
            <div className="flex flex-col gap-1.5 sm:w-56"><Label htmlFor="risk">Risk</Label><Select id="risk" value={risk} onChange={(e) => setRisk(e.target.value as typeof risk)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>How will you know it worked?</CardTitle><CardDescription>Add at least one check a person or test can pass or fail.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {crit.map((c, i) => (
              <div key={i} className="flex items-center gap-2"><Input aria-label={`Check ${i + 1}`} value={c} aria-invalid={!!err.crit} onChange={(e) => setCrit(crit.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "A search for over 100 records is stopped with a clear message" : "The current customer list still works"} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove criterion ${i + 1}`} disabled={crit.length === 1} onClick={() => setCrit(crit.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button></div>
            ))}
            {err.crit && <p className="text-sm text-destructive">{err.crit}</p>}
            <div><Button type="button" variant="outline" size="sm" onClick={() => setCrit([...crit, ""])}><Plus className="h-4 w-4" aria-hidden />Add another check</Button></div>
          </CardContent>
        </Card>
        <div><Button type="submit" size="lg">Save this draft</Button></div>
      </form>
    </>
  );
}
