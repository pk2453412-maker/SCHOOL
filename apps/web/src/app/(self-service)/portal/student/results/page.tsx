import { StudentResultsPanel } from "@/features/self-service/StudentResultsPanel";

export const dynamic = "force-dynamic";

export default function StudentPublishedResultsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Published results</h1>
        <p className="text-muted-foreground text-sm">
          Official results released for your student account.
        </p>
      </header>
      <StudentResultsPanel />
    </main>
  );
}
