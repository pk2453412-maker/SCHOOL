import { lookup, resolveCname, resolveTxt } from "node:dns/promises";
import { isIP } from "node:net";

export type DnsDiagnostic =
  | "MISSING_RECORD"
  | "MISMATCH"
  | "PROPAGATION_PENDING"
  | "DNS_TEMPORARY_FAILURE"
  | "CONFLICT"
  | "SAFE";

export function isPublicRoutableAddress(address: string): boolean {
  if (isIP(address) === 0) return false;
  if (address === "::1" || address.toLowerCase().startsWith("fe80:") || address.toLowerCase().startsWith("fc") || address.toLowerCase().startsWith("fd")) return false;
  if (address === "127.0.0.1" || address.startsWith("10.") || address.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(address)) return false;
  if (address.startsWith("169.254.") || address.startsWith("0.") || address.startsWith("100.64.") || address.startsWith("224.") || address.startsWith("240.")) return false;
  if (address === "::" || address.startsWith("::ffff:127.") || address.startsWith("::ffff:10.") || address.startsWith("::ffff:192.168.")) return false;
  return true;
}

export async function resolveApprovedARecords(hostname: string, approvedIpv4: readonly string[]): Promise<{
  status: DnsDiagnostic;
  observed: string[];
}> {
  if (!approvedIpv4.every(isPublicRoutableAddress)) throw new Error("Approved routing addresses are invalid");
  try {
    const result = await lookup(hostname, { all: true, verbatim: true });
    const ipv4 = result.filter((entry) => isIP(entry.address) === 4).map((entry) => entry.address);
    if (ipv4.length === 0) return { status: "MISSING_RECORD", observed: [] };
    if (ipv4.some((address) => !isPublicRoutableAddress(address))) return { status: "CONFLICT", observed: ipv4 };
    const configured = approvedIpv4.every((address) => ipv4.includes(address));
    return {
      status: configured ? "SAFE" : "MISMATCH",
      observed: ipv4,
    };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "ENOTFOUND") return { status: "MISSING_RECORD", observed: [] };
    if (code === "EAI_AGAIN" || code === "ETIMEOUT") return { status: "DNS_TEMPORARY_FAILURE", observed: [] };
    return { status: "DNS_TEMPORARY_FAILURE", observed: [] };
  }
}

export async function resolveOwnershipTxt(hostname: string, expectedHash?: string): Promise<{
  status: DnsDiagnostic;
  observed: string[];
}> {
  try {
    const records = await resolveTxt(hostname);
    const observed = records.flat().filter((value) => value.startsWith("arclivo-verification="));
    if (observed.length === 0) return { status: "MISSING_RECORD", observed: [] };
    if (observed.length > 1) return { status: "CONFLICT", observed };
    if (expectedHash) return { status: "PROPAGATION_PENDING", observed };
    return { status: "SAFE", observed };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "ENOTFOUND") return { status: "MISSING_RECORD", observed: [] };
    return { status: "DNS_TEMPORARY_FAILURE", observed: [] };
  }
}

export async function resolveCnameChain(hostname: string, approvedTarget: string, maxDepth = 8): Promise<{
  status: DnsDiagnostic;
  chain: string[];
}> {
  const chain: string[] = [];
  let current = hostname;
  for (let depth = 0; depth < maxDepth; depth++) {
    try {
      const targets = await resolveCname(current);
      if (targets.length !== 1) return { status: "CONFLICT", chain };
      const target = targets[0].replace(/\.$/, "").toLowerCase();
      chain.push(target);
      if (target === approvedTarget) return { status: "SAFE", chain };
      current = target;
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      if (code === "ENODATA" || code === "ENOTFOUND") return { status: "MISSING_RECORD", chain };
      return { status: "DNS_TEMPORARY_FAILURE", chain };
    }
  }
  return { status: "CONFLICT", chain };
}
