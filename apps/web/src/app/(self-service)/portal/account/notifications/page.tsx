import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { NotificationInbox } from "@/features/notifications/NotificationInbox";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listSchoolNotifications, SchoolErpError } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export default async function SelfServiceNotificationsPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;

  const render = await (async () => {
    try {
      const inbox = await listSchoolNotifications(actor, { page: 0, pageSize: 50 });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Notification center"
            description="Your authorized school notifications and updates."
          />
          <NotificationInbox
            initialItems={inbox.items}
            initialUnreadCount={inbox.unreadCount}
            preferencesHref="/portal/account/preferences/notifications"
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
