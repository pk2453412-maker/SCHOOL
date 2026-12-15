import net from "node:net";

const BLOCKED_EXACT_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
]);

const ALLOWED_PORTS = new Set(["", "80", "443"]);

export function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
}

export function isPublicIpv4(ip: string): boolean {
  const octets = parseIpv4Octets(ip);
  if (!octets) return false;
  const [a, b] = octets;

  // 0.0.0.0/8 ("This network")
  if (a === 0) return false;
  // 10.0.0.0/8 (RFC 1918 private)
  if (a === 10) return false;
  // 100.64.0.0/10 (Carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return false;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return false;
  // 169.254.0.0/16 (Link-local + cloud IMDS)
  if (a === 169 && b === 254) return false;
  // 172.16.0.0/12 (RFC 1918 private)
  if (a === 172 && b >= 16 && b <= 31) return false;
  // 192.0.0.0/24 & 192.0.2.0/24
  if (a === 192 && b === 0) return false;
  // 192.168.0.0/16 (RFC 1918 private)
  if (a === 192 && b === 168) return false;
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return false;
  // 198.51.100.0/24 & 203.0.113.0/24 (TEST-NET docs)
  if (a === 198 && b === 51 && octets[2] === 100) return false;
  if (a === 203 && b === 0 && octets[2] === 113) return false;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / broadcast)
  if (a >= 224) return false;

  return true;
}

export function isPublicIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase().split("%")[0] ?? "";
  if (!normalized) return false;

  if (normalized === "::" || normalized === "::1") return false;

  // Embedded IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (normalized.startsWith("::ffff:")) {
    const tail = normalized.slice("::ffff:".length);
    if (tail.includes(".")) {
      return isPublicIpv4(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0]!, 16);
      const lo = Number.parseInt(hexParts[1]!, 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPublicIpv4(ipv4);
      }
    }
    return false;
  }

  const firstGroup = normalized.split(":")[0] ?? "";
  if (firstGroup) {
    const val = Number.parseInt(firstGroup, 16);
    if (!Number.isNaN(val)) {
      // fc00::/7 Unique local address (fc00..fdff, includes fd00:ec2::254 AWS metadata)
      if ((val & 0xfe00) === 0xfc00) return false;
      // fe80::/10 Link-local
      if ((val & 0xffc0) === 0xfe80) return false;
      // fec0::/10 Site-local deprecated
      if ((val & 0xffc0) === 0xfec0) return false;
      // ff00::/8 Multicast
      if ((val & 0xff00) === 0xff00) return false;
    }
  }

  // 2001:db8::/32 documentation range
  if (normalized.startsWith("2001:db8:")) return false;

  return true;
}

export function isPublicIpAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPublicIpv4(ip);
  if (family === 6) return isPublicIpv6(ip);
  return false;
}

export type PublicUrlValidationResult =
  | { valid: true; normalizedUrl: URL }
  | { valid: false; reason: string };

export function validateAuditTargetUrl(rawUrl: string): PublicUrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    return { valid: false, reason: "Enter a valid public HTTP or HTTPS school website URL." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: "Malformed URL syntax." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      reason: `Unsupported URL protocol "${parsed.protocol}". Only http:// and https:// are permitted.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      reason: "URLs containing embedded usernames or credentials are blocked.",
    };
  }

  if (!ALLOWED_PORTS.has(parsed.port)) {
    return {
      valid: false,
      reason: `Non-standard port "${parsed.port}" is blocked. Only ports 80 and 443 are permitted.`,
    };
  }

  const hostLower = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!hostLower) {
    return { valid: false, reason: "Missing target hostname." };
  }

  if (
    BLOCKED_EXACT_HOSTNAMES.has(hostLower) ||
    hostLower.endsWith(".local") ||
    hostLower.endsWith(".internal") ||
    hostLower.endsWith(".localhost") ||
    hostLower.endsWith(".arpa")
  ) {
    return {
      valid: false,
      reason: `Target host "${hostLower}" resolves to a reserved or internal destination and is blocked.`,
    };
  }

  const strippedIpv6 = hostLower.startsWith("[") && hostLower.endsWith("]")
    ? hostLower.slice(1, -1)
    : hostLower;
  const ipFamily = net.isIP(strippedIpv6);
  if (ipFamily !== 0 && !isPublicIpAddress(strippedIpv6)) {
    return {
      valid: false,
      reason: "Direct private, loopback, link-local, or cloud metadata IP targets are blocked.",
    };
  }

  if (ipFamily === 0 && !hostLower.includes(".")) {
    return {
      valid: false,
      reason: "Single-label internal hostnames are blocked; supply a public domain name.",
    };
  }

  return { valid: true, normalizedUrl: parsed };
}
