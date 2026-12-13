import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "v1";

function deriveKey(secret = process.env.FINANCE_ENCRYPTION_KEY ?? process.env.HRMS_BANK_ENCRYPTION_KEY ?? process.env.AUTH_SECRET ?? "arclivo-dev-finance-key-material"): Buffer {
  return createHash("sha256").update(secret).digest();
}

export function encryptSensitiveFinancialField(plaintext: string): string {
  const key = deriveKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSensitiveFinancialField(envelope: string): string {
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Invalid encrypted financial field envelope");
  }
  const [, ivHex, tagHex, cipherHex] = parts;
  const key = deriveKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex!, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex!, "hex"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(cipherHex!, "hex")), decipher.final()]);
  return decrypted.toString("utf8");
}

export function extractLast4Digits(raw: string): string {
  const digits = raw.replace(/\s+/g, "");
  return digits.slice(-4).padStart(Math.min(4, digits.length), "0");
}

export function maskAccountNumber(last4: string): string {
  return `•••• ${last4.slice(-4)}`;
}
