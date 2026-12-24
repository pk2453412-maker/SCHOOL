import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyVendorPaymentForm } from "@/features/platform/company-finance-record-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyVendorBills, listCompanyVendors } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyVendorsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, vendors, bills] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyVendors(actor), listCompanyVendorBills(actor)]);
    return <PageContainer className="space-y-5"><PageHeader title="Company vendors and payables" description="Track supplier bills and record payments only after an existing bank transfer is confirmed." />
      <section className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Add vendor</CardTitle></CardHeader><CardContent>
          <SchoolControlForm endpoint="/api/platform/finance/company-vendors" label="Save vendor" reset fields={<>
            <ControlField name="vendorCode" label="Vendor code" required />
            <ControlField name="name" label="Vendor name" required />
            <ControlField name="email" label="Email" type="email" />
            <ControlField name="phone" label="Phone" />
            <ControlField name="taxRegistration" label="Tax registration (optional)" />
            <ControlField name="paymentTermsDays" label="Payment terms in days" type="number" value="30" required />
            <ControlField name="notes" label="Notes" />
          </>} />
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Record vendor bill</CardTitle></CardHeader><CardContent>
          <SchoolControlForm endpoint="/api/platform/finance/company-vendor-bills" label="Record bill" reset fields={<>
            <ControlField name="vendorId" label="Vendor" required options={vendors.filter((vendor) => vendor.status === "ACTIVE").map((vendor) => [vendor.id, vendor.name] as const)} />
            <ControlField name="vendorInvoiceNumber" label="Supplier invoice number" required />
            <ControlField name="categoryId" label="Expense category" required options={finance.categories.map((category) => [category.id, category.name] as const)} />
            <ControlField name="description" label="Description" required />
            <ControlField name="issueDate" label="Issue date" type="date" required />
            <ControlField name="dueDate" label="Due date" type="date" required />
            <ControlField name="currency" label="Currency" value="INR" required />
            <ControlField name="amountMinor" label="Total in paise (₹1 = 100 paise)" type="text" required />
          </>} />
        </CardContent></Card>
      </section>
      <Card><CardHeader><CardTitle>Vendor bill register</CardTitle></CardHeader><CardContent>
        {bills.length ? <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Vendor / invoice</th><th className="py-2 pr-3">Due</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Total</th><th className="py-2 text-right">Remaining</th><th className="py-2 pl-3">Record payment</th></tr></thead><tbody>{bills.map((bill) => { const remaining = (BigInt(bill.totalMinor) - BigInt(bill.paidMinor)).toString(); return <tr key={bill.id} className="border-b align-top last:border-0"><td className="py-2 pr-3"><p className="font-medium">{bill.vendorName}</p><p className="text-xs text-muted-foreground">{bill.vendorInvoiceNumber}</p></td><td className="py-2 pr-3">{bill.dueDate.toISOString().slice(0, 10)}</td><td className="py-2 pr-3">{bill.status}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(bill.currency, bill.totalMinor)}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(bill.currency, remaining)}</td><td className="min-w-[270px] py-2 pl-3">{bill.status !== "PAID" && bill.status !== "VOID" && <CompanyVendorPaymentForm billId={bill.id} currency={bill.currency} accounts={finance.accounts} />}</td></tr>; })}</tbody></table></div> : <p className="text-sm text-muted-foreground">No vendor bills have been recorded.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Company vendor directory</CardTitle></CardHeader><CardContent><div className="flex flex-wrap gap-2">{vendors.length ? vendors.map((vendor) => <span key={vendor.id} className="rounded-full border border-border px-3 py-1 text-sm">{vendor.name} · {vendor.vendorCode} · {vendor.status}</span>) : <p className="text-sm text-muted-foreground">No company vendors are recorded.</p>}</div></CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
