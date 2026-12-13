import { StudentDocumentsPanel } from "@/features/self-service/StudentDocumentsPanel";

export const dynamic = "force-dynamic";

export default function StudentDocumentsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Student documents</h1>
        <p className="text-muted-foreground text-sm">
          Private documents issued or uploaded for your linked student account.
        </p>
      </header>
      <StudentDocumentsPanel />
    </main>
  );
}
