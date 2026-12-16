import Link from "next/link";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { Button } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import {
  getPlatformQueryInput,
  queryStringValue,
  type PlatformSearchParams,
} from "@/features/platform/platform-query";
import {
  DirectorySelect,
  PlatformDirectoryFilters,
} from "@/features/platform/platform-directory-filters";
import { PlatformDirectoryTable } from "@/features/platform/platform-directory-table";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchools } from "@/server/platform/platform-reporting.service";

export default async function PlatformSchoolsPage({
  searchParams,
}: {
  searchParams: Promise<PlatformSearchParams>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor)
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  const params = await searchParams;
  const [schoolAccess, branchAccess, createAccess] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.schools.view" }),
    authorizePlatformPermission({ actor, permission: "platform.branches.view" }),
    authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
  ]);
  if (
    !schoolAccess.allowed ||
    schoolAccess.scope !== "PLATFORM" ||
    !branchAccess.allowed ||
    branchAccess.scope !== "PLATFORM"
  ) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }
  const input = getPlatformQueryInput(params, ["search", "status", "page", "pageSize"]);
  const result = await getPlatformSchools(actor, input);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="All schools"
        description="Review provisioned schools and start a guarded onboarding flow when your platform role allows it."
        actions={
          createAccess.allowed && createAccess.scope === "PLATFORM" ? (
            <Button asChild>
              <Link href="/admin/schools/new">Create school</Link>
            </Button>
          ) : undefined
        }
      />
      <PlatformDirectoryFilters search={queryStringValue(params, "search")}>
        <DirectorySelect
          id="school-status"
          label="Status"
          name="status"
          defaultValue={queryStringValue(params, "status")}
          options={[
            { value: "DRAFT", label: "Draft" },
            { value: "PENDING", label: "Pending" },
            { value: "TRIAL", label: "Trial" },
            { value: "ACTIVE", label: "Active" },
            { value: "SUSPENDED", label: "Suspended" },
            { value: "INACTIVE", label: "Inactive" },
            { value: "ARCHIVED", label: "Archived" },
          ]}
        />
      </PlatformDirectoryFilters>
      <PlatformDirectoryTable
        kind="schools"
        rows={result.items}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
      />
    </PageContainer>
  );
}
