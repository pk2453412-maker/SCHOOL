import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { NotificationInbox } from "@/features/notifications/NotificationInbox";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listSchoolNotifications, SchoolErpError } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export default async function SchoolNotificationsPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const inbox = await listSchoolNotifications(actor, { page: 0, pageSize: 50 });
    return (
      <PageContainer className="space-y-5 py-5">
        <PageHeader
          title="Notification center"
          description="Your authorized school alerts across admissions, approvals, billing, support, and platform announcements."
        />
        <NotificationInbox
          initialItems={inbox.items}
          initialUnreadCount={inbox.unreadCount}
        />
      </PageContainer>
    );
  } catch (error) {
    if (error instanceof SchoolErpError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
