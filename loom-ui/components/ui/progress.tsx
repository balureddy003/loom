import { cn } from "@/lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Segments as percentages of the whole (0 to 100), rendered left to right. */
  segments: { value: number; className: string }[];
  label: string;
}

export function Progress({ segments, label, className, ...props }: ProgressProps) {
  const total = Math.min(100, segments.reduce((n, s) => n + s.value, 0));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(total)} className={cn("flex h-2 w-full overflow-hidden rounded-full bg-secondary", className)} {...props}>
      {segments.map((s, i) => <div key={i} className={cn("h-full transition-all", s.className)} style={{ width: `${Math.max(0, s.value)}%` }} />)}
    </div>
  );
}
