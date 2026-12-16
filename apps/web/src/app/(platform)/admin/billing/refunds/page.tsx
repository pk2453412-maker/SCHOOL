import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformRefundDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformRefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = parseBillingPage((await searchParams).page);
  const pageSize = 50;
  let result;
  try { result = await getPlatformRefundDirectory(actor, { page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Refunds" description="Requested, approved, and reconciled refunds across school payments." />
      {result.items.length === 0 ? <EmptyState title="No refunds" description="No refund records exist yet." /> : (
        <div className="space-y-3">
          {result.items.map((refund) => (
            <Card key={refund.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-56 space-y-1">
                  <p className="font-medium">{refund.payment.school.name} · {refund.payment.school.schoolCode}</p>
                  <p className="text-sm text-muted-foreground">{refund.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    {refund.payment.provider} · {refund.payment.method.replaceAll("_", " ")} · Requested {formatBillingDate(refund.createdAt)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatBillingAmount(refund.currency, refund.amountMinor)}</p>
                <Badge variant={refund.status === "COMPLETED" ? "success" : "secondary"}>{refund.status.replaceAll("_", " ")}</Badge>
              </CardContent>
            </Card>
          ))}
          <PlatformBillingPagination basePath="/admin/billing/refunds" page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
