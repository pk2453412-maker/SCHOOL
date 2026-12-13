import { StudentLearningPanel } from "@/features/self-service/StudentLearningPanel";

export const dynamic = "force-dynamic";

export default function StudentLearningPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My learning</h1>
        <p className="text-muted-foreground text-sm">
          Published lessons and course materials are limited to your active enrollment. Private
          videos stream only through the authorized school endpoint.
        </p>
      </header>
      <StudentLearningPanel />
    </main>
  );
}
