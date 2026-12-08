import { Badge } from "@/components/ui/badge";
import type { WorkStage } from "@/lib/types";

const M: Record<WorkStage, { label: string; variant: "outline" | "info" | "warning" | "success" | "destructive" }> = {
  intake: { label: "Intake", variant: "outline" }, planned: { label: "Plan needs approval", variant: "warning" }, approved: { label: "Ready to run", variant: "info" },
  executing: { label: "Running", variant: "info" }, "verification-failed": { label: "Verification failed", variant: "destructive" }, "in-review": { label: "Ready for review", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" }, declined: { label: "Changes requested", variant: "destructive" },
};
export function WorkStageBadge({ stage }: { stage: WorkStage }) {
  const m = M[stage];
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
