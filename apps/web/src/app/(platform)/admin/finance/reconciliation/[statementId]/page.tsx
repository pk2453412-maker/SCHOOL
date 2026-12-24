import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyBankStatementDetail } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyStatementReconciliationDetailPage({ params, searchParams }: {
  params: Promise<{ statementId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const [{ statementId }, filters] = await Promise.all([params, searchParams]);
  const page = /^\d{1,6}$/.test(filters.page ?? "") ? Number(filters.page) : 0;
  try {
    const statement = await getCompanyBankStatementDetail(actor, statementId, page);
    return <PageContainer className="space-y-5">
      <Link className="text-sm text-primary underline-offset-4 hover:underline" href="/admin/finance/reconciliation">Back to reconciliation</Link>
      <PageHeader title={`Statement ${statement.statementReference}`} description={`${statement.accountName} · ${statement.startDate} to ${statement.endDate} · ${statement.status}`} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardHeader><CardTitle>Matched rows</CardTitle></CardHeader><CardContent className="text-2xl font-semibold tabular-nums">{statement.matchedCount}</CardContent></Card>
        <Card><CardHeader><CardTitle>Unmatched rows</CardTitle></CardHeader><CardContent className="text-2xl font-semibold tabular-nums">{statement.unmatchedCount}</CardContent></Card>
        <Card><CardHeader><CardTitle>Book difference</CardTitle></CardHeader><CardContent className="text-2xl font-semibold tabular-nums">{formatBillingAmount(statement.currency, statement.differenceMinor)}</CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Statement entries</CardTitle></CardHeader><CardContent>
        {statement.entries.length ? <div className="space-y-3">{statement.entries.map((entry) => <article key={entry.id} className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{entry.description}</p><p className="text-xs text-muted-foreground">{entry.transactionDate}{entry.externalReference ? ` · ${entry.externalReference}` : ""}</p></div>
            <p className="font-semibold tabular-nums">{entry.debitMinor !== "0" ? "Debit " : "Credit "}{formatBillingAmount(statement.currency, entry.debitMinor !== "0" ? entry.debitMinor : entry.creditMinor)}</p>
          </div>
          {entry.matchedJournalEntryId ? <p className="mt-2 text-xs text-muted-foreground">Matched to a posted company journal entry.</p> : entry.candidates.length ? <div className="mt-3">
            <SchoolControlForm endpoint={`/api/platform/finance/company-reconciliations/${statement.id}`} method="PATCH" label="Match journal entry" payload={{ statementEntryId: entry.id }} fields={<>
              <ControlField name="journalEntryId" label="Exact posted journal matches" required options={entry.candidates.map((candidate) => [candidate.journalEntryId,
                `${candidate.journalNumber} · ${candidate.journalDate.toISOString().slice(0, 10)} · ${candidate.description ?? "Company journal"}`] as const)} />
            </>} />
          </div> : <p className="mt-2 text-xs text-muted-foreground">No unmatched posted journal has the same account, date, currency and amount. Record or review the company transaction before completing reconciliation.</p>}
        </article>)}</div> : <p className="text-sm text-muted-foreground">No statement entries are on this page.</p>}
        {statement.totalEntryCount > statement.pageSize && <nav aria-label="Statement entry pages" className="mt-4 flex items-center justify-between text-sm">
          {statement.page > 0 ? <Link className="text-primary underline-offset-4 hover:underline" href={`/admin/finance/reconciliation/${statement.id}?page=${statement.page - 1}`}>Previous 100 rows</Link> : <span />}
          <span className="text-muted-foreground">Rows {statement.page * statement.pageSize + 1}–{Math.min((statement.page + 1) * statement.pageSize, statement.totalEntryCount)} of {statement.totalEntryCount}</span>
          {(statement.page + 1) * statement.pageSize < statement.totalEntryCount ? <Link className="text-primary underline-offset-4 hover:underline" href={`/admin/finance/reconciliation/${statement.id}?page=${statement.page + 1}`}>Next 100 rows</Link> : <span />}
        </nav>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) {
    if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof CompanyFinanceError && error.status === 404) notFound();
    throw error;
  }
}
