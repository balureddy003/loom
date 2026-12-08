import { Badge } from "@/components/ui/badge";
import type { Today } from "@/lib/types";

const COPY: Record<Today, { label: string; variant: "success" | "warning" | "dashed" }> = {
  real: { label: "Real today", variant: "success" },
  partial: { label: "Partly real", variant: "warning" },
  none: { label: "Not built", variant: "dashed" },
};

/** Says how much of this screen exists in the Loom runtime. Never omit it on a screen. */
export function TodayNote({ level, children }: { level: Today; children: React.ReactNode }) {
  const c = COPY[level];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <Badge variant={c.variant}>{c.label}</Badge>
      <span>{children}</span>
    </div>
  );
}
