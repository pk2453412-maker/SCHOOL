import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { TimetableBuilder, TimetableVersionHistory } from "@/features/academics";
import { getTimetableDetail } from "@/server/academics/academics-timetable.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TimetableStudioPage(context: { params: Promise<{ timetableId: string }> }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("timetable.view")) return <AccessDeniedState />;

  const { timetableId } = await context.params;
  const detail = await getTimetableDetail(timetableId);

  const uniqueTeachers = [...new Set(detail.entries.map((e) => e.primaryTeacherEmployeeId))].map((id) => ({
    id,
    label: id.slice(0, 8),
  }));
  const uniqueRooms = [
    ...new Set(detail.entries.map((e) => e.classroomId).filter((id): id is string => Boolean(id))),
  ].map((id) => ({ id, label: id.slice(0, 8) }));

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={`${detail.timetable.name} (${detail.timetable.code})`}
        description={`${detail.timetable.branch_name} · ${detail.timetable.session_name} · Status: ${detail.timetable.lifecycle_status}`}
      />
      <TimetableBuilder
        slots={detail.entries.map((e) => ({
          periodSlotId: e.periodSlotId,
          periodTemplateId: e.periodTemplateId,
          shiftId: e.shiftId,
          branchId: e.branchId,
          weekday: e.weekday,
          periodOrder: e.periodOrder ?? 1,
          code: `P${e.periodOrder ?? 1}`,
          label: `Period ${e.periodOrder ?? 1}`,
          startTime: e.startTime,
          endTime: e.endTime,
          startMinute: e.startMinute,
          endMinute: e.endMinute,
          slotType: e.slotType ?? "TEACHING",
          isSchedulableTeaching: e.isSchedulableTeaching ?? true,
        }))}
        initialEntries={detail.entries}
        teachers={uniqueTeachers}
        rooms={uniqueRooms}
        publicationId={detail.publications.find((p) => p.is_active)?.id ?? null}
      />
      <TimetableVersionHistory
        versions={detail.versions.map((v) => ({
          id: v.id,
          versionNumber: v.version_number,
          status: v.status,
          hardConflictCount: v.hard_conflict_count,
          isImmutable: v.is_immutable,
        }))}
      />
    </PageContainer>
  );
}
