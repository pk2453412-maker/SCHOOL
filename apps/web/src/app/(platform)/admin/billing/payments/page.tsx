import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformPaymentDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = parseBillingPage((await searchParams).page);
  const pageSize = 50;
  let result;
  try { result = await getPlatformPaymentDirectory(actor, { page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Payments" description="Captured payments and manual payments awaiting independent verification." />
      {result.items.length === 0 ? <EmptyState title="No payments" description="No payment records exist yet." /> : (
        <div className="space-y-3">
          {result.items.map((payment) => (
            <Card key={payment.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-56 space-y-1">
                  <p className="font-medium">{payment.school.name} · {payment.school.schoolCode}</p>
                  <p className="text-sm text-muted-foreground">
                    {payment.provider} · {payment.method.replaceAll("_", " ")} · {formatBillingDate(payment.capturedAt ?? payment.createdAt)}
                  </p>
                  {payment.manual?.transactionRef && (
                    <p className="text-xs text-muted-foreground">Reference: {payment.manual.transactionRef}</p>
                  )}
                </div>
                <p className="font-semibold tabular-nums">{formatBillingAmount(payment.currency, payment.amountMinor)}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={payment.status === "CAPTURED" ? "success" : "secondary"}>{payment.status.replaceAll("_", " ")}</Badge>
                  {payment.manual && payment.manual.status !== "VERIFIED" && (
                    <Badge variant={payment.manual.status === "PENDING_VERIFICATION" ? "outline" : "secondary"}>
                      {payment.manual.status.replaceAll("_", " ")}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          <PlatformBillingPagination basePath="/admin/billing/payments" page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
