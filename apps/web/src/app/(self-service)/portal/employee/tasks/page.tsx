import { EmployeeTasksPanel } from "@/features/self-service/EmployeeTasksPanel";

export const dynamic = "force-dynamic";

export default function EmployeeTasksPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My assigned tasks</h1>
        <p className="text-muted-foreground text-sm">
          Tasks assigned to your active employee identity.
        </p>
      </header>
      <EmployeeTasksPanel />
    </main>
  );
}
