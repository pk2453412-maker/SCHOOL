import Link from "next/link";
import { AccessDeniedState, Button, Card, CardContent, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyNoticeList } from "@/features/platform/company-notifications";
import { notificationCategories } from "@/features/platform/company-notification-types";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listCompanyNotices } from "@/server/platform/company-notifications.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

function links(filters: Record<string, string>, page: number) {
  return "/admin/notifications?" + new URLSearchParams({ ...filters, page: String(page) });
}

export default async function CompanyNotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const category = typeof query.category === "string" && Object.hasOwn(notificationCategories, query.category) ? query.category : "";
  const priority = typeof query.priority === "string" && ["urgent", "high", "normal"].includes(query.priority) ? query.priority : "";
  const filters = { ...(category && { category }), ...(priority && { priority }) };
  const candidate = Number(query.page);
  const page = Number.isInteger(candidate) && candidate >= 0 && candidate <= 10_000 ? candidate : 0;
  try {
    const feed = await listCompanyNotices(actor, { ...filters, page });
    return <PageContainer className="space-y-4">
      <PageHeader title="Notifications" description="Company events from the last 90 days and upcoming renewals."
        actions={<Button asChild variant="outline"><Link href="/admin/settings#notification-preferences">Notification preferences</Link></Button>} />
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium">Category
          <NativeSelect name="category" defaultValue={category}><option value="">All categories</option>{Object.entries(notificationCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</NativeSelect>
        </label>
        <label className="grid gap-1 text-xs font-medium">Priority
          <NativeSelect name="priority" defaultValue={priority}><option value="">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option></NativeSelect>
        </label>
        <Button type="submit" size="sm">Filter</Button>
      </form>
      <Card><CardContent><CompanyNoticeList key={JSON.stringify([filters, page, feed.unread])} initial={feed} /></CardContent></Card>
      <nav className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground" aria-label="Notification pages">
        <span>{feed.total} notifications</span>
        {page > 0 && <Link className="text-primary hover:underline" href={links(filters, page - 1)}>Previous</Link>}
        {(page + 1) * feed.pageSize < feed.total && <Link className="text-primary hover:underline" href={links(filters, page + 1)}>Next</Link>}
      </nav>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
