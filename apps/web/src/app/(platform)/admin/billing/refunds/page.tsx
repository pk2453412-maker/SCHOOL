import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformRefundDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export default async function PlatformRefundsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await getPlatformRefundDirectory(actor, { page: 0, pageSize: 50 }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Refunds" description="Requested, approved, and reconciled refund records." />
      {result.items.length === 0 ? <EmptyState title="No refunds" description="No refund records exist." /> : (
        <div className="grid gap-3">{result.items.map((refund) => (
          <Card key={refund.id}><CardContent className="flex items-center justify-between gap-3 p-4">
            <div><p className="font-medium">{refund.currency} {refund.amountMinor}</p><p className="text-sm text-muted-foreground">{refund.reason}</p></div>
            <Badge variant={refund.status === "COMPLETED" ? "success" : "secondary"}>{refund.status}</Badge>
          </CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
