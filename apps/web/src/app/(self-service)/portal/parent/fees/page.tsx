import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { ParentFinanceCenter } from "@/features/self-service/ParentFinanceCenter";

export const dynamic = "force-dynamic";

export default async function ParentFeesPage() {
  const data = await getSelfServiceHome();
  const children = data.availableWorkspaces.includes("PARENT")
    ? data.identities.children.filter((child) => child.can_access_fees)
    : [];
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Children’s fees</h1>
        <p className="text-muted-foreground text-sm">
          Read-only balances for verified relationships with fee access.
        </p>
      </header>
      {children.length ? (
        <ParentFinanceCenter
          students={children.map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
          }))}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No fee access</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              No verified child relationship allows fee access.
            </p>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
