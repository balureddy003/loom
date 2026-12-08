"use client";
import { cn } from "@/lib/utils";

interface TabsProps { tabs: { id: string; label: string }[]; value: string; onChange: (id: string) => void; label: string }

/** Minimal controlled tab list. Panels are rendered by the caller with role="tabpanel". */
export function Tabs({ tabs, value, onChange, label }: TabsProps) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap rounded-md border bg-secondary p-0.5">
      {tabs.map((t) => (
        <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={value === t.id} aria-controls={`panel-${t.id}`} type="button" onClick={() => onChange(t.id)}
          className={cn("h-10 rounded-sm px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", value === t.id && "bg-background text-foreground shadow-sm")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
