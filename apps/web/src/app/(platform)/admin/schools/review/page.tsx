import { schoolLink, schoolReturn } from "@/features/platform/school-links";
import Link from "next/link";
import { z } from "zod";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingDate } from "@/features/platform/billing-format";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolCatalog } from "@/server/platform/school-catalog.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

export default async function SelectedSchoolsPage({ searchParams }: { searchParams: Promise<{ school?: string | string[]; returnTo?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { school, returnTo } = await searchParams;
  const backTo = schoolReturn(typeof returnTo === "string" ? returnTo : null).href;
  const requested = [...new Set(Array.isArray(school) ? school : school ? [school] : [])];
  const ids = requested.filter((id) => z.uuid().safeParse(id).success);
  const back = <Button variant="outline" asChild><Link href={backTo}>Back to directory</Link></Button>;
  if (!ids.length || requested.length > 50) return <PageContainer className="space-y-4">
    <PageHeader title="Review selected schools" actions={back} />
    <p className="text-sm text-muted-foreground">Select up to 50 schools from the directory.</p>
  </PageContainer>;
  const query = ids.join(",");
  try {
    const [first, access] = await Promise.all([
      getCompanySchoolCatalog(actor, { ids: query }),
      authorizePlatformPermission({ actor, permission: "platform.schools.reports.export" }),
    ]);
    const rest = first.total > first.size ? await getCompanySchoolCatalog(actor, { ids: query, page: 1 }) : null;
    const rows = [...first.items, ...(rest?.items ?? [])];
    const excluded = requested.length - rows.length;
    return <PageContainer className="space-y-5">
      <PageHeader title="Review selected schools" description={rows.length + " schools eligible for review"} actions={back} />
      {excluded > 0 && <p role="status" className="text-sm text-muted-foreground">{excluded} selected records have an invalid identifier or are unavailable.</p>}
      <Card><CardContent className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead><tr className="border-b">{["School", "Subscription", "Renewal", "Onboarding", "Applications"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
          <tbody className="divide-y">{rows.map((row) => {
            const base = "/admin/schools/" + row.id;
            return <tr key={row.id}>
              <td className="p-2"><Link href={schoolLink(base, backTo)} className="text-primary hover:underline">{row.name}</Link><p className="text-xs text-muted-foreground">{row.code}</p></td>
              <td className="p-2"><Link href={schoolLink(base + "/subscription", backTo)} className="text-primary hover:underline">{row.subscription?.replaceAll("_", " ") ?? "Unassigned"}</Link></td>
              <td className="p-2">{formatBillingDate(row.renewal)}</td>
              <td className="p-2"><Link href={schoolLink(base + "/onboarding", backTo)} className="text-primary hover:underline">{row.status}</Link>{row.follow_up && <p className="text-xs text-muted-foreground">Follow-up {row.follow_up}</p>}</td>
              <td className="p-2"><Link href={schoolLink(base + "/applications", backTo)} className="text-primary hover:underline">{row.application_status ?? "Unconfigured"}</Link></td>
            </tr>;
          })}</tbody>
        </table>
      </CardContent></Card>
      {access.allowed && rows.length > 0 && <div className="flex gap-2">{["csv", "xlsx", "pdf"].map((format) => <Button key={format} size="sm" variant="outline" asChild>
        <Link prefetch={false} href={"/api/platform/schools/catalog?" + new URLSearchParams({ format, ids: rows.map((row) => row.id).join(",") })}>Export {rows.length} selected as {format.toUpperCase()}</Link>
      </Button>)}</div>}
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
