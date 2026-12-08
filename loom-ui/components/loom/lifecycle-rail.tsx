import { Check, Circle, CircleDashed } from "lucide-react";
import { cn } from "@/lib/utils";

export type RailState = "done" | "now" | "next" | "blocked";
export interface RailStage { id: string; label: string; state: RailState; today: "real" | "partial" | "none" }

/** The ten stages from the reference design. `today` says how much of each exists in the Loom runtime. */
export function LifecycleRail({ stages }: { stages: RailStage[] }) {
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Factory lifecycle">
      {stages.map((s, i) => (
        <li key={s.id} aria-current={s.state === "now" ? "step" : undefined}
          className={cn("flex min-w-0 flex-col gap-0.5 rounded-md border p-2 text-sm", s.state === "now" && "border-foreground bg-accent", s.today === "none" && s.state !== "now" && "border-dashed")}>
          <span className="flex items-center gap-1.5 font-medium">
            {s.state === "done" ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : s.state === "now" ? <Circle className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
            <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
            <span className="truncate">{s.label}</span>
          </span>
          <span className="text-xs text-muted-foreground">
            {s.state === "done" ? "Done" : s.state === "now" ? "Here now" : s.state === "blocked" ? "Blocked" : "Next"}
            {s.today === "none" ? " · not built today" : s.today === "partial" ? " · partly built" : ""}
          </span>
        </li>
      ))}
    </ol>
  );
}
