"use client";
import { useState } from "react";
import { Check, FileCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DIFF } from "@/lib/wb/data";
import { useWb } from "@/lib/wb/store";
import { Denied, Empty, MockNote } from "./atoms";

export function CodeView() {
  const { dom, rt, act, can } = useWb();
  const [open, setOpen] = useState(DIFF[0].path);
  const review = can("code.review");
  if (!["executed", "verifying", "verified", "delivered"].includes(dom.stage) && rt.status !== "blocked")
    return <Empty icon={FileCode} title="No changes to inspect" action={<Button size="sm" variant="outline" onClick={() => act.setView("plan")}>Open plan</Button>}>Code changes appear here once agents have written them.</Empty>;
  const f = DIFF.find((d) => d.path === open) ?? DIFF[0];
  const done = dom.reviewed.includes(f.path);
  return (
    <div className="grid h-full min-h-0 md:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label="Changed files" className="border-b p-3 md:border-b-0 md:border-r">
        <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Changed files · {dom.reviewed.length}/3 reviewed</p>
        <ul className="space-y-1">{DIFF.map((d) => (
          <li key={d.path}><button onClick={() => setOpen(d.path)} aria-current={d.path === f.path} className={cn("flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent", d.path === f.path && "bg-accent")}>
            {dom.reviewed.includes(d.path) ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-label="reviewed" /> : <FileCode className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="not reviewed" />}
            <span className="min-w-0 break-all font-mono text-xs">{d.path}<span className="block text-muted-foreground"><span className="text-success">+{d.added}</span> <span className="text-destructive">−{d.removed}</span></span></span></button></li>))}</ul>
      </nav>
      <div className="min-w-0 overflow-auto p-4 md:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="break-all font-mono text-sm font-medium">{f.path}</h2>
          <Button size="sm" className="ml-auto" variant={done ? "outline" : "default"} disabled={!review.allow || done} onClick={() => act.reviewFile(f.path)}>{done ? "Reviewed" : "Mark as reviewed"}</Button></div>
        {!review.allow && <Denied reason={review.reason} />}
        <p className="mb-3 text-sm text-muted-foreground">Agent note: {f.note} <span className="text-warning">(a claim, not a check)</span></p>
        <pre className="overflow-x-auto rounded-md border bg-card font-mono text-xs leading-6" aria-label={`Diff of ${f.path}`}>
          {f.lines.map((l, i) => (
            <div key={i} className={cn("flex px-3", l.t === "add" && "bg-success/10", l.t === "del" && "bg-destructive/10")}>
              <span className="w-5 shrink-0 select-none text-muted-foreground" aria-label={l.t === "add" ? "added" : l.t === "del" ? "removed" : "unchanged"}>{l.t === "add" ? "+" : l.t === "del" ? "−" : " "}</span><code className="whitespace-pre">{l.text}</code></div>))}
        </pre>
        <div className="mt-3"><MockNote>This diff is a fixed example. Reviewing every file is what turns the human-review gate green.</MockNote></div>
      </div>
    </div>
  );
}
