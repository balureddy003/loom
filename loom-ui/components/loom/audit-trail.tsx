import { Bot, Cog, User } from "lucide-react";
import type { AuditEvent } from "@/lib/types";

const KIND = { human: User, agent: Bot, engine: Cog } as const;
const NAME = { human: "Person", agent: "AI agent", engine: "Engine" } as const;

/** Every event with who did it. People and AI agents have different icons and are never mixed up. */
export function AuditTrail({ events }: { events: AuditEvent[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {events.map((e) => {
        const Icon = KIND[e.kind];
        return (
          <li key={e.n} className="grid grid-cols-[2rem_1.25rem_minmax(0,1fr)] items-start gap-2 text-sm">
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{String(e.n).padStart(2, "0")}</span>
            <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" aria-label={NAME[e.kind]} />
            <p className="min-w-0"><span className="font-medium">{e.actor}</span> {e.text}</p>
          </li>
        );
      })}
    </ol>
  );
}
