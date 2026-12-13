import { ParentLeavePanel } from "@/features/self-service/ParentLeavePanel";

export const dynamic = "force-dynamic";

export default function ParentLeavePage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Student leave requests</h1>
        <p className="text-muted-foreground text-sm">
          Apply for leave for a verified child. Every request goes through the school’s existing
          approval workflow.
        </p>
      </header>
      <ParentLeavePanel />
    </main>
  );
}
