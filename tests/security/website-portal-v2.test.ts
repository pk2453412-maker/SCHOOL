import { describe, expect, it } from "vitest";
import { resolveAuthorizedERPNavigation } from "../../apps/web/src/features/navigation/erp-module-registry";
import {
  deriveDomainConnectionState,
  type DomainItemView,
} from "../../apps/web/src/components/domains/domain-status-helpers";

function makeDomain(patch: Partial<DomainItemView>): DomainItemView {
  return {
    id: "dom-1",
    hostname: "www.sunrisepublic.edu",
    type: "CUSTOM",
    verificationStatus: "PENDING",
    dnsStatus: "UNKNOWN",
    certificateStatus: "NOT_REQUESTED",
    routingStatus: "DISABLED",
    isPrimary: false,
    redirectToPrimary: true,
    lastCheckedAt: null,
    challenge: null,
    latestDnsCheck: null,
    ...patch,
  };
}

describe("Website Portal 2.0 Navigation & Domain Connection Integrity", () => {
  it("organizes all 9 website module navigation items cleanly into Create, Manage, Grow, Publish sub-groups", () => {
    const resolved = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: new Set([
        "school.website.view",
        "school.website.edit_design",
        "school.website.edit_content",
        "school.cms.view",
        "school.website.manage_pages",
        "school.website.manage_media",
        "school.website.manage_seo",
        "school.website.view_analytics",
        "school.website.view_versions",
        "school.domains.view",
        "school.website.publish",
      ]),
      enabledFeatures: new Set(["website-builder", "custom-domains"]),
      includeSubscriptionRestrictedHints: true,
    });

    const websiteSection = resolved.sections.find((s) => s.id === "website");
    expect(websiteSection).toBeDefined();
    expect(websiteSection!.items).toHaveLength(9);

    const subGroups = new Set(websiteSection!.items.map((i) => i.subGroup));
    expect(subGroups).toEqual(new Set(["Create", "Manage", "Grow", "Publish"]));
  });

  it("reports accurate honest domain connection states and never marks unverified domains connected", () => {
    expect(deriveDomainConnectionState(null).code).toBe("NOT_CONFIGURED");
    expect(
      deriveDomainConnectionState(makeDomain({ verificationStatus: "PENDING" })).code,
    ).toBe("VERIFICATION_PENDING");
    expect(
      deriveDomainConnectionState(
        makeDomain({ verificationStatus: "VERIFIED", dnsStatus: "PENDING" }),
      ).code,
    ).toBe("DNS_PENDING");
    expect(
      deriveDomainConnectionState(
        makeDomain({
          verificationStatus: "VERIFIED",
          dnsStatus: "CONFIGURED",
          certificateStatus: "NOT_REQUESTED",
          routingStatus: "DISABLED",
        }),
      ).code,
    ).toBe("SSL_PENDING");
    expect(
      deriveDomainConnectionState(
        makeDomain({
          verificationStatus: "VERIFIED",
          dnsStatus: "MISCONFIGURED",
        }),
      ).code,
    ).toBe("CONFIGURATION_ERROR");
    expect(
      deriveDomainConnectionState(
        makeDomain({
          verificationStatus: "VERIFIED",
          dnsStatus: "CONFIGURED",
          certificateStatus: "ISSUED",
          routingStatus: "ACTIVE",
        }),
      ).code,
    ).toBe("CONNECTED");
  });
});
