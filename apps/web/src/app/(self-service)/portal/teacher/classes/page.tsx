import { TeacherClassroomsPanel } from "@/features/self-service/TeacherClassroomsPanel";

export const dynamic = "force-dynamic";

export default function TeacherClassesPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My classes</h1>
        <p className="text-muted-foreground text-sm">
          Classrooms returned by the existing assigned LMS authorization service.
        </p>
      </header>
      <TeacherClassroomsPanel />
    </main>
  );
}
