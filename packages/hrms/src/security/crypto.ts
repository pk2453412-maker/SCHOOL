import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const DEV_FALLBACK_KEY_MATERIAL = "arclivo-hrms-dev-only-key-do-not-use-in-production";

function resolveEncryptionKey(): Buffer {
  const configured = process.env.HRMS_ENCRYPTION_KEY ?? process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.trim().length < 16 || configured.includes("change-this")) {
      throw new Error(
        "HRMS_ENCRYPTION_KEY (or strong AUTH_SECRET) must be configured in production for employee bank encryption.",
      );
    }
  }
  const seed = configured && configured.trim().length >= 16 ? configured.trim() : DEV_FALLBACK_KEY_MATERIAL;
  return createHash("sha256").update(seed, "utf8").digest();
}

export function extractLast4Digits(rawValue: string): string {
  const cleaned = rawValue.replace(/\s+/g, "").toUpperCase();
  return cleaned.slice(-4);
}

export function maskBankAccountNumber(last4: string): string {
  const clean = last4.trim().slice(-4);
  return clean ? `•••• ${clean}` : "••••";
}

/**
 * Encrypts sensitive employee banking identifiers using AES-256-GCM authenticated encryption.
 * Returns versioned envelope "v1:<ivHex>:<authTagHex>:<cipherHex>".
 */
export function encryptSensitiveBankField(plaintext: string): string {
  const normalized = plaintext.trim();
  if (!normalized) {
    throw new Error("Sensitive banking field cannot be empty.");
  }
  const key = resolveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSensitiveBankField(envelope: string): string {
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted banking envelope format.");
  }
  const iv = Buffer.from(parts[1]!, "hex");
  const authTag = Buffer.from(parts[2]!, "hex");
  const payload = Buffer.from(parts[3]!, "hex");
  const key = resolveEncryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(payload), decipher.final()]).toString("utf8");
}
