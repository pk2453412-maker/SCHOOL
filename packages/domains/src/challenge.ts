import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export interface OwnershipChallenge {
  token: string;
  tokenHash: string;
  recordName: string;
  recordValue: string;
}

export function createOwnershipChallenge(
  hostname: string,
  ttlMinutes = 1440,
): OwnershipChallenge & { expiresInMinutes: number } {
  if (!Number.isInteger(ttlMinutes) || ttlMinutes < 5 || ttlMinutes > 10080) {
    throw new RangeError("Verification challenge TTL must be between 5 minutes and 7 days");
  }
  if (!hostname || hostname.length > 253) throw new TypeError("A valid hostname is required");
  const token = `arclivo-verification=${randomBytes(32).toString("base64url")}`;
  return {
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    recordName: `_arclivo-verify.${hostname}`,
    recordValue: token,
    expiresInMinutes: ttlMinutes,
  };
}

export function verifyOwnershipChallengeToken(
  observedValue: string,
  storedTokenHash: string,
): boolean {
  if (!observedValue || !/^[a-f0-9]{64}$/i.test(storedTokenHash)) return false;
  const observedHash = createHash("sha256").update(observedValue).digest();
  const storedHash = Buffer.from(storedTokenHash, "hex");
  return observedHash.length === storedHash.length && timingSafeEqual(observedHash, storedHash);
}
