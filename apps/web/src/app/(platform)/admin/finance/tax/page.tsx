import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyFinanceError, listCompanyTaxRecords } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyTaxRecordsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const records = await listCompanyTaxRecords(actor);
    return <PageContainer className="space-y-5">
      <PageHeader title="Tax records" description="Record configured tax periods, payment references and review status without applying unverified rates or filing returns." />
      <Card><CardHeader><CardTitle>Add a tax record</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-tax-records" label="Save tax record" reset fields={<>
          <ControlField name="taxKind" label="Tax type or component code" required />
          <ControlField name="taxPeriod" label="Reporting period" required />
          <ControlField name="dueDate" label="Due date (optional)" type="date" />
          <ControlField name="currency" label="Currency" value="INR" required />
          <ControlField name="amountMinor" label="Recorded amount in paise (optional)" />
          <ControlField name="externalReference" label="Payment, credit or debit note reference (optional)" />
          <ControlField name="notes" label="Notes (optional)" />
        </>} />
        <p className="mt-3 text-xs text-muted-foreground">Amounts are records only. Tax entries do not change recognized income, expense journals or company liabilities until a separately reviewed accounting entry is posted.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Tax register</CardTitle></CardHeader><CardContent>
        {records.length ? <div className="grid gap-3">{records.map((record) => <article key={record.id} className="rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{record.taxKind} · {record.taxPeriod}</h2><p className="mt-1 text-sm text-muted-foreground">Due {record.dueDate ?? "date not configured"} · {record.amountMinor === null ? "amount not recorded" : formatBillingAmount(record.currency, record.amountMinor)}</p>{record.externalReference && <p className="mt-1 text-xs text-muted-foreground">Reference: {record.externalReference}</p>}</div><span className="rounded-full bg-muted px-2 py-1 text-xs">{record.status}</span></div>
          {record.status !== "FILED" && <div className="mt-3 flex flex-wrap gap-2">{(record.status === "DRAFT" ? ["DUE", "PAID"] : record.status === "DUE" ? ["PAID"] : ["FILED"]).map((nextStatus) => <div key={nextStatus} className="min-w-56 rounded-md border border-border p-2"><p className="mb-2 text-xs text-muted-foreground">Mark {nextStatus.toLowerCase()}</p><SchoolControlForm endpoint={`/api/platform/finance/company-tax-records/${record.id}`} method="PATCH" label={`Mark ${nextStatus.toLowerCase()}`} payload={{ status: nextStatus }} fields={<><ControlField name="externalReference" label="Reference (optional)" value={record.externalReference} /><ControlField name="notes" label="Notes (optional)" value={record.notes} /></>} /></div>)}</div>}
          <p className="mt-2 text-xs text-muted-foreground">Created {record.createdAt.toISOString().slice(0, 10)}</p>
        </article>)}</div> : <p className="text-sm text-muted-foreground">No tax records have been entered.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
