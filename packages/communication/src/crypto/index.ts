import crypto from "node:crypto";
import net from "node:net";

const SECRET_PREFIX = "v1:";

function deriveAesKey(rawSecret: string): Buffer {
  return crypto.createHash("sha256").update(rawSecret, "utf8").digest();
}

export function resolveCommunicationEncryptionSecret(explicitKey?: string): string {
  const candidate =
    explicitKey?.trim() ||
    process.env.COMMUNICATION_ENCRYPTION_KEY?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    "";
  if (candidate.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "COMMUNICATION_ENCRYPTION_KEY (or AUTH_SECRET) must be at least 16 characters in production.",
      );
    }
    return "arclivo-dev-communication-encryption-key-v1";
  }
  return candidate;
}

export function encryptCommunicationSecret(plaintext: string, explicitKey?: string): string {
  const secret = resolveCommunicationEncryptionSecret(explicitKey);
  const key = deriveAesKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${SECRET_PREFIX}${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptCommunicationSecret(ciphertext: string, explicitKey?: string): string {
  if (!ciphertext.startsWith(SECRET_PREFIX)) {
    throw new Error("Unsupported encrypted credential format");
  }
  const rest = ciphertext.slice(SECRET_PREFIX.length);
  const parts = rest.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted communication credential");
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  if (!ivHex || !authTagHex || !encryptedHex) {
    throw new Error("Incomplete encrypted communication credential");
  }
  const secret = resolveCommunicationEncryptionSecret(explicitKey);
  const key = deriveAesKey(secret);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskSecretValue(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (trimmed.length <= 4) {
    return "****";
  }
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 1)}****${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 3)}****${trimmed.slice(-4)}`;
}

export function computeWebhookHmacSha256(rawBody: string, secret: string): string {
  const digest = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return `sha256=${digest}`;
}

export function verifyWebhookHmacSha256(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) {
    return false;
  }
  const expected = computeWebhookHmacSha256(rawBody, secret);
  const normalizedIncoming = signatureHeader.trim();
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(normalizedIncoming, "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

const PRIVATE_HOST_NAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "metadata.google.internal",
  "169.254.169.254",
]);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = ip.split(".").map((n) => Number(n));
  if (octets.length !== 4 || octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) {
    return true;
  }
  const [a, b] = octets as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) {
    const mappedV4 = lower.slice("::ffff:".length);
    if (net.isIPv4(mappedV4)) {
      return isPrivateOrReservedIpv4(mappedV4);
    }
  }
  return false;
}

export function assertSafeOutboundHost(
  hostOrUrl: string,
  options?: { allowHttpLocalDev?: boolean; allowedHostAllowlist?: string[] },
): string {
  let hostname = hostOrUrl.trim().toLowerCase();
  if (hostname.includes("://")) {
    const parsed = new URL(hostOrUrl);
    if (parsed.protocol !== "https:" && !options?.allowHttpLocalDev) {
      throw new Error(`Unsafe outbound protocol "${parsed.protocol}"; HTTPS is required.`);
    }
    hostname = parsed.hostname.toLowerCase();
  }
  hostname = hostname.replace(/^\[|\]$/g, "");
  if (!hostname) {
    throw new Error("Outbound host cannot be empty");
  }
  if (options?.allowedHostAllowlist && options.allowedHostAllowlist.length > 0) {
    const allowed = options.allowedHostAllowlist.map((h) => h.toLowerCase());
    const matches = allowed.some(
      (entry) => hostname === entry || hostname.endsWith(`.${entry}`),
    );
    if (!matches) {
      throw new Error(`Outbound host "${hostname}" is not in the provider allowlist.`);
    }
  }
  if (!options?.allowHttpLocalDev) {
    if (PRIVATE_HOST_NAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
      throw new Error(`SSRF protection blocked private/internal host "${hostname}".`);
    }
    const ipType = net.isIP(hostname);
    if (ipType === 4 && isPrivateOrReservedIpv4(hostname)) {
      throw new Error(`SSRF protection blocked private IPv4 address "${hostname}".`);
    }
    if (ipType === 6 && isPrivateOrReservedIpv6(hostname)) {
      throw new Error(`SSRF protection blocked private IPv6 address "${hostname}".`);
    }
  }
  return hostname;
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}
