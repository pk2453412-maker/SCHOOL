import { StudentAttendancePanel } from "@/features/self-service/StudentAttendancePanel";

export const dynamic = "force-dynamic";

export default function StudentAttendancePage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My attendance</h1>
        <p className="text-muted-foreground text-sm">
          Recent daily attendance linked to your student account.
        </p>
      </header>
      <StudentAttendancePanel />
    </main>
  );
}
