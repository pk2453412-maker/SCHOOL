import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { DailyTimetableView } from "@/features/academics";
import { getDailyTimetableSchedule } from "@/server/academics/academics-timetable.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function DailyTimetablePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("timetable.view")) return <AccessDeniedState />;

  const todayIso = new Date().toISOString().slice(0, 10);
  const daily = await getDailyTimetableSchedule({ dateIso: todayIso }).catch(() => ({
    dateIso: todayIso,
    weekday: new Date().getUTCDay(),
    slots: [],
  }));

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Daily Schedule, Date Overrides & Substitutes"
        description="View active published sessions with date-specific overrides without altering immutable master schedules."
      />
      <DailyTimetableView
        dateIso={daily.dateIso}
        slots={daily.slots.map((s) => ({
          id: s.id,
          startTime: s.start_time,
          endTime: s.end_time,
          subjectName: s.subject_name,
          className: s.class_name,
          sectionName: s.section_name,
          teacherName: s.teacher_name,
          roomCode: s.room_code,
          activeOverride: s.activeOverride
            ? {
                overrideType: s.activeOverride.override_type,
                substituteTeacherName: s.activeOverride.substitute_teacher_name,
                reason: s.activeOverride.reason,
              }
            : null,
        }))}
      />
    </PageContainer>
  );
}
