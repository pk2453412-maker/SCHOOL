import { ExaminationsPortalView } from "@/features/examinations/ExaminationsPortalSections";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  return <ExaminationsPortalView section="detail" examinationId={examId} />;
}
