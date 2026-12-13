import { ParentResultsPanel } from "@/features/self-service/ParentResultsPanel";
import { ParentHomeworkPanel } from "@/features/self-service/ParentHomeworkPanel";
import { ParentLearningPanel } from "@/features/self-service/ParentLearningPanel";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";

export const dynamic = "force-dynamic";

export default async function ParentAcademicsPage() {
  const data = await getSelfServiceHome();
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Children’s academics</h1>
        <p className="text-muted-foreground text-sm">
          Homework and published examination results for children linked to your verified account.
        </p>
      </header>
      <ParentResultsPanel
        children={data.identities.children
          .filter((child) => child.can_access_academics)
          .map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
          }))}
      />
      <ParentHomeworkPanel
        children={data.identities.children
          .filter((child) => child.can_access_academics)
          .map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
          }))}
      />
      <ParentLearningPanel
        children={data.identities.children
          .filter((child) => child.can_access_academics)
          .map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
          }))}
      />
    </main>
  );
}
