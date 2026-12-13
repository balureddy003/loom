const maxReceiptBytes = 128 * 1024;
export const RECEIPT_FILE_LIMIT = maxReceiptBytes;

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function decode(base64: string) {
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

async function sha256(bytes: BufferSource) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, value => value.toString(16).padStart(2, "0")).join("");
}

export async function verifyPilotReceipt(contents: string, trustedFingerprint: string, packet?: ArrayBuffer) {
  const expected = trustedFingerprint.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new Error("Enter the 64-character signer fingerprint supplied by the pilot coordinator.");
  if (new TextEncoder().encode(contents).byteLength > maxReceiptBytes) throw new Error("The receipt exceeds 128 KiB.");
  let envelope: unknown;
  try { envelope = JSON.parse(contents); }
  catch { throw new Error("Choose a Loom signed receipt JSON file."); }
  if (!object(envelope) || envelope.algorithm !== "Ed25519" || typeof envelope.signature !== "string" ||
      typeof envelope.payload !== "string" || typeof envelope.publicKey !== "string") throw new Error("This is not a Loom Ed25519 receipt.");
  const pem = envelope.publicKey.match(/^-----BEGIN PUBLIC KEY-----\s+([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----\s*$/);
  if (!pem) throw new Error("The receipt’s public key is malformed.");
  const publicKey = decode(pem[1].replace(/\s/g, ""));
  if (await sha256(publicKey) !== expected) throw new Error("The signer does not match the supplied fingerprint.");
  const key = await crypto.subtle.importKey("spki", publicKey, { name: "Ed25519" }, false, ["verify"]);
  if (!await crypto.subtle.verify("Ed25519", key, decode(envelope.signature), new TextEncoder().encode(envelope.payload))) {
    throw new Error("The signature does not match the receipt contents.");
  }
  const payload: unknown = JSON.parse(envelope.payload);
  if (!object(payload) || payload.version !== 1 || typeof payload.order !== "string" ||
      typeof payload.outcome !== "string" || !Array.isArray(payload.criteria) ||
      !payload.criteria.every((criterion): criterion is string => typeof criterion === "string") ||
      !object(payload.receipt) || typeof payload.receipt.reviewer !== "string" ||
      typeof payload.receipt.revision !== "number" || !Number.isSafeInteger(payload.receipt.revision) ||
      typeof payload.receipt.total !== "number" || !Number.isSafeInteger(payload.receipt.total) ||
      typeof payload.receipt.packetDigest !== "string" || !/^[a-f0-9]{64}$/.test(payload.receipt.packetDigest)) {
    throw new Error("This receipt format is not supported.");
  }
  if (packet && await sha256(packet) !== payload.receipt.packetDigest) throw new Error("The selected packet does not match the accepted revision.");
  return { order: payload.order, outcome: payload.outcome, reviewer: payload.receipt.reviewer,
    revision: payload.receipt.revision, total: payload.receipt.total, criteria: payload.criteria,
    packetChecked: packet !== undefined };
}
