import { createHmac, timingSafeEqual } from "node:crypto";

function matchesSha256Hex(expected: Buffer, received: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(received)) return false;
  const receivedBytes = Buffer.from(received, "hex");
  return receivedBytes.length === expected.length && timingSafeEqual(expected, receivedBytes);
}

export function verifyRazorpayCheckoutSignature(input: {
  serverOrderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!input.serverOrderId || !input.paymentId || !input.keySecret) return false;
  const expected = createHmac("sha256", input.keySecret)
    .update(`${input.serverOrderId}|${input.paymentId}`)
    .digest();
  return matchesSha256Hex(expected, input.signature);
}

export function verifyRazorpayWebhookSignature(input: {
  rawBody: string | Uint8Array;
  signature: string;
  webhookSecret: string;
}): boolean {
  if (!input.webhookSecret) return false;
  const expected = createHmac("sha256", input.webhookSecret)
    .update(input.rawBody)
    .digest();
  return matchesSha256Hex(expected, input.signature);
}
