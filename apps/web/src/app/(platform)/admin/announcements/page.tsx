import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { CompanyAnnouncementForm } from "@/features/platform/company-announcements";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listCompanyAnnouncements } from "@/server/platform/company-announcements.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ page?: string; create?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const page = parseBillingPage(params.page);
  try {
    const { items, total } = await listCompanyAnnouncements(actor, page);
    return <PageContainer className="space-y-4">
      <PageHeader title="Company announcements" description="Draft and publish company notices to Admins or Sales Partners."
        actions={<Button asChild><Link href="/admin/announcements?create=1#new-announcement">Create announcement</Link></Button>} />
      {params.create === "1" && <CompanyAnnouncementForm />}
      {items.length ? items.map((item) => <Card key={item.id} id={item.id} className="scroll-mt-20">
        <CardHeader><CardTitle className="break-words">{item.title}</CardTitle><div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{item.status}</Badge><Badge variant="secondary">{item.audiences.some((audience) => audience.audienceType === "SALES_PARTNER") ? "Sales Partners" : "Company Admins"}</Badge><span>{formatBillingDate(item.publishedAt ?? item.createdAt)}</span>
        </div></CardHeader>
        <CardContent className="space-y-3"><p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>
          {item.status === "DRAFT" && <CompanyAnnouncementForm id={item.id} audienceType={item.audiences.some((audience) => audience.audienceType === "SALES_PARTNER") ? "SALES_PARTNER" : "COMPANY_ADMIN"} />}
        </CardContent>
      </Card>) : <Card><CardContent className="text-sm text-muted-foreground">No company announcements.</CardContent></Card>}
      <nav className="flex gap-4 text-sm text-primary" aria-label="Announcement pages">
        {page > 0 && <Link href={"?page=" + (page - 1)}>Previous</Link>}
        {(page + 1) * 25 < total && <Link href={"?page=" + (page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
