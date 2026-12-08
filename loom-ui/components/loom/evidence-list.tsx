import { Bot, CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Evidence } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICON = { pass: [CheckCircle2, "text-success", "Passed"], fail: [XCircle, "text-destructive", "Failed"], pending: [Clock, "text-warning", "Pending"] } as const;

/** Independent evidence and agent claims are labelled differently on purpose. */
export function EvidenceList({ items }: { items: Evidence[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">No evidence yet. Evidence is collected independently of the agent once a run finishes.</p>;
  return (
    <ul className="divide-y">
      {items.map((e) => {
        const [Icon, cls, word] = ICON[e.status];
        return (
          <li key={e.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", cls)} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{e.label} <span className="sr-only">{word}</span></p>
              <p className="text-sm text-muted-foreground">{e.detail}</p>
            </div>
            {e.source === "agent-claim"
              ? <Badge variant="warning"><Bot className="h-3 w-3" aria-hidden />Agent claim</Badge>
              : <Badge variant="success"><ShieldCheck className="h-3 w-3" aria-hidden />Independent</Badge>}
          </li>
        );
      })}
    </ul>
  );
}
