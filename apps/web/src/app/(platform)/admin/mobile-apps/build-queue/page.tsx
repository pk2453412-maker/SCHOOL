import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { BuildQueueTable } from "@/features/mobile-admin/BuildOperationsPanels";

export const dynamic = "force-dynamic";

export default async function MobileAppsBuildQueuePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader
          title="Mobile build queue"
          description="Monitor queued, compiling, signed, completed, failed, and cancelled school Android builds."
        />
        <Button asChild variant="outline">
          <Link href="/admin/mobile-apps">Back to applications</Link>
        </Button>
      </div>
      <BuildQueueTable />
    </PageContainer>
  );
}
