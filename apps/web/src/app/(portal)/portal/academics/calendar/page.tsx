import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { AcademicCalendar } from "@/features/academics";
import { listAcademicCalendar } from "@/server/academics/academics-faculty-calendar.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function InternalAcademicCalendarPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.view")) return <AccessDeniedState />;

  const cal = await listAcademicCalendar({ includeInternal: true });

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Academic Calendar & Holidays"
        description="Manage school holidays, PTMs, internal staff schedules, and approved public calendar mirrors separately."
      />
      <AcademicCalendar
        items={[
          ...cal.items.map((i) => ({
            id: i.id,
            title: i.title,
            category: i.category,
            visibility: i.visibility,
            startAt: i.start_at.toISOString(),
            endAt: i.end_at.toISOString(),
            description: i.description,
          })),
          ...cal.holidays.map((h) => ({
            id: h.id,
            title: h.is_working_override ? `Special Working Day: ${h.title}` : h.title,
            category: h.holiday_type,
            visibility: "INTERNAL",
            startAt: h.start_date.toISOString(),
            endAt: h.end_date.toISOString(),
          })),
        ]}
      />
    </PageContainer>
  );
}
