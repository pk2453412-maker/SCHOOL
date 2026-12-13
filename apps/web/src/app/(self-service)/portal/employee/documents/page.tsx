import { EmployeeDocumentsPanel } from "@/features/self-service/EmployeeDocumentsPanel";

export const dynamic = "force-dynamic";

export default function EmployeeDocumentsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My employment documents</h1>
        <p className="text-muted-foreground text-sm">
          Private documents linked to your active employee account.
        </p>
      </header>
      <EmployeeDocumentsPanel />
    </main>
  );
}
