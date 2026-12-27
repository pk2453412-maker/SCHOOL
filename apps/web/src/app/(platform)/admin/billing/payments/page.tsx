import { BillingDirectory } from "@/features/platform/billing-directory";
import { billingStatuses } from "@/features/platform/billing-filters";
import { CompanyRefundForm } from "@/features/platform/company-refund-form";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import { z } from "zod";
import { AccessDeniedState, Badge, Button, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformPaymentDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; record?: string; schoolId?: string; q?: string; status?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const page = parseBillingPage(query.page);
  const record = z.uuid().safeParse(query.record);
  const schoolId = z.uuid().safeParse(query.schoolId);
  const statuses: readonly string[] = billingStatuses.payments;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = typeof query.status === "string" && statuses.includes(query.status) ? query.status : undefined;
  const filters = { ...(q && { q }), ...(record.success && { record: record.data }), ...(schoolId.success && { schoolId: schoolId.data }), ...(status && { status }) };
  const filterQuery = new URLSearchParams(filters).toString();
  const canCreate = await authorizePlatformPermission({ actor, permission: "platform.billing.payments.record" });
  const [canApprove, canRefund] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.billing.payments.approve" }),
    authorizePlatformPermission({ actor, permission: "platform.billing.refunds.request" }),
  ]);
  const pageSize = 50;
  let result;
  try { result = await getPlatformPaymentDirectory(actor, { ...filters, page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader actions={canCreate.allowed ? <Button asChild><Link href="/admin/billing/workflows/payment">Record manual payment</Link></Button> : undefined} title="Payments" description="Captured payments and manual payments awaiting independent verification." />
      <BillingDirectory kind="payments" filters={filters} total={result.total} page={page} pageSize={pageSize} />
      {result.items.length === 0 ? <EmptyState title={page ? "No results on this page" : filterQuery ? "No matching payments" : "No payments"} description={page || filterQuery ? "Try another search or clear the filters." : "No payment records exist yet."} /> : (
        <div className="space-y-3">
          {result.items.map((payment) => {
            const metadata = payment.metadata;
            const invoiceId = metadata && typeof metadata === "object" && !Array.isArray(metadata) && typeof metadata.invoiceId === "string" ? metadata.invoiceId : null;
            const reconciliationRequired = metadata && typeof metadata === "object" && !Array.isArray(metadata) && metadata.reconciliationRequired === true;
            return (
            <Card className="billing-record" key={payment.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-[1_1_15rem] space-y-1 break-words">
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
                  {reconciliationRequired && <Badge variant="outline">Reconciliation required</Badge>}
                  {payment.manual && payment.manual.status !== "VERIFIED" && (
                    <Badge variant={payment.manual.status === "PENDING_VERIFICATION" ? "outline" : "secondary"}>
                      {payment.manual.status.replaceAll("_", " ")}
                    </Badge>
                  )}
                </div>
                {canApprove.allowed && invoiceId && payment.manual?.status === "PENDING_VERIFICATION" && payment.manual.submittedBy !== actor.userId &&
                  <CompanyRecordAction endpoint={"/api/platform/billing/manual-payments/" + payment.id + "/approve"} title="Verify payment" field="reason" fixed={{ invoiceId }} />}
                {payment.capturedAt && !payment.reversedAt && ["CAPTURED", "REFUNDED"].includes(payment.status) &&
                  <Link prefetch={false} className="text-sm text-primary hover:underline"
                    href={"/api/platform/billing/payments/" + payment.id + "/receipt"}>Download receipt</Link>}
                {canRefund.allowed && payment.status === "CAPTURED" && payment.capturedAt && !payment.reversedAt && <CompanyRefundForm paymentId={payment.id} currency={payment.currency} available={payment.refundableMinor} />}
              </CardContent>
            </Card>
          ); })}
          <PlatformBillingPagination basePath={"/admin/billing/payments" + (filterQuery ? "?" + filterQuery : "")} page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
