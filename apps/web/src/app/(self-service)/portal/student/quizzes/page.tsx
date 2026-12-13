import { StudentQuizzesPanel } from "@/features/self-service/StudentQuizzesPanel";

export const dynamic = "force-dynamic";

export default function StudentQuizzesPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Online quizzes</h1>
        <p className="text-muted-foreground text-sm">
          Quizzes are shown only for your active class enrollment. Answers save automatically, and
          the school server controls the attempt deadline.
        </p>
      </header>
      <StudentQuizzesPanel />
    </main>
  );
}
