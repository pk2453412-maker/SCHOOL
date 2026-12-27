import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, Input, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanyActivity } from "@/server/platform/company-activity.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

const categories = {
  school: "Schools", billing: "Billing", domain: "Domains", website: "Websites", support: "Support",
  company: "Company settings", roles: "Role assignments", incident: "Incidents", sales: "Sales", platform: "Platform",
};

export async function ActivityHistory({ searchParams, system = false }: { system?: boolean; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const filters = Object.fromEntries(Object.entries(params).flatMap(([key, value]) =>
    typeof value === "string" && value.trim() && ["from", "to", "category", "school", "q"].includes(key) ? [[key, value.trim()]] : []));
  const candidate = Number(params.page);
  const page = Number.isInteger(candidate) && candidate >= 0 && candidate <= 10_000 ? candidate : 0;
  const pageLink = (number: number) => (system ? "/admin/system/audit?" : "/admin/activity?") + new URLSearchParams({ ...filters, page: String(number) });
  let history: Awaited<ReturnType<typeof getCompanyActivity>> | undefined;
  let invalid = false;
  try {
    history = await getCompanyActivity(actor, { ...filters, page });
  } catch (error) {
    if (!(error instanceof PlatformReportingError)) throw error;
    if (error.status === 403) return <AccessDeniedState />;
    if (error.status !== 400) throw error;
    invalid = true;
  }
  const exportAccess = await authorizePlatformPermission({ actor, permission: "platform.activity.export" });
  return <PageContainer className="space-y-4">
    <PageHeader title={system ? "Audit logs" : "Activity history"} description="Company administration events and role assignment history. Dates are in UTC."
      actions={exportAccess.allowed && !invalid ? <Button asChild variant="outline"><Link prefetch={false} href={"/api/v1/platform/company/activity?" + new URLSearchParams({ ...filters, format: "csv" })}>Export CSV</Link></Button> : undefined} />
    <form className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-xs font-medium">Search <Input name="q" defaultValue={filters.q} maxLength={100} /></label>
      <label className="grid gap-1 text-xs font-medium">From <Input name="from" type="date" defaultValue={filters.from} /></label>
      <label className="grid gap-1 text-xs font-medium">To <Input name="to" type="date" defaultValue={filters.to} /></label>
      <label className="grid gap-1 text-xs font-medium">Action category <NativeSelect name="category" defaultValue={filters.category ?? ""}>
        <option value="">All categories</option>{Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </NativeSelect></label>
      <label className="grid gap-1 text-xs font-medium">School ID <Input name="school" defaultValue={filters.school} maxLength={36} /></label>
      <Button type="submit" size="sm">Filter</Button>
      <Link href={system ? "/admin/system/audit" : "/admin/activity"} className="py-2 text-sm text-primary hover:underline">Clear filters</Link>
    </form>
    {invalid && <p role="alert" className="text-sm text-destructive">Check the school ID, action category and date range.</p>}
    {history && <><Card className="min-w-0"><CardContent className="overflow-x-auto">
      {history.items.length ? <table aria-label="Login activity in UTC" className="w-full min-w-[42rem] text-left text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground"><tr>{["Timestamp", "Account", "Action", "Status", "Record", "School"].map((label) => <th className="px-3 py-2" scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{history.items.map((row) => <tr key={row.id}>
          <td className="whitespace-nowrap px-3 py-2">{new Date(row.date).toISOString().slice(0, 19).replace("T", " ")}</td>
          <td className="px-3 py-2">{row.actor ?? "Unavailable"}</td>
          <td className="px-3 py-2">{row.action}</td>
          <td className="px-3 py-2">{row.status}</td>
          <td className="max-w-48 break-words px-3 py-2"><div>{row.entityType}</div><div className="text-xs text-muted-foreground">{row.entityId}</div></td>
          <td className="px-3 py-2">{row.schoolId ? <Link href={"/admin/schools/" + row.schoolId} className="text-primary hover:underline">{row.schoolName ?? row.schoolId}</Link> : "—"}</td>
        </tr>)}</tbody>
      </table> : <p className="py-2 text-sm text-muted-foreground">No activity matches these filters.</p>}
    </CardContent></Card>
    <nav className="flex flex-wrap gap-4 text-sm text-muted-foreground" aria-label="Activity pages">
      <span>{history.total} activity records</span>
      {history.total > 5000 && <span>CSV exports include the first 5,000 matching records.</span>}
      {page > 0 && <Link href={pageLink(page - 1)} className="text-primary hover:underline">Previous</Link>}
      {(page + 1) * history.size < history.total && <Link href={pageLink(page + 1)} className="text-primary hover:underline">Next</Link>}
    </nav></>}
  </PageContainer>;
}
