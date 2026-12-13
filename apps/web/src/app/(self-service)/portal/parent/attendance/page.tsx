import { ParentAttendancePanel } from "@/features/self-service/ParentAttendancePanel";

export const dynamic = "force-dynamic";

export default function ParentAttendancePage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Children’s attendance</h1>
        <p className="text-muted-foreground text-sm">
          Attendance is shown only for verified guardian relationships with attendance access.
        </p>
      </header>
      <ParentAttendancePanel />
    </main>
  );
}
