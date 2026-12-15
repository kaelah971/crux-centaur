import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

/**
 * Verify a Centaur webhook delivery against the raw request body.
 * Header format: `Centaur-Signature: t=<unix seconds>,v1=<hex>[,v1=<hex>...]`
 * Signature: lowercase hex HMAC-SHA256 of `<t>.<raw body>` keyed by the whole secret
 * string (including the `whsec_` prefix). Reject when t is more than 300s from now.
 */
export function verifyCentaurSignature(params: {
  header: string | null | undefined;
  rawBody: string | Uint8Array;
  secrets: string[];
  now?: number;
}): boolean {
  const { header, rawBody } = params;
  if (!header) return false;
  const validSecrets = params.secrets.map((s) => s.trim()).filter(Boolean);
  if (validSecrets.length === 0) return false;

  let timestamp: number | null = null;
  const signatures: Buffer[] = [];
  for (const entry of header.split(",")) {
    const trimmed = entry.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq);
    const value = trimmed.slice(eq + 1);
    if (key === "t" && /^\d+$/.test(value)) {
      timestamp = Number(value);
    } else if (key === "v1" && /^[0-9a-fA-F]+$/.test(value)) {
      signatures.push(Buffer.from(value, "hex"));
    }
  }
  if (timestamp === null || !Number.isFinite(timestamp) || signatures.length === 0) return false;

  const nowMs = params.now ?? Date.now();
  if (Math.abs(nowMs / 1000 - timestamp) > TOLERANCE_SECONDS) return false;

  const bodyBuffer = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : Buffer.from(rawBody);

  return validSecrets.some((secret) => {
    const expected = createHmac("sha256", secret)
      .update(`${timestamp}.`)
      .update(bodyBuffer)
      .digest();
    return signatures.some(
      (signature) => signature.length === expected.length && timingSafeEqual(signature, expected),
    );
  });
}
