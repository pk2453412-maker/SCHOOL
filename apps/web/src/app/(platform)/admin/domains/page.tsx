import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getPlatformQueryInput, queryStringValue, type PlatformSearchParams } from "@/features/platform/platform-query";
import { DirectorySelect, PlatformDirectoryFilters } from "@/features/platform/platform-directory-filters";
import { PlatformDirectoryTable } from "@/features/platform/platform-directory-table";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformDomains } from "@/server/platform/platform-reporting.service";
import { listPlatformDomainSchools } from "@/server/platform/platform-domain.service";
import { PlatformDomainConnectForm } from "@/features/platform/PlatformDomainConnectForm";

export default async function PlatformDomainsPage({
  searchParams,
}: {
  searchParams: Promise<PlatformSearchParams>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const params = await searchParams;
  const decision = await authorizePlatformPermission({ actor, permission: "platform.domains.view" });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const createDecision = await authorizePlatformPermission({ actor, permission: "platform.domains.create" });
  const creationSchools = createDecision.allowed && createDecision.scope === "PLATFORM"
    ? await listPlatformDomainSchools(actor)
    : [];
  const input = getPlatformQueryInput(params, ["search", "verificationStatus", "type", "page", "pageSize"]);
  const result = await getPlatformDomains(actor, input);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Domain registry"
        description="Manage school domain ownership challenges, DNS readiness, and guarded routing activation. DNS and certificate provisioning remain provider-dependent."
      />
      {createDecision.allowed && createDecision.scope === "PLATFORM" && <PlatformDomainConnectForm initialSchools={creationSchools} />}
      <PlatformDirectoryFilters search={queryStringValue(params, "search")}>
        <DirectorySelect
          id="domain-verification"
          label="Verification"
          name="verificationStatus"
          defaultValue={queryStringValue(params, "verificationStatus")}
          options={[
            { value: "PENDING", label: "Pending" },
            { value: "VERIFIED", label: "Verified" },
            { value: "FAILED", label: "Failed" },
            { value: "EXPIRED", label: "Expired" },
            { value: "REVOKED", label: "Revoked" },
          ]}
        />
        <DirectorySelect
          id="domain-type"
          label="Type"
          name="type"
          defaultValue={queryStringValue(params, "type")}
          options={[
            { value: "PLATFORM_SUBDOMAIN", label: "Platform subdomain" },
            { value: "CUSTOM", label: "Custom" },
            { value: "DOMAIN_ALIAS", label: "Domain alias" },
          ]}
        />
      </PlatformDirectoryFilters>
      <PlatformDirectoryTable
        kind="domains"
        rows={result.items}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
      />
    </PageContainer>
  );
}
