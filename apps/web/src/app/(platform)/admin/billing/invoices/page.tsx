import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformInvoiceDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = parseBillingPage((await searchParams).page);
  const pageSize = 50;
  let result;
  try { result = await getPlatformInvoiceDirectory(actor, { page, pageSize }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Invoices" description="Issued invoice snapshots, payments received, and outstanding balances." />
      {result.items.length === 0 ? <EmptyState title="No invoices" description="No billing invoices have been created yet." /> : (
        <div className="space-y-3">
          {result.items.map((invoice) => {
            const total = BigInt(invoice.totalMinor);
            const paid = BigInt(invoice.paidMinor);
            const outstanding = total > paid ? total - paid : 0n;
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
                  <Badge variant={invoice.status === "PAID" ? "success" : "secondary"}>{invoice.status.replaceAll("_", " ")}</Badge>
                </CardContent>
              </Card>
            );
          })}
          <PlatformBillingPagination basePath="/admin/billing/invoices" page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
