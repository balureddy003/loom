"use client";
import { AlertTriangle, Ban, Check, CheckCheck, CircleDashed, Eye, Lightbulb, Loader2, ShieldAlert, UserCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EvState, Fact, FactState, TaskState } from "@/lib/wb/types";
import type { FactStatus, KState } from "@/lib/wb/knowledge-data";

/** Status is always icon + words + colour, never colour alone. */
const EV: Record<EvState, { label: string; icon: React.ElementType; cls: string; spin?: boolean }> = {
  "not-evaluated": { label: "Not evaluated", icon: CircleDashed, cls: "text-muted-foreground border-dashed" },
  running: { label: "Running", icon: Loader2, cls: "text-link border-link/40 bg-link/10", spin: true },
  passed: { label: "Passed", icon: Check, cls: "text-success border-success/40 bg-success/10" },
  failed: { label: "Failed", icon: X, cls: "text-destructive border-destructive/40 bg-destructive/10" },
  blocked: { label: "Blocked", icon: Ban, cls: "text-destructive border-destructive/40 bg-destructive/10" },
  "needs-review": { label: "Needs review", icon: AlertTriangle, cls: "text-warning border-warning/40 bg-warning/10" },
  approved: { label: "Approved", icon: CheckCheck, cls: "text-success border-success/40 bg-success/10" },
};

export function StatusPill({ state, className }: { state: EvState; className?: string }) {
  const s = EV[state]; const Icon = s.icon;
  return <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", s.cls, className)}><Icon className={cn("h-3 w-3", s.spin && "animate-spin")} aria-hidden />{s.label}</span>;
}

const TASK: Record<TaskState, { label: string; state: EvState }> = {
  queued: { label: "Queued", state: "not-evaluated" }, running: { label: "Running", state: "running" },
  claimed: { label: "Agent says done", state: "needs-review" }, verified: { label: "Verified by system", state: "passed" },
  failed: { label: "Failed check", state: "failed" }, blocked: { label: "Blocked", state: "blocked" }, cancelled: { label: "Cancelled", state: "blocked" },
};
export function TaskPill({ state }: { state: TaskState }) {
  const t = TASK[state]; const s = EV[t.state]; const Icon = s.icon;
  return <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", s.cls)}><Icon className={cn("h-3 w-3", s.spin && "animate-spin")} aria-hidden />{t.label}</span>;
}

const PROV: Record<FactState, { label: string; icon: React.ElementType; cls: string }> = {
  observed: { label: "Observed", icon: Eye, cls: "text-link" },
  inferred: { label: "Inferred", icon: Lightbulb, cls: "text-warning" },
  confirmed: { label: "User-confirmed", icon: UserCheck, cls: "text-success" },
};
export function Prov({ fact, full }: { fact: Fact; full?: boolean }) {
  const p = PROV[fact.state]; const Icon = p.icon;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-1 text-xs font-medium", p.cls)} title={`${p.label} · ${fact.source} · ${fact.updated} · confidence ${Math.round(fact.confidence * 100)}%`}>
      <Icon className="h-3 w-3" aria-hidden />{p.label}<span className="text-muted-foreground">· {Math.round(fact.confidence * 100)}%</span>
      {full && <span className="basis-full pt-0.5 font-normal text-muted-foreground">{fact.source} · updated {fact.updated}</span>}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h3 className={cn("font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground", className)}>{children}</h3>;
}

export function MockNote({ children }: { children: React.ReactNode }) {
  return <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /><span><b className="font-medium text-foreground">Example data.</b> {children}</span></p>;
}

export function Denied({ reason }: { reason: string }) {
  return <p role="status" className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning"><Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{reason}</p>;
}

export function Empty({ icon: Icon, title, children, action }: { icon: React.ElementType; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      <Icon className="h-6 w-6 text-muted-foreground" aria-hidden />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

const FS: Record<FactStatus, { label: string; cls: string; icon: React.ElementType }> = {
  "source-confirmed": { label: "Source-confirmed", cls: "text-link border-link/40", icon: Eye },
  "independently-verified": { label: "Independently verified", cls: "text-success border-success/40 bg-success/10", icon: CheckCheck },
  "human-confirmed": { label: "Human-confirmed", cls: "text-success border-success/40", icon: UserCheck },
  inferred: { label: "Inferred", cls: "text-warning border-warning/40 border-dashed", icon: Lightbulb },
  unverified: { label: "Unverified", cls: "text-muted-foreground border-dashed", icon: CircleDashed },
  conflicting: { label: "Conflicting", cls: "text-destructive border-destructive/40 bg-destructive/10", icon: X },
  stale: { label: "Stale", cls: "text-warning border-warning/40 bg-warning/10", icon: AlertTriangle },
};
export function FactPill({ s }: { s: FactStatus }) {
  const f = FS[s]; const Icon = f.icon;
  return <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", f.cls)}><Icon className="h-3 w-3" aria-hidden />{f.label}</span>;
}
const KS: Record<KState, string> = { discovered: "text-muted-foreground border-dashed", extracted: "text-muted-foreground border-dashed", draft: "text-warning border-warning/40 border-dashed", "under-review": "text-warning border-warning/40 bg-warning/10", approved: "text-success border-success/40", published: "text-success border-success/40 bg-success/10", superseded: "text-muted-foreground", stale: "text-warning border-warning/40 bg-warning/10", archived: "text-muted-foreground", disputed: "text-destructive border-destructive/40 bg-destructive/10" };
export function KPill({ s }: { s: KState }) { return <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", KS[s])}>{s === "under-review" ? "Under review" : s[0].toUpperCase() + s.slice(1)}</span>; }
