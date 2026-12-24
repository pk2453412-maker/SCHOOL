import { randomUUID } from "node:crypto";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyAccountTransfers } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialAccountsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, transfers] = await Promise.all([
      getCompanyFinanceOverview(actor),
      listCompanyAccountTransfers(actor),
    ]);
    const currencyCounts = new Map<string, number>();
    for (const account of finance.accounts) currencyCounts.set(account.currency, (currencyCounts.get(account.currency) ?? 0) + 1);
    const transferableAccounts = finance.accounts.filter((account) => (currencyCounts.get(account.currency) ?? 0) >= 2);
    const activeAccounts = transferableAccounts.map((account) => [account.id, `${account.name} · ${account.currency}`] as const);
    return <PageContainer className="space-y-5"><PageHeader title="Company bank and cash accounts" description="Store masked account details and derive balances from recorded company journal entries." />
      <Card><CardHeader><CardTitle>Add company account</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-accounts" label="Add account" reset fields={<>
          <ControlField name="accountCode" label="Internal account code" required />
          <ControlField name="name" label="Display name" required />
          <ControlField name="accountKind" label="Account type" required options={[["BANK", "Bank account"], ["CASH", "Cash account"]] as const} />
          <ControlField name="currency" label="Currency" value="INR" required />
          <ControlField name="openingBalanceMinor" label="Opening balance in minor units (₹1 = 100 paise)" type="text" value="0" required />
          <ControlField name="bankName" label="Bank name (optional)" />
          <ControlField name="accountLast4" label="Account last four digits (optional)" />
          <ControlField name="notes" label="Notes" />
        </>} />
        <p className="mt-3 text-xs text-muted-foreground">The initial balance is zero until an audited opening balance is entered. Never enter a full bank account number here.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Transfer between company accounts</CardTitle></CardHeader><CardContent className="space-y-4">
        {activeAccounts.length >= 2 ? <SchoolControlForm endpoint="/api/platform/finance/company-transfers" label="Post internal transfer" payload={{ idempotencyKey: randomUUID() }} fields={<>
          <ControlField name="fromAccountId" label="Transfer from" required options={activeAccounts} />
          <ControlField name="toAccountId" label="Transfer to" required options={activeAccounts} />
          <ControlField name="transferDate" label="Transfer date" type="date" required />
          <ControlField name="amountMinor" label="Amount in minor units (₹1 = 100 paise)" type="text" required />
          <ControlField name="reference" label="Bank reference or note (optional)" />
        </>} /> : <p className="text-sm text-muted-foreground">Record at least two active company accounts in the same currency to post a transfer.</p>}
        <p className="text-xs text-muted-foreground">Transfers create a balanced company journal and must stay within one currency.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Recent internal transfers</CardTitle></CardHeader><CardContent>
        {transfers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">From</th><th className="py-2 pr-3">To</th><th className="py-2 pr-3">Reference</th><th className="py-2 text-right">Amount</th></tr></thead><tbody>{transfers.map((transfer) => <tr key={transfer.id} className="border-b border-border/60"><td className="py-2 pr-3 tabular-nums">{transfer.transferDate}</td><td className="py-2 pr-3">{transfer.fromAccount}</td><td className="py-2 pr-3">{transfer.toAccount}</td><td className="py-2 pr-3">{transfer.reference ?? "—"}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(transfer.currency, transfer.amountMinor)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company account transfers have been posted.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Recorded accounts</CardTitle></CardHeader><CardContent>
        {finance.accounts.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{finance.accounts.map((account) => <article key={account.id} className="rounded-lg border border-border p-4">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{account.name}</h2><p className="text-xs text-muted-foreground">{account.accountKind} · {account.accountCode}</p></div><span className="rounded-full bg-muted px-2 py-1 text-xs">{account.currency}</span></div>
          {account.accountKind === "BANK" && <p className="mt-2 text-sm text-muted-foreground">{account.accountCode}</p>}
          <p className="mt-3 text-xl font-semibold tabular-nums">{formatBillingAmount(account.currency, account.balanceMinor)}</p>
        </article>)}</div> : <p className="text-sm text-muted-foreground">No company bank or cash account is recorded.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
