import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getPlatformQueryInput, queryStringValue, type PlatformSearchParams } from "@/features/platform/platform-query";
import { schoolLink } from "@/features/platform/school-links";
import { formatBillingDate } from "@/features/platform/billing-format";
import "@/features/platform/school-workspace.css";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBranches, PlatformReportingError } from "@/server/platform/platform-reporting.service";

export default async function PlatformBranchesPage({
  searchParams,
}: {
  searchParams: Promise<PlatformSearchParams>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const params = await searchParams;
  const [decision, create, viewSchools] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.branches.view" }),
    authorizePlatformPermission({ actor, permission: "platform.branches.manage" }),
    authorizePlatformPermission({ actor, permission: "platform.schools.view" }),
  ]);
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const input = getPlatformQueryInput(params, ["search", "schoolId", "active", "page", "pageSize"]);
  let result;
  try {
    result = await getPlatformBranches(actor, input);
  } catch (error) {
    if (!(error instanceof PlatformReportingError) || error.status !== 400) throw error;
    return <PageContainer><p role="alert" className="mb-3 text-sm text-destructive">{error.message}</p>
      <Link href="/admin/branches" className="text-primary">Reset branch filters</Link></PageContainer>;
  }
  const { items, page, pageSize, total } = result;
  const href = (next: number) => "/admin/branches?" + new URLSearchParams({ ...input, page: String(next) });
  const from = href(page);
  const schoolId = queryStringValue(params, "schoolId");
  return <div className="school-workspace"><PageContainer className="space-y-5">
    <PageHeader title="Branches" description={total.toLocaleString("en-IN") + " branches" + (schoolId && items[0] ? " at " + items[0].schoolName : "")}
      actions={create.allowed && create.scope === "PLATFORM" ? <Button asChild>
        <Link href={schoolLink("/admin/create/branch" + (schoolId ? "?schoolId=" + schoolId : ""), from)}>Add branch</Link>
      </Button> : undefined} />
    <Card className="school-filters p-4">
      <form key={from} className="school-quick">
        <label>Search branches<Input name="search" maxLength={100} defaultValue={input.search} placeholder="Branch name, code or school" /></label>
        <label>Status<NativeSelect name="active" defaultValue={input.active ?? ""}>
          <option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option>
        </NativeSelect></label>
        <label>Rows<NativeSelect name="pageSize" defaultValue={pageSize}>
          {[...new Set([10,20,50,pageSize])].map((n) => <option key={n} value={n}>{n}</option>)}
        </NativeSelect></label>
        <Button type="submit">Apply</Button>
        <Button asChild variant="outline"><Link href="/admin/branches">Reset</Link></Button>
        <details className="w-full" open={!!schoolId}><summary className="text-sm text-primary">Filter by school ID</summary>
          <label className="mt-2 block max-w-md"><span className="sr-only">School ID</span>
            <Input name="schoolId" defaultValue={schoolId} placeholder="School UUID" /></label></details>
      </form>
    </Card>
    {items.length ? <Card className="school-results"><table className="school-table">
      <thead><tr>{["Branch", "School", "Location", "Status", "Created"].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{items.map((row) => <tr key={row.id}>
        <th scope="row"><div>{row.name}<small>{row.code}{row.isPrimary && " · Primary"}</small></div></th>
        <td data-label="School">{viewSchools.allowed && viewSchools.scope === "PLATFORM" ?
          <Link prefetch={false} href={schoolLink("/admin/schools/" + row.schoolId + "/branches",from) + "#branch-" + row.id}>{row.schoolName}</Link> : row.schoolName}</td>
        <td data-label="Location">{[row.city,row.stateProvince].filter(Boolean).join(", ") || "—"}</td>
        <td data-label="Status"><Badge variant={row.isActive ? "success" : "outline"}>{row.isActive ? "Active" : "Inactive"}</Badge></td>
        <td data-label="Created">{formatBillingDate(row.createdAt)}</td>
      </tr>)}</tbody>
    </table></Card> : <Card className="school-empty">No branches match this view.{page > 0 && <Link href={href(0)}>Return to first page</Link>}</Card>}
    <nav className="school-pages" aria-label="Branch pages">
      <span>{total.toLocaleString("en-IN")} branches</span>
      {page > 0 && <Link href={href(page - 1)}>Previous</Link>}
      {page < 10000 && (page + 1) * pageSize < total && <Link href={href(page + 1)}>Next</Link>}
    </nav>
  </PageContainer></div>;
}
