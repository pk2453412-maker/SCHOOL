import { EmployeeLeavePanel } from "@/features/self-service/EmployeeLeavePanel";

export const dynamic = "force-dynamic";

export default function EmployeeLeavePage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My leave</h1>
        <p className="text-muted-foreground text-sm">
          Submit a leave request and review its approval status.
        </p>
      </header>
      <EmployeeLeavePanel />
    </main>
  );
}
