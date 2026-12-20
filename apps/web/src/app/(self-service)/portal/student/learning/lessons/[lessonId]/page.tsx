import { StudentLessonReaderView } from "@/features/student-portal/views/StudentLessonReaderView";

export const dynamic = "force-dynamic";

export default async function StudentLessonReaderPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  return <StudentLessonReaderView lessonId={lessonId} />;
}
