import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { NotificationPreferencesClient } from "@/features/school-dashboard/SchoolSettingsClients";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  getSchoolNotificationPreferences,
  SchoolErpError,
} from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export default async function SelfServiceNotificationPreferencesPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;

  const render = await (async () => {
    try {
      const prefs = await getSchoolNotificationPreferences(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Notification preferences"
            description="Manage your in-app and email notification categories."
          />
          <NotificationPreferencesClient
            initialInApp={prefs.inAppEnabled}
            initialEmail={prefs.emailEnabled}
            initialCategories={prefs.categories}
            registry={prefs.registry.map((category) => ({
              key: category.key,
              label: category.label,
              description: category.description,
              status: category.status,
            }))}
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
