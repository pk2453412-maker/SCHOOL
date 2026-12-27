import Link from "next/link";
import { ArrowUpRight, CircleDollarSign } from "lucide-react";
import { Card } from "@arclivo/ui";
import type { getCompanyFinanceStatement } from "@/server/platform/company-finance.service";
import { formatBillingAmount } from "./billing-format";
import { financeHref, type FinancePeriod } from "./finance-period";

type Statement = Awaited<ReturnType<typeof getCompanyFinanceStatement>>;

export function FinanceStatement({ period, rows, detailed = false }: {
  period: FinancePeriod; rows: Statement; detailed?: boolean;
}) {
  return <div className="space-y-5">
    {!rows.length && <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#102e53] p-6 text-white">
      <CircleDollarSign size={32} className="text-[#ffca62]" aria-hidden="true" />
      <div className="mr-auto">
        <h2 className="font-semibold">No financial activity for this period</h2>
        <p className="mt-1 text-sm text-slate-200">Change the dates or currency to find earlier entries.</p>
      </div>
      <Link href={financeHref("transactions", period)} className="rounded-lg bg-[#ffca62] px-4 py-2 text-sm font-semibold text-[#102849]">View journal</Link>
    </section>}
    {rows.map((r) => {
      const money = (value: string) => formatBillingAmount(r.currency, value);
      return <section key={r.currency} aria-label={r.currency + " financial activity"} className="grid min-w-0 gap-4 xl:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 rounded-2xl bg-[#102e53] p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ffda91]">Recorded {BigInt(r.result) < 0n ? "loss" : "result"} · {r.currency}</h2>
            <Link className="inline-flex items-center gap-1 text-sm hover:underline" href={financeHref(detailed ? "transactions" : "profit-loss", period)}>
              {detailed ? "View journal" : "View P&L"} <ArrowUpRight size={15} />
            </Link>
          </div>
          <p className="mb-5 mt-2 break-words text-3xl font-semibold tabular-nums">{money(r.result)}</p>
          <dl className="divide-y divide-white/15 text-sm">
            <Line name="Posted income" amount={money(r.income)} href={financeHref("income", period)} />
            <Line name="Less posted expenses" amount={money(r.expenses)} href={financeHref("expenses", period)} />
            <Line name="Less partner commissions" amount={money(r.commissions)} />
          </dl>
        </div>
        <Card className="min-w-0 p-5 sm:p-6">
          <h2 className="font-semibold">Subscription activity</h2>
          <dl className="mt-3 divide-y divide-border text-sm">
            <Line name="Captured payments" amount={money(r.collections)} />
            <Line name="Completed refunds" amount={money(r.refunds)} />
            <Line name="Net collections" amount={money(r.netCollections)} />
            <Line name="Still due on period invoices" amount={money(r.receivables)} href={financeHref("receivables", period)} />
          </dl>
        </Card>
      </section>;
    })}
    <p className="text-sm leading-6 text-muted-foreground">
      The recorded result deducts posted company expenses and accrued partner commissions from posted income.
      Subscription collections and unpaid invoices are shown separately. Revenue recognition is incomplete, so this is a partial P&amp;L.
    </p>
  </div>;
}

function Line({ name, amount, href }: { name: string; amount: string; href?: string }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
    <dt>{href ? <Link href={href} className="inline-flex items-center gap-1 hover:underline">{name}<ArrowUpRight size={14} aria-hidden="true" /></Link> : name}</dt>
    <dd className="min-w-0 break-words font-semibold tabular-nums">{amount}</dd>
  </div>;
}
