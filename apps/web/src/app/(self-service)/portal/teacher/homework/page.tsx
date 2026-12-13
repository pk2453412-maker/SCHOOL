import { TeacherHomeworkPanel } from "@/features/self-service/TeacherHomeworkPanel";

export const dynamic = "force-dynamic";

export default function TeacherHomeworkPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Homework</h1>
        <p className="text-muted-foreground text-sm">
          Create drafts for assigned classrooms and publish them only when ready.
        </p>
      </header>
      <TeacherHomeworkPanel />
    </main>
  );
}
