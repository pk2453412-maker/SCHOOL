export type DomainRequestCategory =
  | "PLATFORM_MARKETING"
  | "PLATFORM_ADMIN"
  | "SCHOOL_PORTAL"
  | "PLATFORM_API"
  | "SCHOOL_PUBLIC_WEBSITE"
  | "UNKNOWN_HOST";

export interface DomainRoutingMapping {
  hostname: string;
  schoolId: string;
  schoolSlug: string;
  lifecycleStatus: "PENDING" | "ACTIVE" | "DISABLED" | "ARCHIVED";
  routingStatus: "DISABLED" | "PENDING" | "ACTIVE" | "ERROR";
  isPrimary: boolean;
  redirectToPrimary: boolean;
}

export function classifyPlatformHostname(
  hostname: string,
  configuration: {
    marketingDomain: string;
    adminDomain: string;
    portalDomain: string;
    apiDomain: string;
  },
): DomainRequestCategory {
  const normalized = hostname.toLowerCase().replace(/\.$/, "").replace(/:\d+$/, "");
  if (normalized === configuration.marketingDomain) return "PLATFORM_MARKETING";
  if (normalized === configuration.adminDomain) return "PLATFORM_ADMIN";
  if (normalized === configuration.portalDomain) return "SCHOOL_PORTAL";
  if (normalized === configuration.apiDomain) return "PLATFORM_API";
  return "UNKNOWN_HOST";
}

export function resolveDomainRouting(
  hostname: string,
  mapping: DomainRoutingMapping | null,
): { category: "SCHOOL_PUBLIC_WEBSITE" | "UNKNOWN_HOST"; mapping: DomainRoutingMapping | null } {
  if (
    !mapping ||
    mapping.hostname !== hostname ||
    mapping.lifecycleStatus !== "ACTIVE" ||
    mapping.routingStatus !== "ACTIVE"
  ) {
    return { category: "UNKNOWN_HOST", mapping: null };
  }
  return { category: "SCHOOL_PUBLIC_WEBSITE", mapping };
}
