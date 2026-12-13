import { EmployeePayslipsPanel } from "@/features/self-service/EmployeePayslipsPanel";

export const dynamic = "force-dynamic";

export default function EmployeePayslipsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My payslips</h1>
        <p className="text-muted-foreground text-sm">
          Private payroll records published to your employee account.
        </p>
      </header>
      <EmployeePayslipsPanel />
    </main>
  );
}
