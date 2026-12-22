import { redirect } from "next/navigation";
import { isAssignedTransportWorkspace } from "@/server/operations/transport.service";
import { OperationsServiceError } from "@/server/operations/operations-auth";
import { TransportPortalView } from "@/features/operations/TransportPortalSections";

export const dynamic = "force-dynamic";

export default async function Page() {
  const assigned = await isAssignedTransportWorkspace().catch((error: unknown) => {
    if (error instanceof OperationsServiceError) return false;
    throw error;
  });
  if (assigned) redirect("/portal/transport/driver");
  return <TransportPortalView section="overview" />;
}
