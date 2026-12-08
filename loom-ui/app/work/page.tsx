"use client";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/loom/empty-state";
import { PageHeader } from "@/components/loom/page-header";
import { TodayNote } from "@/components/loom/today-note";
import { WorkStageBadge } from "@/components/loom/work-stage-badge";
import { useLoom } from "@/lib/store";

export default function WorkPage() {
  const { s } = useLoom();
  return (
    <>
      <PageHeader title="Work" description="Requested outcomes. Each has acceptance criteria, a plan, a cost ceiling for agent spend, and evidence." actions={<Button asChild><Link href="/work/new">New work item</Link></Button>} />
      <TodayNote level="partial">A work item maps to Loom&apos;s Outcome Order, which already has an outcome, acceptance test, cost ceiling and receipt as files. Planning with impact analysis is design only.</TodayNote>
      {s.work.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No work items yet" action={<Button asChild><Link href="/work/new">Create the first one</Link></Button>}>A small, well-defined change is the right first item. It only runs once the factory is commissioned with the capability to modify source.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {s.work.map((w) => (
            <li key={w.id}><Link href={`/work/${w.id}`} className="grid items-center gap-2 rounded-xl border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[4rem_minmax(0,1fr)_auto]">
              <span className="font-mono text-sm text-muted-foreground">#{w.id}</span><span className="min-w-0 truncate font-medium">{w.title}</span><WorkStageBadge stage={w.stage} /></Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
