import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, Input, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolCatalog } from "@/server/platform/school-catalog.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

const reports = [
  { title: "School registrations", description: "School profile, region, owner and subscription by registration date.", filters: {} },
  { title: "Trial subscriptions", description: "Current trials and their scheduled end dates.", filters: { subscription: "TRIALING", sort: "renewal" } },
  { title: "Renewals due in 30 days", description: "Upcoming trial deadlines and paid renewals.", filters: { due: "30", sort: "renewal" } },
  { title: "Expired subscriptions", description: "Schools whose last subscription period has expired.", filters: { subscription: "EXPIRED" } },
  { title: "Sales Partner acquisitions", description: "Schools with an assigned partner in Sales Onboarding.", filters: { source: "partner" } },
  { title: "Direct registrations", description: "Schools marked as directly acquired during onboarding.", filters: { source: "direct" } },
  { title: "Active schools", description: "Schools currently operating.", filters: { status: "ACTIVE" } },
  { title: "Suspended schools", description: "Schools with restricted access.", filters: { status: "SUSPENDED" } },
  { title: "Archived schools", description: "Preserved records for archived schools.", filters: { status: "ARCHIVED" } },
  { title: "Pending activation", description: "Provisioned schools awaiting activation.", filters: { status: "PENDING" } },
  { title: "Published school websites", description: "Schools with a published website.", filters: { website: "PUBLISHED" } },
  { title: "Configured school applications", description: "Schools with a configured application awaiting readiness.", filters: { app: "CONFIGURED" } },
  { title: "Schools at their plan limits", description: "Schools at or above a configured limit for student, staff, branch, website or storage usage.", filters: { capacity: "AT_LIMIT" } },
  { title: "Schools approaching plan limits", description: "Schools using at least 80% of a configured plan limit.", filters: { capacity: "APPROACHING" } },
  { title: "Schools requiring an owner", description: "Schools without an active owner account.", filters: { owner: "missing" } },
];

export default async function SchoolReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const validDates = [from, to].every((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value)) && (!from || !to || from <= to);
  const dateRange = validDates ? Object.fromEntries([["from", from], ["to", to]].filter(([, value]) => value)) : {};
  try {
    const [result, exports] = await Promise.all([
      getCompanySchoolCatalog(actor, dateRange, "preview"),
      authorizePlatformPermission({ actor, permission: "platform.schools.reports.export" }),
    ]);
    return <PageContainer className="space-y-5">
      <PageHeader title="School reports" description="Download registration, lifecycle and subscription data." />
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Registered from<Input type="date" name="from" defaultValue={from} /></label>
        <label className="grid gap-1 text-sm">Registered through<Input type="date" name="to" defaultValue={to} /></label>
        <Button type="submit">Apply dates</Button>
      </form>
      {!validDates && <p role="alert" className="text-sm text-destructive">Enter a valid registration date range.</p>}
      <p className="text-sm text-muted-foreground">{result.total.toLocaleString()} schools in the registration range. CSV and Excel contain up to 5,000 records. PDF contains up to 500.</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{reports.map((report) => {
        const query = new URLSearchParams(dateRange);
        Object.entries(report.filters).forEach(([key, value]) => { if (value) query.set(key, value); });
        return <Card key={report.title}><CardContent className="space-y-3">
          <h2 className="font-semibold">{report.title}</h2><p className="text-sm text-muted-foreground">{report.description}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" asChild><Link href={"/admin/schools?" + query}>Open directory</Link></Button>
            {exports.allowed && ["csv", "xlsx", "pdf"].map((format) => <Button key={format} variant="outline" size="sm" asChild>
              <Link prefetch={false} href={"/api/platform/schools/catalog?format=" + format + "&" + query}>{format.toUpperCase()}</Link>
            </Button>)}
          </div>
        </CardContent></Card>;
      })}</div>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof PlatformReportingError && error.status === 400) return <PageContainer><PageHeader title="School reports" /><p role="alert">{error.message}</p><Link href="/admin/schools/reports">Reset dates</Link></PageContainer>;
    throw error;
  }
}
