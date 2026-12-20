import { StudentQuizzesPanel } from "@/features/self-service/StudentQuizzesPanel";
import { StudentPageHeader } from "@/features/student-portal/StudentPrimitives";

export const dynamic = "force-dynamic";

export default function StudentQuizzesPage() {
  return (
    <div className="space-y-5">
      <StudentPageHeader
        title="Online Quizzes"
        subtitle="Timed assessments and practice quizzes published for your class. Answers save automatically."
      />
      <StudentQuizzesPanel />
    </div>
  );
}
