import { TeacherLessonPlansPanel } from "@/features/self-service/TeacherLessonPlansPanel";

export const dynamic = "force-dynamic";

export default function TeacherLessonPlansPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Lesson plans</h1>
        <p className="text-muted-foreground text-sm">
          Create lesson plans only for your active teaching assignments. Drafts remain private to
          you until you submit them for authorized review.
        </p>
      </header>
      <TeacherLessonPlansPanel />
    </main>
  );
}
