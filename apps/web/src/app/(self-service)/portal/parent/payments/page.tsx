import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { ParentFinanceCenter } from "@/features/self-service/ParentFinanceCenter";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { PortalLocalizedHeader } from "@/features/self-service/PortalLocaleProvider";

export const dynamic = "force-dynamic";

export default async function ParentPaymentsPage({ searchParams }: { searchParams: Promise<{ cashfree_order_id?: string }> }) {
  const { cashfree_order_id: cashfreeProviderOrderId } = await searchParams;
  const data = await getSelfServiceHome();
  const children = data.availableWorkspaces.includes("PARENT")
    ? data.identities.children
        .filter((child) => child.can_access_fees)
        .map((child) => ({
          id: child.id,
          name: child.name,
          admissionNumber: child.admission_number,
        }))
    : [];
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <PortalLocalizedHeader title="Fee history and receipts" description="Verified payments and invoices for children whose active guardian relationship grants fee access." />
      {children.length ? (
        <ParentFinanceCenter children={children} cashfreeProviderOrderId={cashfreeProviderOrderId} />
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
