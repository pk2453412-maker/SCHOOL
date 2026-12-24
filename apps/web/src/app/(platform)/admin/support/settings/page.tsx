import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { SupportSlaPolicyEditor } from "@/features/support/SupportSlaPolicyEditor";
import type { SupportSlaPolicyView } from "@/features/support/SupportSlaPolicyEditor";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportSlaPolicies, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function PlatformSupportSettingsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let policies: SupportSlaPolicyView[];
  try {
    policies = await listPlatformSupportSlaPolicies(actor);
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return <PageContainer className="space-y-5">
    <PageHeader title="Support settings" description="Set response and resolution targets used when new support tickets are created." />
    <InlineAlert variant="info">Targets currently measure elapsed minutes. Working-hour schedules, holidays, and waiting-for-customer pause rules do not adjust these deadlines yet. Existing tickets keep their original SLA snapshot.</InlineAlert>
    <SupportSlaPolicyEditor policies={policies} />
  </PageContainer>;
}
