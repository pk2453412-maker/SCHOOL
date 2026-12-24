import Link from "next/link";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialReportsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const reports = [
    { label: "Journal register CSV", href: "/api/platform/finance/reports/journal-register", detail: "Posted and draft company journals with balanced debit and credit totals." },
    { label: "Recorded company profit and loss", href: "/admin/finance/profit-loss", detail: "Company expenses and entered company income only." },
    { label: "Company cash flow", href: "/admin/finance/cash-flow", detail: "Recorded cash and bank journal movements." },
    { label: "Company balance sheet", href: "/admin/finance/balance-sheet", detail: "Posted company asset, liability and equity journal balances." },
    { label: "Company budgets", href: "/admin/finance/budgets", detail: "Budget limits and actual posted expense utilization." },
    { label: "Tax records", href: "/admin/finance/taxes", detail: "Tax periods, recorded amounts and payment references." },
    { label: "Bank reconciliation", href: "/admin/finance/reconciliation", detail: "Imported statement balances and exact company journal matches." },
    { label: "Financial calendar", href: "/admin/finance/calendar", detail: "Recorded tax due dates, vendor bills and finance periods." },
    { label: "Audit history", href: "/admin/finance/audit", detail: "Append-only company finance change history." },
    { label: "Forecasts and break-even", href: "/admin/finance/analytics", detail: "Ledger run-rate projections and explicit planning scenarios." },
  ];
  return <PageContainer className="space-y-5">
    <PageHeader title="Financial reports and exports" description="Open source-backed company reports or export the journal register for accountant review." />
    <div className="grid gap-3 md:grid-cols-2">{reports.map((report) => <Card key={report.label}><CardHeader><CardTitle>{report.label}</CardTitle></CardHeader><CardContent>
      <p className="text-sm text-muted-foreground">{report.detail}</p>
      <Link className="mt-3 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href={report.href}>
        {report.href.endsWith(".csv") ? "Download CSV" : "Open report"}
      </Link>
    </CardContent></Card>)}</div>
    <p className="text-xs text-muted-foreground">The CSV includes up to 100,000 journal rows and protects spreadsheet cells from formula execution. Data is limited to company journals and does not include school ERP finance records.</p>
  </PageContainer>;
}
