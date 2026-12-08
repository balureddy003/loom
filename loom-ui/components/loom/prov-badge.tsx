import { Badge } from "@/components/ui/badge";
import type { Prov } from "@/lib/types";

const P: Record<Prov, { label: string; variant: "secondary" | "info" | "warning" | "success"; hint: string }> = {
  observed: { label: "Observed", variant: "secondary", hint: "Detected directly from files, tools or runtime data" },
  inferred: { label: "Inferred", variant: "warning", hint: "Likely, but not proven" },
  declared: { label: "Declared", variant: "info", hint: "Supplied by a person or system owner" },
  verified: { label: "Verified", variant: "success", hint: "Confirmed by a repeatable test or an accountable reviewer" },
};

export function ProvBadge({ prov }: { prov: Prov }) {
  const p = P[prov];
  return <Badge variant={p.variant} title={p.hint}>{p.label}</Badge>;
}
