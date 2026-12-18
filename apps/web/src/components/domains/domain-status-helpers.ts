export type RealDomainConnectionState =
  | "NOT_CONFIGURED"
  | "VERIFICATION_PENDING"
  | "DNS_PENDING"
  | "SSL_PENDING"
  | "CONNECTED"
  | "CONFIGURATION_ERROR";

export interface DomainItemView {
  id: string;
  hostname: string;
  type: "PLATFORM_SUBDOMAIN" | "CUSTOM" | "DOMAIN_ALIAS";
  verificationStatus: string;
  dnsStatus: string;
  certificateStatus: string;
  routingStatus: string;
  isPrimary: boolean;
  redirectToPrimary: boolean;
  lastCheckedAt: string | null;
  challenge: {
    recordName: string;
    recordValue: string | null;
    expiresAt: string;
    status: string;
  } | null;
  latestDnsCheck: {
    status: string;
    recordType: string;
    diagnosticCode: string | null;
    observedValues: string[];
    expectedValues: string[];
    checkedAt: string;
  } | null;
}

export function deriveDomainConnectionState(d: DomainItemView | null): {
  code: RealDomainConnectionState;
  label: string;
  badgeVariant: "outline" | "warning" | "success" | "destructive";
  activeStep: number;
} {
  if (!d) {
    return {
      code: "NOT_CONFIGURED",
      label: "Not configured",
      badgeVariant: "outline",
      activeStep: 1,
    };
  }
  if (d.dnsStatus === "MISCONFIGURED" || d.dnsStatus === "UNAVAILABLE" || d.certificateStatus === "FAILED") {
    return {
      code: "CONFIGURATION_ERROR",
      label: "Configuration error",
      badgeVariant: "destructive",
      activeStep: 5,
    };
  }
  if (d.verificationStatus !== "VERIFIED") {
    return {
      code: "VERIFICATION_PENDING",
      label: "Verification pending",
      badgeVariant: "warning",
      activeStep: 4,
    };
  }
  if (d.dnsStatus !== "CONFIGURED") {
    return {
      code: "DNS_PENDING",
      label: "DNS pending",
      badgeVariant: "warning",
      activeStep: 5,
    };
  }
  if (d.routingStatus !== "ACTIVE" || (d.type === "CUSTOM" && d.certificateStatus === "NOT_REQUESTED")) {
    return {
      code: "SSL_PENDING",
      label: "SSL pending",
      badgeVariant: "warning",
      activeStep: 6,
    };
  }
  return {
    code: "CONNECTED",
    label: "Connected",
    badgeVariant: "success",
    activeStep: 7,
  };
}
