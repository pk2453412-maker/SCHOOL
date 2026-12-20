import { StudentSubjectDetailView } from "@/features/student-portal/views/StudentSubjectDetailView";

export const dynamic = "force-dynamic";

export default async function StudentSubjectDetailPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const { subjectId } = await params;
  return <StudentSubjectDetailView subjectId={subjectId} />;
}
