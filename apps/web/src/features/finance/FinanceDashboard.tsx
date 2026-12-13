"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  Receipt,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Badge,
  BarChartWidget,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardGrid,
  DashboardSkeleton,
  DonutChartWidget,
  InlineAlert,
  MetricCard,
} from "@arclivo/ui";
import { formatMinorString, minorStringToMajorNumber } from "./formatters";

export interface FinanceDashboardKpis {
  currency: string;
  feesCollectedTodayMinor: string;
  feesCollectedThisMonthMinor: string;
  totalOutstandingMinor: string;
  totalOverdueMinor: string;
  collectionPercentage: number;
  studentCreditBalanceMinor: string;
  schoolIncomeMinor: string;
  schoolExpensesMinor: string;
  netSurplusOrDeficitMinor: string;
  cashBalanceMinor: string;
  bankBalanceMinor: string;
  accountsReceivableMinor: string;
  accountsPayableMinor: string;
  latestPayrollTotalMinor: string;
  pendingSalaryPaymentsMinor: string;
  expensesAwaitingApprovalCount: number;
  pendingPaymentVerificationCount: number;
  pendingRefundCount: number;
}

export function FinanceDashboard({ initialData }: { initialData?: FinanceDashboardKpis | null }) {
  const [data, setData] = useState<FinanceDashboardKpis | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) return;
    let active = true;
    fetch("/api/v1/school/finance/dashboard")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok || j.error) throw new Error(j.error?.message ?? "Failed to load finance KPIs");
        if (active) setData(j.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load finance dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialData]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <InlineAlert variant="destructive" title="Financial dashboard unavailable">
        {error ?? "Unable to compute live treasury and fee receivables."}
      </InlineAlert>
    );
  }

  const currency = data.currency || "INR";
  const comparisonChart = [
    { label: "Fee Coll. (Month)", amount: minorStringToMajorNumber(data.feesCollectedThisMonthMinor) },
    { label: "Total Income", amount: minorStringToMajorNumber(data.schoolIncomeMinor) },
    { label: "Expenses", amount: minorStringToMajorNumber(data.schoolExpensesMinor) },
    { label: "Net Surplus", amount: minorStringToMajorNumber(data.netSurplusOrDeficitMinor) },
  ];

  const liquiditySlices = [
    { name: "Cash in Hand", value: Math.max(0, minorStringToMajorNumber(data.cashBalanceMinor)) },
    { name: "Bank Accounts", value: Math.max(0, minorStringToMajorNumber(data.bankBalanceMinor)) },
    { name: "Student Receivables", value: Math.max(0, minorStringToMajorNumber(data.accountsReceivableMinor)) },
  ];

  const hasAlerts =
    data.pendingPaymentVerificationCount > 0 ||
    data.expensesAwaitingApprovalCount > 0 ||
    data.pendingRefundCount > 0;

  return (
    <div className="space-y-6">
      {hasAlerts && (
        <InlineAlert variant="warning" title="Financial actions awaiting review">
          {`${data.pendingPaymentVerificationCount} payment(s) pending verification • ${data.expensesAwaitingApprovalCount} expense(s) awaiting approval • ${data.pendingRefundCount} pending refund(s)`}
        </InlineAlert>
      )}

      <DashboardGrid>
        <MetricCard
          title="Fees Collected Today"
          value={formatMinorString(data.feesCollectedTodayMinor, currency)}
          description="Verified payments settled today"
          icon={Receipt}
        />
        <MetricCard
          title="Monthly Fee Collection"
          value={formatMinorString(data.feesCollectedThisMonthMinor, currency)}
          description={`${data.collectionPercentage.toFixed(1)}% collection efficiency`}
          icon={TrendingUp}
        />
        <MetricCard
          title="Outstanding Student Dues"
          value={formatMinorString(data.totalOutstandingMinor, currency)}
          description={`Overdue: ${formatMinorString(data.totalOverdueMinor, currency)}`}
          icon={ShieldAlert}
        />
        <MetricCard
          title="Cash & Bank Liquidity"
          value={formatMinorString(
            BigInt(data.cashBalanceMinor || "0") + BigInt(data.bankBalanceMinor || "0"),
            currency,
          )}
          description={`Cash ${formatMinorString(data.cashBalanceMinor, currency)} • Bank ${formatMinorString(data.bankBalanceMinor, currency)}`}
          icon={Landmark}
        />
      </DashboardGrid>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Recognized Income (GL)</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {formatMinorString(data.schoolIncomeMinor, currency)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Posted Expenses (GL)</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {formatMinorString(data.schoolExpensesMinor, currency)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Student Advance Credits</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {formatMinorString(data.studentCreditBalanceMinor, currency)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Accounts Payable & Payroll Due</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {formatMinorString(
              BigInt(data.accountsPayableMinor || "0") + BigInt(data.pendingSalaryPaymentsMinor || "0"),
              currency,
            )}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border p-4 lg:col-span-2">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-base">Income, Fee Collections &amp; Expenses</CardTitle>
          </CardHeader>
          <BarChartWidget
            data={comparisonChart}
            xKey="label"
            series={[{ key: "amount", label: "Amount", color: "#4f46e5" }]}
            label="Finance income vs expense chart"
            valueFormat="currency"
            currencyCode={currency}
          />
        </Card>
        <Card className="border-border p-4">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-base">Asset Composition</CardTitle>
          </CardHeader>
          <DonutChartWidget
            data={liquiditySlices}
            label="Asset distribution chart"
            currencyCode={currency}
          />
        </Card>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Finance & Accounting Workspaces</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/portal/finance/fees/collect", label: "Collect Fees & Receipts", icon: Banknote, badge: "Cash / UPI / Card" },
            { href: "/portal/finance/fees/structures", label: "Fee Structures & Installments", icon: CreditCard, badge: "Versioned" },
            { href: "/portal/finance/fees/outstanding", label: "Outstanding & Aging", icon: ShieldAlert, badge: "30/60/90d" },
            { href: "/portal/finance/accounting/chart-of-accounts", label: "Chart of Accounts & GL", icon: Landmark, badge: "Double-Entry" },
            { href: "/portal/finance/accounting/journals", label: "Journals & Trial Balance", icon: FileSpreadsheet, badge: "Balanced" },
            { href: "/portal/finance/expenses", label: "Expenses & Vendors", icon: Building2, badge: `${data.expensesAwaitingApprovalCount} pending` },
            { href: "/portal/finance/reconciliation", label: "Bank Reconciliation & Cashbook", icon: CheckCircle2, badge: "CSV / XLSX" },
            { href: "/portal/payroll/process", label: "Employee Payroll Wizard", icon: Wallet, badge: "10-Step Run" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-indigo-500/60 hover:bg-muted/40"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <Badge variant="outline" className="text-[11px] font-normal">
                    {item.badge}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
