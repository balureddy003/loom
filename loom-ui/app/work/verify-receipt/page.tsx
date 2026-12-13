"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/loom/page-header";
import { formatUnits, MAX_PACKET_BYTES } from "@/lib/outcome";
import { RECEIPT_FILE_LIMIT, verifyPilotReceipt } from "@/lib/receipt-verifier";

export default function VerifyReceiptPage() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof verifyPilotReceipt>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("receipt");
    const packet = data.get("packet");
    setBusy(true); setResult(undefined); setError("");
    try {
      if (!(file instanceof File) || !file.size || file.size > RECEIPT_FILE_LIMIT) throw new Error("Choose a signed receipt JSON file up to 128 KiB.");
      if (packet instanceof File && packet.size > MAX_PACKET_BYTES) throw new Error("Choose the accepted packet, up to 32 KiB.");
      setResult(await verifyPilotReceipt(await file.text(), String(data.get("fingerprint")),
        packet instanceof File && packet.name ? await packet.arrayBuffer() : undefined));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The receipt could not be verified.");
    } finally { setBusy(false); }
  }

  return <>
    <PageHeader title="Verify an acceptance receipt" description="Check the pilot signature locally. Use a signer fingerprint obtained separately from the coordinator, and optionally check the accepted packet." />
    <form className="grid max-w-2xl gap-4 rounded-xl border bg-card p-4 sm:p-6" onSubmit={verify}
      onChange={() => { setResult(undefined); setError(""); }}>
      <label className="grid gap-1.5 text-sm">Signed receipt JSON<Input name="receipt" type="file" accept=".json,application/json" required /></label>
      <label className="grid gap-1.5 text-sm">Trusted signer fingerprint<Input name="fingerprint" maxLength={64} required spellCheck={false} /></label>
      <label className="grid gap-1.5 text-sm">Accepted packet (optional)<Input name="packet" type="file" accept=".md,.txt" /></label>
      <div><Button disabled={busy}>{busy ? "Verifying…" : "Verify receipt"}</Button></div>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {result && <section aria-labelledby="receipt-result" className="grid max-w-2xl gap-3 rounded-xl border bg-card p-4">
      <h2 id="receipt-result" className="font-semibold">Verification result</h2>
      <p role="status"><Badge variant="outline">Signature verified</Badge> {result.packetChecked ? "Accepted packet matches." : "Packet comparison was skipped."}</p>
      <p className="break-words">{result.outcome}</p>
      <p>Revision {result.revision} · {result.reviewer} · {formatUnits(result.total)} demo units</p>
      <ul className="list-disc pl-5 text-sm">{result.criteria.map((criterion, i) => <li key={i}>{criterion}</li>)}</ul>
    </section>}
  </>;
}
