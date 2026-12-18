import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolDomains, SchoolDomainError } from "@/server/school/school-domain.service";
import { SchoolWebsiteShell } from "@/components/website-builder/SchoolWebsiteShell";
import { SchoolDomainsWizardClient, type DomainItemView } from "@/components/domains/SchoolDomainsWizardClient";

export async function SchoolDomainsPortalView({
  basePath = "/portal/website",
  wrapWithWebsiteShell = true,
}: {
  basePath?: "/portal/website" | "/website";
  wrapWithWebsiteShell?: boolean;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId) return <AccessDeniedState />;
  const schoolId = actor.schoolId;

  let result;
  try {
    result = await getSchoolDomains(actor);
  } catch (error) {
    if (error instanceof SchoolDomainError && error.status === 403) {
      return <AccessDeniedState />;
    }
    throw error;
  }

  const domainIds = result.domains.map((d) => d.id);
  const { challenges, dnsChecks, website } = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId ?? undefined,
    },
    async (tx) => {
      const cRows =
        domainIds.length > 0
          ? await tx.domainVerificationChallenge.findMany({
              where: { schoolId, domainId: { in: domainIds } },
              orderBy: { createdAt: "desc" },
            })
          : [];
      const dRows =
        domainIds.length > 0
          ? await tx.domainDnsCheck.findMany({
              where: { schoolId, domainId: { in: domainIds } },
              orderBy: { checkedAt: "desc" },
            })
          : [];
      const webRow = await tx.website.findUnique({
        where: { schoolId },
        select: { publicationStatus: true, publishedReleaseId: true, pages: { select: { id: true } } },
      });
      return { challenges: cRows, dnsChecks: dRows, website: webRow };
    },
  );

  const initialDomains: DomainItemView[] = result.domains.map((d) => {
    const ch = challenges.find((c) => c.domainId === d.id) ?? null;
    const dns = dnsChecks.find((c) => c.domainId === d.id) ?? null;
    return {
      id: d.id,
      hostname: d.hostname,
      type: d.type,
      verificationStatus: d.verificationStatus,
      dnsStatus: d.dnsStatus,
      certificateStatus: d.certificateStatus,
      routingStatus: d.routingStatus,
      isPrimary: d.isPrimary,
      redirectToPrimary: d.redirectToPrimary,
      lastCheckedAt: d.lastCheckedAt?.toISOString() ?? null,
      challenge: ch
        ? {
            recordName: ch.recordName,
            recordValue: null,
            expiresAt: ch.expiresAt.toISOString(),
            status: ch.status,
          }
        : null,
      latestDnsCheck: dns
        ? {
            status: dns.status,
            recordType: dns.recordType,
            diagnosticCode: dns.diagnosticCode ?? null,
            observedValues: Array.isArray(dns.observedValues) ? dns.observedValues.map(String) : [],
            expectedValues: Array.isArray(dns.expectedValues) ? dns.expectedValues.map(String) : [],
            checkedAt: dns.checkedAt.toISOString(),
          }
        : null,
    };
  });

  const approvedIpv4 = (process.env.VPS_PUBLIC_IPV4 ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const tenantBaseDomain = process.env.TENANT_BASE_DOMAIN ?? null;

  const activeDomain = initialDomains.find((d) => d.routingStatus === "ACTIVE");
  const isPublished = website?.publicationStatus === "PUBLISHED" && Boolean(website?.publishedReleaseId);
  const websiteStatus =
    !website || (website.pages.length === 0 && !isPublished)
      ? ({ status: "NOT_CREATED" as const, statusLabel: "Not created", hasWebsite: false })
      : isPublished && !activeDomain
        ? ({ status: "DOMAIN_PENDING" as const, statusLabel: "Domain configuration pending", hasWebsite: true })
        : isPublished
          ? ({
              status: "PUBLISHED" as const,
              statusLabel: "Published",
              hasWebsite: true,
              primaryHostname: activeDomain?.hostname ?? null,
              liveUrl: activeDomain ? `https://${activeDomain.hostname}` : null,
            })
          : ({ status: "DRAFT" as const, statusLabel: "Draft", hasWebsite: true });

  const body = (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Domains & SSL"
        title="School Domain Management"
        description="Connect and verify your custom school domain using guided DNS instructions and real-time verification checks."
      />
      <SchoolDomainsWizardClient
        schoolName={result.school?.name ?? "School"}
        schoolSlug={result.school?.slug ?? "school"}
        tenantBaseDomain={tenantBaseDomain}
        approvedIpv4={approvedIpv4}
        customDomainLimit={result.customDomainLimit}
        initialDomains={initialDomains}
      />
    </PageContainer>
  );

  if (wrapWithWebsiteShell) {
    return (
      <SchoolWebsiteShell basePath={basePath} websiteStatus={websiteStatus}>
        {body}
      </SchoolWebsiteShell>
    );
  }
  return body;
}
