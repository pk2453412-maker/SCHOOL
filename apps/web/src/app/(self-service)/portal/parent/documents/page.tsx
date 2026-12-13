import { ParentDocumentsPanel } from "@/features/self-service/ParentDocumentsPanel";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";

export const dynamic = "force-dynamic";

export default async function ParentDocumentsPage() {
  const data = await getSelfServiceHome();
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Children’s documents</h1>
        <p className="text-muted-foreground text-sm">
          Access only verified reports and issued certificates explicitly shared by your school.
        </p>
      </header>
      <ParentDocumentsPanel
        children={data.identities.children
          .filter((child) => child.can_access_documents || child.can_access_academics)
          .map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
            canAccessDocuments: child.can_access_documents,
            canAccessAcademics: child.can_access_academics,
          }))}
      />
    </main>
  );
}
