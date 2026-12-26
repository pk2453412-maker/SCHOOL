import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PartnerReminders } from "@/features/sales/PartnerReminders";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerNotificationsWorkspace } from "@/features/sales/SalesPartnerNotificationsWorkspace";

export const dynamic = "force-dynamic";

export default async function PartnerNotificationsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return null;
  return <PageContainer className="space-y-5">
    <PageHeader title="Notifications" description="Company updates published for Sales Partners." />
    <PartnerReminders owner={actor.userId} publicKey={process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "true" && process.env.VAPID_PRIVATE_KEY && process.env.REDIS_URL ? process.env.VAPID_PUBLIC_KEY : undefined} />
    <SalesPartnerNotificationsWorkspace />
  </PageContainer>;
}
