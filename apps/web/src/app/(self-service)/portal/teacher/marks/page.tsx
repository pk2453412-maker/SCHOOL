import { TeacherMarksPanel } from "@/features/self-service/TeacherMarksPanel";

export const dynamic = "force-dynamic";

export default function TeacherMarksPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Examination marks</h1>
        <p className="text-muted-foreground text-sm">
          Enter marks only for examinations, subjects, sections, and groups assigned to you.
          Submissions remain pending review until authorized staff approve them.
        </p>
      </header>
      <TeacherMarksPanel />
    </main>
  );
}
