import { BadgeCheck, FileQuestion } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Receipt } from "@/lib/types";

export function ReceiptCard({ receipt }: { receipt?: Receipt }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">{receipt ? <BadgeCheck className="h-4 w-4 text-success" aria-hidden /> : <FileQuestion className="h-4 w-4 text-muted-foreground" aria-hidden />}Acceptance receipt</CardTitle>
        <CardDescription>{receipt ? "Record that this outcome passed its acceptance test." : "Issued when you accept the change."}</CardDescription>
      </CardHeader>
      <CardContent>
        {receipt ? (
          <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Receipt</dt><dd className="font-mono">{receipt.id}</dd>
            <dt className="text-muted-foreground">Accepted by</dt><dd>{receipt.acceptedBy}</dd>
            <dt className="text-muted-foreground">Digest</dt><dd className="break-all font-mono text-xs">{receipt.digest}</dd>
            <dt className="text-muted-foreground">Note</dt><dd className="text-muted-foreground">{receipt.note}</dd>
          </dl>
        ) : <p className="text-sm text-muted-foreground">No receipt yet.</p>}
      </CardContent>
    </Card>
  );
}
