import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export interface QrChallengePayload {
  schoolId: string;
  branchId: string;
  sessionId: string;
  targetKind: "EMPLOYEE" | "STUDENT_DAILY" | "STUDENT_PERIOD";
  expUnix: number;
  nonce: string;
}

const DEV_EPHEMERAL_SECRET = randomBytes(32).toString("hex");

function getQrSigningSecret(explicitSecret?: string): string {
  const secret = explicitSecret ?? process.env.ATTENDANCE_QR_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ATTENDANCE_QR_SECRET is required in production.");
  }
  return DEV_EPHEMERAL_SECRET;
}

export function hashQrNonce(nonce: string): string {
  return createHash("sha256").update(nonce).digest("hex");
}

/**
 * Generates an expiring signed QR challenge without embedding passwords, PII, or auth session tokens.
 */
export function createSignedQrChallenge(params: {
  schoolId: string;
  branchId: string;
  sessionId: string;
  targetKind: "EMPLOYEE" | "STUDENT_DAILY" | "STUDENT_PERIOD";
  ttlSeconds: number;
  signingSecret?: string;
}): { token: string; nonceHash: string; expiresAt: Date } {
  const nonce = randomBytes(16).toString("hex");
  const expUnix = Math.floor(Date.now() / 1000) + params.ttlSeconds;
  const payload: QrChallengePayload = {
    schoolId: params.schoolId,
    branchId: params.branchId,
    sessionId: params.sessionId,
    targetKind: params.targetKind,
    expUnix,
    nonce,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getQrSigningSecret(params.signingSecret))
    .update(encoded)
    .digest("base64url");
  return {
    token: `${encoded}.${sig}`,
    nonceHash: hashQrNonce(nonce),
    expiresAt: new Date(expUnix * 1000),
  };
}

export function verifySignedQrChallenge(params: {
  token: string;
  expectedSchoolId: string;
  signingSecret?: string;
  nowUnix?: number;
}): { valid: true; payload: QrChallengePayload; nonceHash: string } | { valid: false; reason: string } {
  const parts = params.token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Malformed QR challenge token." };
  }
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { valid: false, reason: "Incomplete QR challenge token." };

  const expectedSig = createHmac("sha256", getQrSigningSecret(params.signingSecret))
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "Invalid QR signature." };
  }

  let parsed: QrChallengePayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as QrChallengePayload;
  } catch {
    return { valid: false, reason: "Corrupted QR payload." };
  }

  if (parsed.schoolId !== params.expectedSchoolId) {
    return { valid: false, reason: "QR challenge belongs to a different school tenant." };
  }
  const now = params.nowUnix ?? Math.floor(Date.now() / 1000);
  if (parsed.expUnix <= now) {
    return { valid: false, reason: "QR challenge expired." };
  }
  return {
    valid: true,
    payload: parsed,
    nonceHash: hashQrNonce(parsed.nonce),
  };
}
