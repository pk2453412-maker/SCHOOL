import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyFinanceError, listCompanyFinancialPeriods } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialPeriodsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const periods = await listCompanyFinancialPeriods(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Company financial periods" description="Close periods to prevent new journal postings; reopen decisions retain a required audit reason." />
      <Card><CardHeader><CardTitle>Create financial period</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-periods" label="Create period" reset fields={<>
          <ControlField name="name" label="Period name" required />
          <ControlField name="startDate" label="Starts on" type="date" required />
          <ControlField name="endDate" label="Ends on" type="date" required />
        </>} />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Financial period register</CardTitle></CardHeader><CardContent>
        {periods.length ? <div className="grid gap-3 sm:grid-cols-2">{periods.map((period) => <article key={period.id} className="rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{period.name}</h2><p className="mt-1 text-xs text-muted-foreground">{period.startDate.toISOString().slice(0, 10)} – {period.endDate.toISOString().slice(0, 10)}</p></div><span className="rounded-full bg-muted px-2 py-1 text-xs">{period.status}</span></div>
          <div className="mt-3 flex flex-wrap gap-2">{period.status === "OPEN" && <CompanyRecordAction endpoint={`/api/platform/finance/company-periods/${period.id}`} title="Review before close" field="reason" fixed={{ status: "UNDER_REVIEW" }} />}{period.status === "UNDER_REVIEW" && <><CompanyRecordAction endpoint={`/api/platform/finance/company-periods/${period.id}`} title="Return to open" field="reason" fixed={{ status: "OPEN" }} /><CompanyRecordAction endpoint={`/api/platform/finance/company-periods/${period.id}`} title="Close period" field="reason" fixed={{ status: "CLOSED" }} /></>}{period.status === "REOPENED" && <CompanyRecordAction endpoint={`/api/platform/finance/company-periods/${period.id}`} title="Close again" field="reason" fixed={{ status: "CLOSED" }} />}{period.status === "CLOSED" && <CompanyRecordAction endpoint={`/api/platform/finance/company-periods/${period.id}`} title="Reopen period" field="reason" fixed={{ status: "REOPENED" }} />}</div>
        </article>)}</div> : <p className="text-sm text-muted-foreground">No company financial periods exist yet. The first posted company entry opens its calendar year automatically.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
