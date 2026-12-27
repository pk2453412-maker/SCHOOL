import { BillingDirectory } from "@/features/platform/billing-directory";
import { billingStatuses } from "@/features/platform/billing-filters";
import { SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import { z } from "zod";
import { AccessDeniedState, Badge, Button, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformInvoiceDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformInvoicesPage({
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
  const statuses: readonly string[] = billingStatuses.invoices;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = typeof query.status === "string" && statuses.includes(query.status) ? query.status : undefined;
  const filters = { ...(q && { q }), ...(record.success && { record: record.data }), ...(schoolId.success && { schoolId: schoolId.data }), ...(status && { status }) };
  const filterQuery = new URLSearchParams(filters).toString();
  const canRecord = await authorizePlatformPermission({ actor, permission: "platform.billing.payments.record" });
  const canVoid = await authorizePlatformPermission({ actor, permission: "platform.billing.invoices.void" });
  const canCreate = await authorizePlatformPermission({ actor, permission: "platform.billing.invoices.issue" });
  const pageSize = 50;
  let result;
  try { result = await getPlatformInvoiceDirectory(actor, { ...filters, page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader actions={canCreate.allowed ? <Button asChild><Link href="/admin/billing/workflows/invoice">Create invoice</Link></Button> : undefined} title="Invoices" description="Issued invoice snapshots, payments received, and outstanding balances." />
      <BillingDirectory kind="invoices" filters={filters} total={result.total} page={page} pageSize={pageSize} />
      {result.items.length === 0 ? <EmptyState title={page ? "No results on this page" : filterQuery ? "No matching invoices" : "No invoices"} description={page || filterQuery ? "Try another search or clear the filters." : "No billing invoices have been created yet."} /> : (
        <div className="space-y-3">
          {result.items.map((invoice) => {
            const total = BigInt(invoice.totalMinor);
            const paid = BigInt(invoice.paidMinor);
            const outstanding = ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) && total > paid ? total - paid : 0n;
            const snapshot = invoice.snapshot;
            const company = snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? snapshot.company : null;
            return (
              <Card className="billing-record" key={invoice.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0 flex-[1_1_15rem] space-y-1 break-words">
                    <p className="font-medium">{invoice.invoiceNumber}</p>
                    <p className="text-sm text-muted-foreground">{invoice.school.name} · {invoice.school.schoolCode}</p>
                    <p className="text-xs text-muted-foreground">
                      {invoice.issueDate ? "Issued " + formatBillingDate(invoice.issueDate) : "Created " + formatBillingDate(invoice.createdAt)}
                      {outstanding > 0n && " · Due " + formatBillingDate(invoice.dueDate)}
                    </p>
                  </div>
                  <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    <p>Total: <span className="font-medium">{formatBillingAmount(invoice.currency, total)}</span></p>
                    <p>Paid: <span className="font-medium">{formatBillingAmount(invoice.currency, paid)}</span></p>
                    <p>Due: <span className="font-medium">{formatBillingAmount(invoice.currency, outstanding)}</span></p>
                  </div>
                  <Badge variant={invoice.status === "PAID" ? "success" : invoice.status === "OVERDUE" ? "warning" : "secondary"}>{invoice.status.replaceAll("_", " ")}</Badge>
                  {canRecord.allowed && outstanding > 0n && <Button size="sm" asChild>
                    <Link href={"/admin/billing/workflows/payment?invoiceId=" + invoice.id}>Record payment</Link>
                  </Button>}
                  {company && typeof company === "object" && !Array.isArray(company) && (
                    <details className="w-full rounded-md border border-border p-2 text-sm">
                      <summary className="cursor-pointer font-medium">Invoice issuer</summary>
                      <div className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">
                        {[company.name, company.brand, company.header, company.tax, company.address].filter((value): value is string => typeof value === "string" && !!value).join("\n")}
                      </div>
                    </details>
                  )}
                  {canCreate.allowed && invoice.status === "DRAFT" && <CompanyRecordAction endpoint={"/api/platform/billing/invoices/" + invoice.id + "/issue"} title="Issue invoice" field="reason" fixed={{ invoiceId: invoice.id }} />}
                  {invoice.issueDate && <Link prefetch={false} className="text-sm text-primary hover:underline"
                    href={"/api/platform/billing/invoices/" + invoice.id + "/pdf"}>Download invoice PDF</Link>}
                  {canVoid.allowed && paid === 0n && ["DRAFT","ISSUED","OVERDUE"].includes(invoice.status) &&
                    <details className="w-full rounded border p-2"><summary className="cursor-pointer text-sm">Void unpaid invoice</summary>
                      <SchoolControlForm endpoint="/api/platform/billing/invoices/void" label="Void invoice"
                        payload={{ invoiceId: invoice.id }} booleanFields={["confirm"]}
                        fields={<SchoolChangeConfirmation text="Void this invoice and keep it in billing history." />} />
                    </details>}
                </CardContent>
              </Card>
            );
          })}
          <PlatformBillingPagination basePath={"/admin/billing/invoices" + (filterQuery ? "?" + filterQuery : "")} page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
