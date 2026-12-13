import { EVIDENCE_BASIS, type EvidenceBasis, type EvidenceDisclosure } from "@/lib/evidence-basis";

export function BasisBadge({ basis }: { basis: EvidenceBasis }) {
  return <span data-basis={basis} className="inline-block rounded border px-1.5 py-0.5 text-xs font-medium text-foreground">
    {EVIDENCE_BASIS[basis]}
  </span>;
}

export function EvidenceBasisNote({ basis, detail }: EvidenceDisclosure) {
  return <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b px-4 py-2 text-xs text-muted-foreground">
    <BasisBadge basis={basis} />
    <span>{detail}</span>
  </p>;
}
