import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformInvoiceDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export default async function PlatformInvoicesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await getPlatformInvoiceDirectory(actor, { page: 0, pageSize: 50 }); }
  catch (error) { if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Invoices" description="Immutable issued invoice snapshots and outstanding balances." />
      {result.items.length === 0 ? <EmptyState title="No invoices" description="No billing invoices have been created." /> : (
        <div className="grid gap-3">{result.items.map((invoice) => (
          <Card key={invoice.id}><CardContent className="flex items-center justify-between gap-3 p-4">
            <div><p className="font-medium">{invoice.invoiceNumber}</p><p className="text-sm text-muted-foreground">{invoice.school.name} · {invoice.currency} {invoice.totalMinor}</p></div>
            <Badge variant={invoice.status === "PAID" ? "success" : "secondary"}>{invoice.status}</Badge>
          </CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
