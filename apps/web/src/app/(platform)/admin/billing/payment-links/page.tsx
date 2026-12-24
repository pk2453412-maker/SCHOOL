import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PaymentLinkWorkspace } from "@/features/platform/payment-link-workspace";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformPaymentLinkDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export default async function PlatformPaymentLinksPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let data;
  try { data = await getPlatformPaymentLinkDirectory(actor); }
  catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title="Payment links" description="Issue invoice-bound hosted payment links, track collection, and cancel unpaid links." />
    <PaymentLinkWorkspace payableInvoices={data.payableInvoices} items={data.items} />
  </PageContainer>;
}
