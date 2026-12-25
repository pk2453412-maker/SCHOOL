import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import {
  getFinanceDashboardSummary,
  getOutstandingFeesAndAging,
  listFeeCategoriesAndStructures,
} from "@/server/finance/fees.service";
import {
  getBudgetsAndVariance,
  getCashbookAndBankbook,
  getGeneralLedger,
  getTrialBalanceAndStatements,
  listAccountingJournals,
  listChartOfAccounts,
  listExpensesAndIncome,
  listFinancialYearsAndPeriods,
} from "@/server/finance/accounting.service";
import { FinanceDashboard } from "./FinanceDashboard";
import {
  FeeCollectionDesk,
  FeeDiscountEditor,
  FeeInvoiceTable,
  FeeStructureEditor,
  OutstandingFeeTable,
  ScholarshipManager,
} from "./FeeManagementComponents";
import {
  BankReconciliationTable,
  CashRegisterWorkspace,
  ChartOfAccountsTree,
  ExpenseApprovalInbox,
  FinancialReportFilters,
  FinancialStatementViewer,
  GeneralLedgerTable,
  JournalEntryEditor,
  TrialBalanceTable,
} from "./AccountingComponents";
import { formatMinorString } from "./formatters";

export type FeePortalSectionKey =
  | "overview"
  | "categories"
  | "structures"
  | "assignments"
  | "installments"
  | "invoices"
  | "collect"
  | "receipts"
  | "outstanding"
  | "discounts"
  | "scholarships"
  | "refunds"
  | "reminders";

export type AccountingPortalSectionKey =
  | "accounting-home"
  | "chart-of-accounts"
  | "journals"
  | "ledger"
  | "trial-balance"
  | "financial-years"
  | "period-closing"
  | "income"
  | "expenses"
  | "vendors"
  | "payables"
  | "cashbook"
  | "bankbook"
  | "reconciliation"
  | "budgets"
  | "reports"
  | "settings";

const feeNavItems: Array<{ key: FeePortalSectionKey; label: string; href: string }> = [
  { key: "structures", label: "Structures", href: "/portal/finance/fees/structures" },
  { key: "categories", label: "Categories", href: "/portal/finance/fees/categories" },
  { key: "installments", label: "Installments", href: "/portal/finance/fees/installments" },
  { key: "assignments", label: "Assignments", href: "/portal/finance/fees/assignments" },
  { key: "invoices", label: "Invoices", href: "/portal/finance/fees/invoices" },
  { key: "collect", label: "Collect & Pay", href: "/portal/finance/fees/collect" },
  { key: "receipts", label: "Receipts", href: "/portal/finance/fees/receipts" },
  { key: "outstanding", label: "Outstanding & Aging", href: "/portal/finance/fees/outstanding" },
  { key: "discounts", label: "Discounts", href: "/portal/finance/fees/discounts" },
  { key: "scholarships", label: "Scholarships", href: "/portal/finance/fees/scholarships" },
  { key: "refunds", label: "Refunds", href: "/portal/finance/fees/refunds" },
  { key: "reminders", label: "Reminders", href: "/portal/finance/fees/reminders" },
];

export async function FinanceOverviewView() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("school.finance.dashboard.view") && !perms.has("fees.view") && !perms.has("accounts.view")) {
    return <AccessDeniedState />;
  }
  const initialData = await getFinanceDashboardSummary({
    branchId: workspace.context.branchId,
  }).catch(() => null);

  return (
    <PageContainer className="space-y-6 py-5">
      <PageHeader
        title="School Finance & Treasury Control Center"
        description="Centralized tenant-isolated fee collections, double-entry general ledger, expenses, banking, and audit trails."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/finance/fees/collect"><Button size="sm">Collect Fees</Button></Link>
            <Link href="/portal/finance/accounting/trial-balance"><Button size="sm" variant="outline">Trial Balance</Button></Link>
            <Link href="/portal/finance/reports"><Button size="sm" variant="outline">Financial Statements</Button></Link>
          </div>
        }
      />
      <FinanceDashboard initialData={initialData} />
    </PageContainer>
  );
}

export async function FeePortalView({ section }: { section: FeePortalSectionKey }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? undefined;
  const [feeCatalog, outstanding] = await Promise.all([
    listFeeCategoriesAndStructures({ branchId }).catch(() => null),
    getOutstandingFeesAndAging({ branchId }).catch(() => null),
  ]);

  if (!feeCatalog && !outstanding) {
    return <AccessDeniedState />;
  }

  const currency = feeCatalog?.currency ?? outstanding?.currency ?? "INR";

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student Fee Management"
        description="Configurable fee categories, versioned structures, installments, allocations, immutable receipts, concessions & refunds."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/finance"><Button size="sm" variant="outline">Finance Overview</Button></Link>
            <Link href="/portal/finance/accounting/ledger"><Button size="sm" variant="outline">General Ledger</Button></Link>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {feeNavItems.map((item) => (
          <Link key={item.key} href={item.href}>
            <Button size="sm" variant={item.key === section ? "primary" : "ghost"}>
              {item.label}
            </Button>
          </Link>
        ))}
      </div>

      {section === "outstanding" && outstanding ? (
        <OutstandingFeeTable data={outstanding as never} />
      ) : section === "discounts" || section === "scholarships" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <FeeDiscountEditor discounts={feeCatalog?.discounts as never} currency={currency} />
          <ScholarshipManager scholarships={feeCatalog?.scholarships as never} />
        </div>
      ) : section === "invoices" && outstanding ? (
        <FeeInvoiceTable
          invoices={(outstanding.items ?? []).map((i: Record<string, unknown>) => ({
            id: String(i.invoiceId),
            invoiceNumber: String(i.invoiceNumber),
            studentName: String(i.studentName),
            dueDate: String(i.dueDate),
            totalMinor: String(i.totalMinor ?? i.outstandingMinor),
            paidMinor: String(i.paidMinor ?? "0"),
            outstandingMinor: String(i.outstandingMinor),
            status: String(i.status),
          }))}
          currency={currency}
        />
      ) : section === "collect" || section === "receipts" ? (
        <div className="space-y-5">
          <FeeCollectionDesk
            defaultBranchId={branchId ?? ""}
            currency={currency}
            canCollect={
              workspace.context.permissions.includes("school.fees.collect") ||
              workspace.context.permissions.includes("fees.collect")
            }
            canVerify={
              workspace.context.permissions.includes("school.fees.verify_payment") ||
              workspace.context.permissions.includes("payments.reconcile")
            }
          />
          {outstanding && <OutstandingFeeTable data={outstanding as never} />}
        </div>
      ) : section === "refunds" || section === "reminders" ? (
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base">
              {section === "refunds" ? "Fee Refund Workflow & Approvals" : "Automated Guardian Fee Reminders"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            {section === "refunds" ? (
              <p>
                Refunds are bounded strictly to verified refundable balances via{" "}
                <code>POST /api/v1/school/fees/refunds</code> and require authorized review via{" "}
                <code>POST /api/v1/school/fees/refunds/:id/approve</code> before GL posting.
              </p>
            ) : (
              <p>
                Scheduled reminders use BullMQ queue <code>finance.send-fee-reminders</code> with frequency caps and
                guardian <code>canAccessFees</code> consent verification.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <FeeStructureEditor
          currency={currency}
          structures={feeCatalog?.structures as never}
          categories={feeCatalog?.categories as never}
        />
      )}
    </PageContainer>
  );
}

export async function AccountingPortalView({ section }: { section: AccountingPortalSectionKey }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("accounts.view") && !perms.has("school.accounting.view") && !perms.has("school.finance.reports.view")) {
    return <AccessDeniedState />;
  }

  const branchId = workspace.context.branchId ?? undefined;
  const [accounts, years, journals, ledger, statements, ops, cashAndBank, budgets] = await Promise.all([
    listChartOfAccounts().catch(() => []),
    listFinancialYearsAndPeriods().catch(() => null),
    listAccountingJournals({ pageSize: 20 }).catch(() => null),
    getGeneralLedger({ branchId }).catch(() => null),
    getTrialBalanceAndStatements({ branchId }).catch(() => null),
    listExpensesAndIncome().catch(() => null),
    getCashbookAndBankbook({ branchId }).catch(() => null),
    getBudgetsAndVariance().catch(() => null),
  ]);

  const currency = statements?.currency ?? years?.currency ?? "INR";

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Double-Entry Accounting, Treasury & Financial Reports"
        description="Immutable posted general ledger, balanced journals, approvals, encrypted bank accounts, reconciliation, and budgets."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/finance"><Button size="sm" variant="outline">Overview</Button></Link>
            <Link href="/portal/finance/accounting/chart-of-accounts"><Button size="sm" variant="outline">Chart of Accounts</Button></Link>
            <Link href="/portal/finance/accounting/journals"><Button size="sm" variant="outline">Journals</Button></Link>
            <Link href="/portal/finance/accounting/ledger"><Button size="sm" variant="outline">Ledger</Button></Link>
            <Link href="/portal/finance/accounting/trial-balance"><Button size="sm" variant="outline">Trial Balance</Button></Link>
            <Link href="/portal/finance/expenses"><Button size="sm" variant="outline">Expenses</Button></Link>
            <Link href="/portal/finance/reconciliation"><Button size="sm" variant="outline">Reconciliation</Button></Link>
            <Link href="/portal/finance/reports"><Button size="sm" variant="outline">Statements</Button></Link>
          </div>
        }
      />

      {section === "chart-of-accounts" || section === "accounting-home" || section === "settings" ? (
        <ChartOfAccountsTree accounts={accounts as never} currency={currency} />
      ) : section === "journals" ? (
        <div className="space-y-5">
          <JournalEntryEditor accounts={accounts as never} />
          <Card className="border-border">
            <CardHeader><CardTitle className="text-base">Recent Accounting Journals</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(journals?.items ?? []).map((j: Record<string, unknown>) => (
                <div key={String(j.id)} className="flex items-center justify-between rounded border border-border p-2.5">
                  <div>
                    <p className="font-mono font-semibold">{String(j.journalNumber)} — {String(j.description)}</p>
                    <p className="text-muted-foreground">Source: {String(j.sourceModule)} • {String(j.transactionDate).slice(0, 10)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums">{formatMinorString(String(j.totalDebitMinor ?? "0"), currency)}</span>
                    <Badge>{String(j.status)}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : section === "ledger" && ledger ? (
        <GeneralLedgerTable accounts={ledger.accounts as never} currency={currency} />
      ) : section === "trial-balance" && statements ? (
        <TrialBalanceTable trialBalance={statements.trialBalance as never} currency={currency} />
      ) : section === "financial-years" || section === "period-closing" ? (
        <div className="space-y-4">
          {(years?.financialYears ?? []).map((fy: Record<string, unknown>) => (
            <Card key={String(fy.id)} className="border-border">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="text-base">{String(fy.name)} ({String(fy.code)})</CardTitle>
                <Badge>{String(fy.status)}</Badge>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {((fy.periods ?? []) as Array<Record<string, unknown>>).map((p) => (
                  <div key={String(p.id)} className="flex items-center justify-between rounded border border-border p-2 text-xs">
                    <span>{String(p.name)}</span>
                    <Badge variant={p.status === "CLOSED" ? "secondary" : "outline"}>{String(p.status)}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : section === "expenses" || section === "vendors" || section === "payables" ? (
        <div className="space-y-5">
          <ExpenseApprovalInbox expenses={ops?.expenses as never} currency={currency} />
          <Card className="border-border">
            <CardHeader><CardTitle className="text-base">Approved Vendor Directory</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(ops?.vendors ?? []).map((v: Record<string, unknown>) => (
                <div key={String(v.id)} className="flex items-center justify-between rounded border border-border p-2">
                  <span><span className="font-mono">{String(v.vendorCode)}</span> — {String(v.name)}</span>
                  <Badge variant="outline">{String(v.status)}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : section === "income" ? (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Non-Fee School Income, Grants &amp; Donations</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(ops?.income ?? []).map((inc: Record<string, unknown>) => (
              <div key={String(inc.id)} className="flex items-center justify-between rounded border border-border p-2.5">
                <div>
                  <p className="font-semibold">{String(inc.incomeNumber)} — {String(inc.description)}</p>
                  <p className="text-muted-foreground">{String(inc.category)} • {Boolean(inc.restrictedGrant) ? "Restricted Grant" : "Unrestricted Income"}</p>
                </div>
                <span className="font-mono font-semibold tabular-nums">{formatMinorString(String(inc.amountMinor ?? "0"), currency)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : section === "cashbook" || section === "bankbook" || section === "reconciliation" ? (
        <div className="space-y-5">
          <CashRegisterWorkspace cashSessions={cashAndBank?.cashSessions as never} currency={currency} />
          <BankReconciliationTable bankbooks={cashAndBank?.bankbooks as never} currency={currency} />
        </div>
      ) : section === "budgets" ? (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">School Financial Budgets &amp; Variance Tracking</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs">
            {(budgets?.budgets ?? []).length === 0 ? (
              <p className="text-muted-foreground">No budgets configured for this financial year.</p>
            ) : (
              (budgets?.budgets ?? []).map((b: Record<string, unknown>) => (
                <div key={String(b.id)} className="rounded border border-border p-3">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{String(b.name)} ({String(b.financialYear)})</span>
                    <Badge>{String(b.status)}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : statements ? (
        <div className="space-y-5">
          <FinancialReportFilters />
          <FinancialStatementViewer statements={statements as never} currency={currency} />
        </div>
      ) : (
        <InlineAlert title="Statements unavailable">
          Configure a Financial Year to generate financial statements.
        </InlineAlert>
      )}
    </PageContainer>
  );
}
