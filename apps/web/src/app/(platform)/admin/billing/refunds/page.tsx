import { BillingDirectory } from "@/features/platform/billing-directory";
import { billingStatuses } from "@/features/platform/billing-filters";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { ControlField, SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import { z } from "zod";
import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformRefundDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformRefundsPage({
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
  const statuses: readonly string[] = billingStatuses.refunds;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = typeof query.status === "string" && statuses.includes(query.status) ? query.status : undefined;
  const filters = { ...(q && { q }), ...(record.success && { record: record.data }), ...(schoolId.success && { schoolId: schoolId.data }), ...(status && { status }) };
  const filterQuery = new URLSearchParams(filters).toString();
  const canApprove = await authorizePlatformPermission({ actor, permission: "platform.billing.refunds.approve" });
  const pageSize = 50;
  let result;
  try { result = await getPlatformRefundDirectory(actor, { ...filters, page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Refunds" description="Requested, approved, and reconciled refunds across school payments." />
      <BillingDirectory kind="refunds" filters={filters} total={result.total} page={page} pageSize={pageSize} />
      {result.items.length === 0 ? <EmptyState title={page ? "No results on this page" : filterQuery ? "No matching refunds" : "No refunds"} description={page || filterQuery ? "Try another search or clear the filters." : "No refund records exist yet."} /> : (
        <div className="space-y-3">
          {result.items.map((refund) => (
            <Card className="billing-record" key={refund.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-[1_1_15rem] space-y-1 break-words">
                  <p className="font-medium">{refund.payment.school.name} · {refund.payment.school.schoolCode}</p>
                  <p className="text-sm text-muted-foreground">{refund.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    {refund.payment.provider} · {refund.payment.method.replaceAll("_", " ")} · Requested {formatBillingDate(refund.createdAt)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatBillingAmount(refund.currency, refund.amountMinor)}</p>
                <Badge variant={refund.status === "COMPLETED" ? "success" : "secondary"}>{refund.status.replaceAll("_", " ")}</Badge>
                {canApprove.allowed && refund.status === "REQUESTED" && refund.requestedBy !== actor.userId &&
                  <CompanyRecordAction endpoint={"/api/platform/billing/refunds/" + refund.id + "/approve"} title="Approve refund" field="reason" />}
                {canApprove.allowed && refund.status === "APPROVED" && refund.payment.provider === "MANUAL" &&
                  <details className="w-full rounded border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Record completed manual refund</summary>
                    <SchoolControlForm endpoint="/api/platform/billing/refunds/settle" label="Reconcile refund and issue credit note"
                      payload={{ refundId: refund.id }} booleanFields={["confirm"]}
                      fields={<><ControlField name="reference" label="Bank settlement reference" required />
                        <SchoolChangeConfirmation text="I verified that the refund has already cleared and matches the approved amount." /></>} />
                  </details>}
              </CardContent>
            </Card>
          ))}
          <PlatformBillingPagination basePath={"/admin/billing/refunds" + (filterQuery ? "?" + filterQuery : "")} page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
