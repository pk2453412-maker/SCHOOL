import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { ParentFinanceCenter } from "@/features/self-service/ParentFinanceCenter";
import {
  ParentEmptyState,
  ParentPageHeader,
  ParentSection,
} from "@/features/parent-portal/ParentPrimitives";

export const dynamic = "force-dynamic";

export default async function ParentFeesPage() {
  const data = await getSelfServiceHome();
  const children = data.availableWorkspaces.includes("PARENT")
    ? data.identities.children.filter((child) => child.can_access_fees)
    : [];

  return (
    <div className="max-w-5xl space-y-5">
      <ParentPageHeader
        title="Fees & Dues"
        subtitle="Authoritative balances, installments, verified online payment, and official receipts."
      />
      {children.length ? (
        <ParentFinanceCenter
          students={children.map((child) => ({
            id: child.id,
            name: child.name,
            admissionNumber: child.admission_number,
          }))}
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
