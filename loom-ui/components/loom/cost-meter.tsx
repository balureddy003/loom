import { BasisBadge } from "./evidence-basis";
import { Progress } from "@/components/ui/progress";

interface CostMeterProps { spent: number; reserved: number; ceiling: number }

/** Agent spend against the work item's ceiling. Reserved is set aside before a run starts. */
export function CostMeter({ spent, reserved, ceiling }: CostMeterProps) {
  const used = spent + reserved;
  const pct = (n: number) => (n / ceiling) * 100;
  const over = used >= ceiling;
  const hot = used / ceiling >= 0.8;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Progress label={`Agent spend: ${spent.toFixed(1)} spent and ${reserved.toFixed(1)} reserved of ${ceiling.toFixed(1)} units`}
        segments={[{ value: pct(spent), className: over ? "bg-destructive" : hot ? "bg-warning" : "bg-primary" }, { value: pct(reserved), className: "bg-muted-foreground/40" }]} />
      <p className="font-mono text-xs tabular-nums text-muted-foreground">
        {spent.toFixed(1)}{reserved > 0 && <span> + {reserved.toFixed(1)} reserved</span>}<span> of {ceiling.toFixed(1)} units</span> <BasisBadge basis="scripted" />
      </p>
    </div>
  );
}
