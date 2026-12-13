import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformPaymentDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export default async function PlatformPaymentsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await getPlatformPaymentDirectory(actor, { page: 0, pageSize: 50 }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Payments" description="Captured payments and manual payments awaiting independent verification." />
      {result.items.length === 0 ? <EmptyState title="No payments" description="No payment records exist." /> : (
        <div className="grid gap-3">{result.items.map((payment) => (
          <Card key={payment.id}><CardContent className="flex items-center justify-between gap-3 p-4">
            <div><p className="font-medium">{payment.school.name}</p><p className="text-sm text-muted-foreground">{payment.provider} · {payment.method} · {payment.currency} {payment.amountMinor}</p></div>
            <Badge variant={payment.status === "CAPTURED" ? "success" : "secondary"}>{payment.status}</Badge>
          </CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
