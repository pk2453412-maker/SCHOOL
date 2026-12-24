import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { MaintenanceScheduleWorkspace, type MaintenanceScheduleView } from "@/features/support/MaintenanceScheduleWorkspace";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformMaintenanceSchedules, PlatformOperationsError } from "@/server/platform/platform-operations.service";

export const dynamic = "force-dynamic";

export default async function PlatformMaintenancePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let schedules: MaintenanceScheduleView[];
  let canPublish = false;
  try {
    const [records, permission] = await Promise.all([
      listPlatformMaintenanceSchedules(actor),
      authorizePlatformPermission({ actor, permission: "platform.incidents.publish" }),
    ]);
    schedules = records.map((record) => ({
      id: record.id,
      title: record.title,
      description: record.description,
      affectedServices: record.affectedServices,
      plannedStart: record.plannedStart.toISOString(),
      plannedEnd: record.plannedEnd.toISOString(),
      expectedImpact: record.expectedImpact,
      status: record.status,
      publicVisible: record.publicVisible,
      publishedAt: record.publishedAt?.toISOString() ?? null,
    }));
    canPublish = permission.allowed;
  } catch (error) {
    if (error instanceof PlatformOperationsError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title="Maintenance and service status" description="Prepare internal maintenance windows and publish selected notices to the public status page." />
    <MaintenanceScheduleWorkspace schedules={schedules} canPublish={canPublish} />
  </PageContainer>;
}
