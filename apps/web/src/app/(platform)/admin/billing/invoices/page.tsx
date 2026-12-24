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
  searchParams: Promise<{ page?: string | string[]; record?: string; schoolId?: string; status?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const page = parseBillingPage(query.page);
  const record = z.uuid().safeParse(query.record);
  const schoolId = z.uuid().safeParse(query.schoolId);
  const statuses = ["outstanding"];
  const status = typeof query.status === "string" && statuses.includes(query.status) ? query.status : undefined;
  const filters = { ...(record.success && { record: record.data }), ...(schoolId.success && { schoolId: schoolId.data }), ...(status && { status }) };
  const filterQuery = new URLSearchParams(filters).toString();
  const canVoid = await authorizePlatformPermission({ actor, permission: "platform.billing.invoices.void" });
  const canCreate = await authorizePlatformPermission({ actor, permission: "platform.billing.invoices.issue" });
  const pageSize = 50;
  let result;
  try { result = await getPlatformInvoiceDirectory(actor, { ...filters, page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader actions={canCreate.allowed ? <Button asChild><Link href="/admin/billing/workflows/invoice">Create invoice</Link></Button> : undefined} title="Invoices" description="Issued invoice snapshots, payments received, and outstanding balances." />
      {filterQuery && <Link href="/admin/billing/invoices" className="text-sm text-primary hover:underline">Clear filters</Link>}
      {result.items.length === 0 ? <EmptyState title="No invoices" description="No billing invoices have been created yet." /> : (
        <div className="space-y-3">
          {result.items.map((invoice) => {
            const total = BigInt(invoice.totalMinor);
            const paid = BigInt(invoice.paidMinor);
            const outstanding = total > paid ? total - paid : 0n;
            const snapshot = invoice.snapshot;
            const company = snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? snapshot.company : null;
            return (
              <Card key={invoice.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-56 space-y-1">
                    <p className="font-medium">{invoice.invoiceNumber}</p>
                    <p className="text-sm text-muted-foreground">{invoice.school.name} · {invoice.school.schoolCode}</p>
                    <p className="text-xs text-muted-foreground">
                      Issued {formatBillingDate(invoice.issueDate ?? invoice.createdAt)} · Due {formatBillingDate(invoice.dueDate)}
                    </p>
                  </div>
                  <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    <p>Total: <span className="font-medium">{formatBillingAmount(invoice.currency, total)}</span></p>
                    <p>Paid: <span className="font-medium">{formatBillingAmount(invoice.currency, paid)}</span></p>
                    <p>Due: <span className="font-medium">{formatBillingAmount(invoice.currency, outstanding)}</span></p>
                  </div>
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
                  <Badge variant={invoice.status === "PAID" ? "success" : "secondary"}>{invoice.status.replaceAll("_", " ")}</Badge>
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
