"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readHandoff, TRANSFER_LIMIT } from "@/lib/outcome-transfer";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/loom/empty-state";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { WorkStageBadge } from "@/components/loom/work-stage-badge";
import { ACTORS, ownerRole, STATUS_LABEL } from "@/lib/outcome";
import { useLoom } from "@/lib/store";

export default function WorkPage() {
  const { s, hydrated, A, storageWarning } = useLoom();
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function importHandoff(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setError("");
    setLoading(true);
    try {
      if (file.size > TRANSFER_LIMIT) throw new Error("The handoff exceeds the 400 KiB limit.");
      const order = await readHandoff(await file.text());
      router.push(`/work/${A.importOutcome(order)}`);
    } catch (cause) {
      setError(cause instanceof SyntaxError ? "Choose a Loom handoff JSON file." : cause instanceof Error ? cause.message : "The handoff could not be opened.");
    } finally { setLoading(false); }
  }
  const pending = s.work.flatMap(w => {
    const order = w.outcomeOrder;
    const actor = order && ownerRole(order.status);
    return order && actor ? [{ order, actor }] : [];
  });
  return (
    <>
      <PageHeader title="Work" description="Requested outcomes. Each has acceptance criteria, a plan, a cost ceiling for agent spend, and evidence." actions={<div className="flex flex-wrap gap-2"><Button asChild><Link href="/work/templates">Create from a template</Link></Button><Button asChild variant="outline"><Link href="/work/new">Draft a software change</Link></Button><Button asChild variant="outline"><Link href="/work/pilot">Shared pilot</Link></Button></div>} />
      <div className="space-y-2">
        <label className="grid max-w-sm gap-1 text-sm">Import handoff
          <input type="file" accept=".json,application/json" disabled={!hydrated || loading} aria-describedby={error ? "handoff-help handoff-error" : "handoff-help"} onChange={importHandoff} />
        </label>
        <p id="handoff-help" className="text-xs text-muted-foreground">Offline handoffs are unsigned. Loom checks packet checksums and history consistency. An edit with a recomputed checksum can still import.</p>
        {loading && <p role="status">Checking handoff…</p>}
        {error && <p id="handoff-error" role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
      </div>
      {storageWarning && <p role="alert" className="text-sm text-warning">{storageWarning}</p>}
      <Link href="/work/verify-receipt" className="w-fit text-sm underline">Verify a signed receipt</Link>
      <TodayNote level="partial">A work item maps to Loom&apos;s Outcome Order, which already has an outcome, acceptance test, cost ceiling and receipt as files. Planning with impact analysis is design only.</TodayNote>
      {pending.length > 0 && <section aria-labelledby="inbox-title" className="grid gap-2 rounded-xl border bg-card p-4">
        <h2 id="inbox-title" className="font-semibold">Needs a decision</h2>
        <ul className="grid gap-2">{pending.map(({ order, actor }) => <li key={order.id}>
          <Link className="block break-words rounded-md p-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" href={`/workbench?change=${order.id}&view=outcome-order`}>
            <strong>{order.title}</strong><span className="block text-sm text-muted-foreground">{STATUS_LABEL[order.status]} · {ACTORS[actor]}</span>
          </Link>
        </li>)}</ul>
      </section>}
      {!hydrated ? <p role="status">Restoring orders…</p> : s.work.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No work items yet" action={<Button asChild><Link href="/work/new">Create the first one</Link></Button>}>A small, well-defined change is the right first item. It only runs once the factory is commissioned with the capability to modify source.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {s.work.map((w) => (
            <li key={w.id}><Link href={`/work/${w.id}`} className="grid items-center gap-2 rounded-xl border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[4rem_minmax(0,1fr)_auto]">
              <span className="font-mono text-sm text-muted-foreground">#{w.id}</span><span className="min-w-0 truncate font-medium">{w.title}</span>{w.outcomeOrder ? <span className="text-sm">{STATUS_LABEL[w.outcomeOrder.status]}</span> : <WorkStageBadge stage={w.stage} />}</Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
