import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyRecurringExpenses, listCompanyVendors } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyRecurringExpensesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, recurring, vendors] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyRecurringExpenses(actor), listCompanyVendors(actor)]);
    return <PageContainer className="space-y-5"><PageHeader title="Recurring company expenses" description="Schedules create idempotent unpaid expense journals from the company finance worker." />
      <Card><CardHeader><CardTitle>Add recurring expense</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-recurring-expenses" label="Save recurring expense" reset fields={<>
          <ControlField name="name" label="Schedule name" required />
          <ControlField name="categoryId" label="Expense category" required options={finance.categories.map((category) => [category.id, category.name] as const)} />
          <ControlField name="vendorId" label="Vendor (optional)" options={vendors.filter((vendor) => vendor.status === "ACTIVE").map((vendor) => [vendor.id, vendor.name] as const)} />
          <ControlField name="description" label="Expense description" required />
          <ControlField name="amountMinor" label="Amount per period in paise" type="text" required />
          <ControlField name="currency" label="Currency" value="INR" required />
          <ControlField name="cadence" label="Cadence" required options={["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]} />
          <ControlField name="nextDueDate" label="Next due date" type="date" required />
        </>} />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Recurring expense schedules</CardTitle></CardHeader><CardContent>
        {recurring.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Schedule</th><th className="py-2 pr-3">Category / vendor</th><th className="py-2 pr-3">Cadence</th><th className="py-2 pr-3">Next due</th><th className="py-2 text-right">Amount</th><th className="py-2 pl-3">Status</th></tr></thead><tbody>{recurring.map((item) => <tr key={item.id} className="border-b last:border-0"><td className="py-2 pr-3"><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.description}</p></td><td className="py-2 pr-3">{item.category}{item.vendor ? ` · ${item.vendor}` : ""}</td><td className="py-2 pr-3">{item.cadence}</td><td className="py-2 pr-3">{item.nextDueDate.toISOString().slice(0, 10)}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(item.currency, item.amountMinor)}</td><td className="py-2 pl-3">{item.active ? "Active" : "Paused"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No recurring expense schedules have been set.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">Generated expenses are posted to accounts payable. The worker never starts a bank transfer. Each due occurrence has a unique source key to prevent duplicate journals.</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
