import Link from "next/link";
import { z } from "zod";
import { AccessDeniedState, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformCreditNotes, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";

export default async function CreditNotesPage({ searchParams }: { searchParams: Promise<{ page?: string; schoolId?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const schoolId = z.uuid().safeParse(query.schoolId).data;
  const page = Math.min(10000, parseBillingPage(query.page));
  const path = "/admin/billing/credit-notes" + (schoolId ? "?schoolId=" + schoolId : "");
  try {
    const result = await getPlatformCreditNotes(actor, { schoolId, page });
    return <PageContainer className="space-y-4">
      <PageHeader title="Credit notes" description="Issued invoice adjustments and their original invoices." />
      {result.rows.length ? <Card><CardContent className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr className="border-b">{["Credit note", "Invoice", "Issued", "Amount", "Reason"].map((name) =>
            <th className="p-2" key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody className="divide-y">{result.rows.map((row) => <tr key={row.id}>
            <td className="p-2 font-medium">{row.creditNumber}</td>
            <td className="p-2"><Link className="text-primary hover:underline" href={"/admin/billing/invoices?record=" + row.invoice.id}>{row.invoice.invoiceNumber}</Link></td>
            <td className="p-2">{formatBillingDate(row.issuedAt)}</td>
            <td className="p-2 whitespace-nowrap">{formatBillingAmount(row.currency, row.amountMinor)}</td>
            <td className="p-2">{row.reason}</td>
          </tr>)}</tbody>
        </table>
      </CardContent></Card> : <EmptyState title="No credit notes" description="Issued credit notes will appear here." />}
      <PlatformBillingPagination basePath={path} page={page} pageSize={result.size} total={result.total} />
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
