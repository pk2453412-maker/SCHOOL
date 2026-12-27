import { ParentFinanceCenter } from "@/features/self-service/ParentFinanceCenter";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import {
  ParentEmptyState,
  ParentPageHeader,
  ParentSection,
} from "@/features/parent-portal/ParentPrimitives";

export const dynamic = "force-dynamic";

export default async function ParentPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ cashfree_order_id?: string; orderId?: string }>;
}) {
  const { cashfree_order_id: cashfreeProviderOrderId, orderId } = await searchParams;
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
    <div className="max-w-5xl space-y-5">
      <ParentPageHeader
        title="Payments & Receipts"
        subtitle="Verified payment history, pending online orders, and official downloadable receipts."
      />
      {children.length ? (
        <ParentFinanceCenter
          students={children}
          paymentsFirst
          resumeOrderId={typeof orderId === "string" ? orderId : undefined}
          cashfreeProviderOrderId={
            typeof cashfreeProviderOrderId === "string" ? cashfreeProviderOrderId : undefined
          }
        />
      ) : (
        <ParentSection title="Fee access unavailable">
          <ParentEmptyState
            title="No fee access"
            description="No verified child relationship allows fee access on this account."
          />
        </ParentSection>
      )}
    </div>
  );
}
