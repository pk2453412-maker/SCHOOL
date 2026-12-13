import { createHash, randomBytes } from "node:crypto";

export function buildSubmissionIdempotencyKey(
  schoolId: string,
  formKey: string,
  payload: Record<string, unknown>,
): string {
  const stable = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(`${schoolId}:${formKey}:${stable}`).digest("hex");
}

export function hashTrackingToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function generateApplicationTrackingToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(24).toString("base64url");
  const tokenHash = hashTrackingToken(rawToken);
  return { rawToken, tokenHash };
}
