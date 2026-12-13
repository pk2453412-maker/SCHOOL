"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Lock, Plus, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Input,
  NativeSelect,
} from "@arclivo/ui";
import { formatMinorString } from "./formatters";

export function FinancialReportFilters({
  branchId,
  onBranchChange,
  onExportCsv,
  onExportXlsx,
  onExportPdf,
}: {
  branchId?: string;
  onBranchChange?: (val: string) => void;
  onExportCsv?: () => void;
  onExportXlsx?: () => void;
  onExportPdf?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={branchId ?? ""}
          onChange={(e) => onBranchChange?.(e.target.value)}
          className="w-48"
          aria-label="Filter by branch"
        >
          <option value="">All Authorized Branches</option>
        </NativeSelect>
      </div>
      <div className="flex flex-wrap gap-2">
        {onExportCsv && (
          <Button size="sm" variant="outline" onClick={onExportCsv}>
            <Download className="mr-1 h-3.5 w-3.5" /> CSV
          </Button>
        )}
        {onExportXlsx && (
          <Button size="sm" variant="outline" onClick={onExportXlsx}>
            <FileSpreadsheet className="mr-1 h-3.5 w-3.5" /> Excel (.xlsx)
          </Button>
        )}
        {onExportPdf && (
          <Button size="sm" variant="outline" onClick={onExportPdf}>
            <Download className="mr-1 h-3.5 w-3.5" /> PDF
          </Button>
        )}
      </div>
    </div>
  );
}

export function ChartOfAccountsTree({
  accounts = [],
  currency = "INR",
}: {
  accounts?: Array<{
    id: string;
    code: string;
    name: string;
    accountType: string;
    isSystemAccount?: boolean;
    currentBalanceFormatted?: string;
  }>;
  currency?: string;
}) {
  const groups = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];
  return (
    <div className="space-y-4">
      {groups.map((grp) => {
        const rows = accounts.filter((a) => a.accountType === grp);
        return (
          <Card key={grp} className="border-border">
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">{grp} ACCOUNTS</CardTitle>
                <Badge variant="outline">{rows.length}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-xs">
                <tbody>
                  {rows.map((acc) => (
                    <tr key={acc.id} className="border-t border-border/60">
                      <td className="w-24 px-4 py-2 font-mono text-indigo-600 dark:text-indigo-400">{acc.code}</td>
                      <td className="px-4 py-2 font-medium">{acc.name}</td>
                      <td className="px-4 py-2">
                        {acc.isSystemAccount && (
                          <Badge variant="secondary" className="text-[10px]">
                            <Lock className="mr-1 h-2.5 w-2.5" /> System Control
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">
                        {acc.currentBalanceFormatted ?? formatMinorString("0", currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export function JournalEntryEditor({
  accounts = [],
  onPosted,
}: {
  accounts?: Array<{ id: string; code: string; name: string }>;
  onPosted?: () => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [debitAccountId, setDebitAccountId] = useState(accounts[0]?.id ?? "");
  const [creditAccountId, setCreditAccountId] = useState(accounts[1]?.id ?? "");
  const [amountDecimal, setAmountDecimal] = useState("1000.00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCreateAndPost() {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const createRes = await fetch("/api/v1/school/accounting/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionDate: date,
          description: description || "Manual Double-Entry Journal",
          lines: [
            { accountId: debitAccountId, debitDecimal: amountDecimal },
            { accountId: creditAccountId, creditDecimal: amountDecimal },
          ],
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok || created.error) throw new Error(created.error?.message ?? "Failed to save journal");

      const postRes = await fetch(`/api/v1/school/accounting/journals/${created.data.journal.id}/post`, {
        method: "POST",
      });
      const posted = await postRes.json();
      if (!postRes.ok || posted.error) throw new Error(posted.error?.message ?? "Failed to post journal");
      setSuccess(`Posted balanced journal ${posted.data.journal.journalNumber}`);
      onPosted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to post journal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">New Balanced Double-Entry Journal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <InlineAlert variant="destructive" title="Journal error">{error}</InlineAlert>}
        {success && <InlineAlert variant="success" title="Journal posted">{success}</InlineAlert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Date</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Narration</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description / Voucher Narration" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Debit Account</label>
            <NativeSelect value={debitAccountId} onChange={(e) => setDebitAccountId(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Credit Account</label>
            <NativeSelect value={creditAccountId} onChange={(e) => setCreditAccountId(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Balanced Amount</label>
            <Input value={amountDecimal} onChange={(e) => setAmountDecimal(e.target.value)} className="text-right font-mono" />
          </div>
        </div>
        <div className="flex items-center justify-between pt-1">
          <Badge variant="outline">Debits = Credits Verified ({amountDecimal})</Badge>
          <Button onClick={handleCreateAndPost} disabled={busy || !debitAccountId || !creditAccountId}>
            <Plus className="mr-1.5 h-4 w-4" /> Post Double-Entry Journal
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function GeneralLedgerTable({
  accounts = [],
  currency = "INR",
}: {
  accounts?: Array<{
    accountId: string;
    accountCode: string;
    accountName: string;
    openingBalanceMinor: string;
    closingBalanceMinor: string;
    rows: Array<{
      journalNumber: string;
      transactionDateIso: string;
      description: string;
      sourceModule: string;
      debitMinor: string;
      creditMinor: string;
      runningBalanceMinor: string;
    }>;
  }>;
  currency?: string;
}) {
  const [selectedId, setSelectedId] = useState(accounts[0]?.accountId ?? "");
  const selected = accounts.find((a) => a.accountId === selectedId) ?? accounts[0];

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">General Ledger Account Statement</CardTitle>
        <NativeSelect
          value={selected?.accountId ?? ""}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-72"
          aria-label="Select ledger account"
        >
          {accounts.map((a) => (
            <option key={a.accountId} value={a.accountId}>
              {a.accountCode} · {a.accountName}
            </option>
          ))}
        </NativeSelect>
      </CardHeader>
      <CardContent>
        {selected && (
          <div className="overflow-x-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Journal #</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Debit</th>
                  <th className="px-3 py-2 text-right">Credit</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {selected.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                      No posted general ledger entries for this account.
                    </td>
                  </tr>
                ) : (
                  selected.rows.map((r, i) => (
                    <tr key={i} className="border-t border-border/60">
                      <td className="px-3 py-2 tabular-nums">{r.transactionDateIso}</td>
                      <td className="px-3 py-2 font-mono">{r.journalNumber}</td>
                      <td className="px-3 py-2">{r.sourceModule}</td>
                      <td className="px-3 py-2">{r.description}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(r.debitMinor, currency)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(r.creditMinor, currency)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{formatMinorString(r.runningBalanceMinor, currency)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TrialBalanceTable({
  trialBalance,
  currency = "INR",
}: {
  trialBalance: {
    rows: Array<{
      accountId: string;
      accountCode: string;
      accountName: string;
      type: string;
      periodDebitMinor: string;
      periodCreditMinor: string;
      closingDebitMinor: string;
      closingCreditMinor: string;
    }>;
    totalClosingDebitMinor: string;
    totalClosingCreditMinor: string;
    reconciles: boolean;
    discrepancyMinor: string;
  };
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Trial Balance</CardTitle>
          <p className="text-xs text-muted-foreground">Authoritative posted double-entry debit/credit verification.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={trialBalance.reconciles ? "default" : "destructive"}>
            {trialBalance.reconciles ? "RECONCILED (Debits = Credits)" : `DISCREPANCY: ${trialBalance.discrepancyMinor}`}
          </Badge>
          <a href="/api/v1/school/accounting/trial-balance?export=CSV">
            <Button size="sm" variant="outline">Export CSV</Button>
          </a>
          <a href="/api/v1/school/accounting/trial-balance?export=PDF">
            <Button size="sm" variant="outline">Export PDF</Button>
          </a>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Account</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2 text-right">Period Debit</th>
                <th className="px-3 py-2 text-right">Period Credit</th>
                <th className="px-3 py-2 text-right">Closing Debit</th>
                <th className="px-3 py-2 text-right">Closing Credit</th>
              </tr>
            </thead>
            <tbody>
              {trialBalance.rows.map((r) => (
                <tr key={r.accountId} className="border-t border-border/60">
                  <td className="px-3 py-1.5 font-mono">{r.accountCode}</td>
                  <td className="px-3 py-1.5 font-medium">{r.accountName}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{r.type}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{formatMinorString(r.periodDebitMinor, currency)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{formatMinorString(r.periodCreditMinor, currency)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{formatMinorString(r.closingDebitMinor, currency)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{formatMinorString(r.closingCreditMinor, currency)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-border bg-muted/30 font-semibold">
              <tr>
                <td colSpan={5} className="px-3 py-2 text-right">Trial Balance Closing Totals</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(trialBalance.totalClosingDebitMinor, currency)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(trialBalance.totalClosingCreditMinor, currency)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function ExpenseApprovalInbox({
  expenses = [],
  currency = "INR",
}: {
  expenses?: Array<{
    id: string;
    expenseNumber: string;
    description: string;
    amountMinor: string;
    status: string;
    transactionDate: string;
    category?: { name: string };
  }>;
  currency?: string;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);

  async function act(id: string, decision: "APPROVE" | "PAY" | "REJECT") {
    const res = await fetch(`/api/v1/school/finance/expenses/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const j = await res.json();
    setFeedback(!j.error ? `Expense updated -> ${j.data.expense.status}` : j.error?.message ?? "Action blocked");
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Expense Approvals & Payment Queue</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {feedback && <InlineAlert title="Approval workflow">{feedback}</InlineAlert>}
        <div className="space-y-2">
          {expenses.length === 0 ? (
            <p className="text-xs text-muted-foreground">No expenses in queue.</p>
          ) : (
            expenses.map((exp) => (
              <div key={exp.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-border p-3 text-xs">
                <div>
                  <p className="font-semibold">{exp.expenseNumber} • {exp.description}</p>
                  <p className="text-muted-foreground">{exp.category?.name ?? "Expense"} • {exp.transactionDate.slice(0, 10)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold tabular-nums">{formatMinorString(exp.amountMinor, currency)}</span>
                  <Badge variant="outline">{exp.status}</Badge>
                  {["SUBMITTED", "PENDING_ACCOUNTS_APPROVAL"].includes(exp.status) && (
                    <Button size="sm" variant="secondary" onClick={() => act(exp.id, "APPROVE")}>Approve</Button>
                  )}
                  {exp.status === "APPROVED" && (
                    <Button size="sm" onClick={() => act(exp.id, "PAY")}>Record Payment &amp; Post</Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function CashRegisterWorkspace({
  cashSessions = [],
  currency = "INR",
}: {
  cashSessions?: Array<{
    id: string;
    registerName: string;
    status: string;
    openingBalanceMinor: string;
    expectedClosingMinor: string;
    varianceMinor: string | null;
    requiresVarianceReview: boolean;
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Cashier Sessions & Physical Cash Verification</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {cashSessions.length === 0 ? (
          <p className="text-xs text-muted-foreground">No cashier register sessions opened yet.</p>
        ) : (
          cashSessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-border p-3 text-xs">
              <div>
                <p className="font-semibold">{s.registerName}</p>
                <p className="text-muted-foreground">Opening: {formatMinorString(s.openingBalanceMinor, currency)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums">Expected: {formatMinorString(s.expectedClosingMinor, currency)}</span>
                <Badge variant={s.requiresVarianceReview ? "destructive" : "outline"}>{s.status}</Badge>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function BankReconciliationTable({
  bankbooks = [],
  currency = "INR",
}: {
  bankbooks?: Array<{
    bankAccountId: string;
    label: string;
    bankName: string;
    maskedAccount: string;
    closingBalanceMinor: string;
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">School Bank Accounts & Statement Reconciliation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {bankbooks.length === 0 ? (
          <p className="text-xs text-muted-foreground">No school bank accounts configured yet.</p>
        ) : (
          bankbooks.map((b) => (
            <div key={b.bankAccountId} className="flex items-center justify-between rounded border border-border p-3 text-xs">
              <div>
                <p className="font-semibold">{b.label} — {b.bankName}</p>
                <p className="font-mono text-muted-foreground">{b.maskedAccount}</p>
              </div>
              <div className="text-right">
                <p className="text-muted-foreground">Book Closing Balance</p>
                <p className="font-mono text-sm font-semibold tabular-nums">{formatMinorString(b.closingBalanceMinor, currency)}</p>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function FinancialStatementViewer({
  statements,
  currency = "INR",
}: {
  statements: {
    trialBalance: Parameters<typeof TrialBalanceTable>[0]["trialBalance"];
    incomeAndExpenditure: {
      basisNote: string;
      totalIncomeMinor: string;
      totalExpenseMinor: string;
      netSurplusOrDeficitMinor: string;
    };
    balanceSheet: {
      totalAssetsMinor: string;
      totalLiabilitiesAndEquityMinor: string;
      reconciles: boolean;
      discrepancyMinor: string;
    };
    cashFlow: {
      operatingInflowsMinor: string;
      operatingOutflowsMinor: string;
      netOperatingCashFlowMinor: string;
      closingCashAndBankMinor: string;
    };
  };
  currency?: string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Income &amp; Expenditure Surplus</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatMinorString(statements.incomeAndExpenditure.netSurplusOrDeficitMinor, currency)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Income {formatMinorString(statements.incomeAndExpenditure.totalIncomeMinor, currency)} vs Expenses{" "}
            {formatMinorString(statements.incomeAndExpenditure.totalExpenseMinor, currency)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Balance Sheet Total Assets</p>
            <Badge variant={statements.balanceSheet.reconciles ? "default" : "destructive"}>
              {statements.balanceSheet.reconciles ? "A = L + E Balanced" : "Out of Balance"}
            </Badge>
          </div>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatMinorString(statements.balanceSheet.totalAssetsMinor, currency)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <p className="text-xs font-medium text-muted-foreground">Closing Cash &amp; Bank (Cash Flow)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatMinorString(statements.cashFlow.closingCashAndBankMinor, currency)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Net Operating Cash: {formatMinorString(statements.cashFlow.netOperatingCashFlowMinor, currency)}
          </p>
        </Card>
      </div>
      <TrialBalanceTable trialBalance={statements.trialBalance} currency={currency} />
    </div>
  );
}
