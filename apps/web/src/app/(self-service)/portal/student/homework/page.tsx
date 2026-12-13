import { StudentAssignmentsPanel } from "@/features/self-service/StudentAssignmentsPanel";

export const dynamic = "force-dynamic";

export default function StudentHomeworkPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Homework & assignments</h1>
        <p className="text-muted-foreground text-sm">
          Assignments are restricted to your active enrollment and published classroom audience.
        </p>
      </header>
      <StudentAssignmentsPanel />
    </main>
  );
}
