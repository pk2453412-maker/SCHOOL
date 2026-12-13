import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import {
  ClassroomManager,
  RoomAvailabilityCalendar,
  SchoolShiftEditor,
} from "@/features/academics";
import { listFacilityAndTimingConfig } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicClassroomsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.view")) return <AccessDeniedState />;

  const config = await listFacilityAndTimingConfig();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Classrooms, Laboratories & Bell Shifts"
        description="Room seating capacities, specialized laboratory designations, and campus bell shifts."
      />
      <RoomAvailabilityCalendar roomCount={config.classrooms.length} />
      <ClassroomManager
        rooms={config.classrooms.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          roomType: r.room_type,
          capacity: r.capacity,
          isShared: r.is_shared,
        }))}
      />
      <SchoolShiftEditor
        shifts={config.shifts.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          startTime: s.start_time,
          endTime: s.end_time,
        }))}
      />
    </PageContainer>
  );
}
