import Link from "next/link";
import { AccessDeniedState, Button, Input, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getPlatformQueryInput, queryStringValue, type PlatformSearchParams } from "@/features/platform/platform-query";
import { DirectorySelect, PlatformDirectoryFilters } from "@/features/platform/platform-directory-filters";
import { PlatformDirectoryTable } from "@/features/platform/platform-directory-table";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBranches } from "@/server/platform/platform-reporting.service";

export default async function PlatformBranchesPage({
  searchParams,
}: {
  searchParams: Promise<PlatformSearchParams>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const params = await searchParams;
  const [decision, create] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.branches.view" }),
    authorizePlatformPermission({ actor, permission: "platform.branches.manage" }),
  ]);
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const input = getPlatformQueryInput(params, ["search", "schoolId", "active", "page", "pageSize"]);
  const result = await getPlatformBranches(actor, input);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Branches"
        description="Search by branch code, branch name, or school name."
        actions={create.allowed ? <Button asChild><Link href="/admin/create/branch">Add branch</Link></Button> : undefined}
      />
      <PlatformDirectoryFilters search={queryStringValue(params, "search")}>
        <div className="w-full sm:max-w-xs">
          <label htmlFor="branch-school-id" className="mb-1.5 block text-sm font-medium">School ID filter</label>
          <Input
            id="branch-school-id"
            name="schoolId"
            defaultValue={queryStringValue(params, "schoolId")}
            placeholder="Optional school UUID"
          />
        </div>
        <DirectorySelect
          id="branch-status"
          label="Status"
          name="active"
          defaultValue={queryStringValue(params, "active")}
          options={[
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ]}
        />
      </PlatformDirectoryFilters>
      <PlatformDirectoryTable
        kind="branches"
        rows={result.items}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
      />
    </PageContainer>
  );
}
