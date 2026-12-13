import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicImportPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.import")) return <AccessDeniedState />;

  const scopes = [
    { key: "GRADES_CLASSES", label: "Grades & Academic Classes" },
    { key: "SECTIONS", label: "Class Sections" },
    { key: "SUBJECTS", label: "Subjects Master" },
    { key: "CLASSROOMS", label: "Classrooms & Laboratories" },
    { key: "TEACHER_ASSIGNMENTS", label: "Teacher Subject Assignments" },
    { key: "TIMETABLE", label: "Timetable Draft Import" },
  ];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Academic Bulk Imports (CSV / Excel)"
        description="Download formula-safe starter templates and stage validated academic import batches."
      />
      <div className="grid gap-3 md:grid-cols-2">
        {scopes.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{s.label}</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-3 text-sm">
              <a href={`/api/v1/school/academics/import?scope=${s.key}&format=csv`} className="underline">CSV Template</a>
              <a href={`/api/v1/school/academics/import?scope=${s.key}&format=xlsx`} className="underline">Excel Template (.xlsx)</a>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
