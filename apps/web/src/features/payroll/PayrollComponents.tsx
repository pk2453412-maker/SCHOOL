"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Banknote, CheckCircle2, Download, FileText, Lock, ShieldCheck, Wallet } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardGrid,
  InlineAlert,
  MetricCard,
  NativeSelect,
} from "@arclivo/ui";
import { formatMinorString } from "../finance/formatters";

export function PayrollDashboard({
  currency = "INR",
  periods = [],
  runs = [],
  statutoryRules = [],
}: {
  currency?: string;
  periods?: Array<{ id: string; code: string; name: string; status: string }>;
  runs?: Array<{
    id: string;
    runNumber: number;
    status: string;
    totalGrossMinor: string;
    totalDeductionsMinor: string;
    totalNetMinor: string;
    totalEmployerMinor: string;
    period?: { name: string };
  }>;
  statutoryRules?: Array<{ id: string; code: string; name: string; isEnabled: boolean }>;
}) {
  const latest = runs[0];
  return (
    <div className="space-y-6">
      {statutoryRules.length === 0 && (
        <InlineAlert variant="warning" title="Statutory payroll rules unconfigured">
          Verify and enable statutory PF/ESI/PT/TDS configurations (or explicitly mark exempt) before payroll finalization.
        </InlineAlert>
      )}

      <DashboardGrid>
        <MetricCard
          title="Latest Run Gross Earnings"
          value={latest ? formatMinorString(latest.totalGrossMinor, currency) : "₹0.00"}
          description={latest ? `${latest.period?.name ?? "Period"} (Run #${latest.runNumber})` : "No run created"}
          icon={Wallet}
        />
        <MetricCard
          title="Total Employee Deductions"
          value={latest ? formatMinorString(latest.totalDeductionsMinor, currency) : "₹0.00"}
          description="Statutory, TDS & advance recoveries"
          icon={FileText}
        />
        <MetricCard
          title="Net Payable Salaries"
          value={latest ? formatMinorString(latest.totalNetMinor, currency) : "₹0.00"}
          description={latest ? `Status: ${latest.status}` : "Pending calculation"}
          icon={Banknote}
        />
        <MetricCard
          title="Employer Contributions"
          value={latest ? formatMinorString(latest.totalEmployerMinor, currency) : "₹0.00"}
          description="Tracked separately from deductions"
          icon={ShieldCheck}
        />
      </DashboardGrid>

      <div className="flex flex-wrap gap-3">
        <Link href="/portal/payroll/process"><Button>Launch 10-Step Payroll Wizard</Button></Link>
        <Link href="/portal/payroll/advances"><Button variant="outline">Salary Advances &amp; Loans</Button></Link>
        <Link href="/portal/payroll/payslips"><Button variant="outline">Private Employee Payslips</Button></Link>
        <Link href="/portal/payroll/settings"><Button variant="outline">Statutory Rules</Button></Link>
      </div>

      <PayrollDisbursementTable runs={runs} currency={currency} />
    </div>
  );
}

export function PayrollCalculationTable({
  entries = [],
  currency = "INR",
}: {
  entries?: Array<{
    id: string;
    employee: { employeeCode: string; displayName: string };
    payableDaysHundredths: number;
    denominatorUnits: number;
    grossMinor: string;
    deductionsMinor: string;
    netMinor: string;
    employerContribMinor: string;
    status: string;
    reviewReasons?: unknown;
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Deterministic Employee Payroll Calculations</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Emp Code</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Payable Units</th>
                <th className="px-3 py-2 text-right">Gross</th>
                <th className="px-3 py-2 text-right">Deductions</th>
                <th className="px-3 py-2 text-right">Net Payable</th>
                <th className="px-3 py-2">Status / Flags</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => {
                const flags = Array.isArray(e.reviewReasons) ? e.reviewReasons.map(String) : [];
                return (
                  <tr key={e.id} className="border-t border-border/60">
                    <td className="px-3 py-2 font-mono">{e.employee.employeeCode}</td>
                    <td className="px-3 py-2 font-medium">{e.employee.displayName}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {(e.payableDaysHundredths / 100).toFixed(1)} / {e.denominatorUnits}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(e.grossMinor, currency)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(e.deductionsMinor, currency)}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{formatMinorString(e.netMinor, currency)}</td>
                    <td className="px-3 py-2">
                      <Badge variant={flags.length > 0 ? "destructive" : "outline"}>{e.status}</Badge>
                      {flags.map((f) => (
                        <span key={f} className="ml-1 inline-block text-[10px] text-amber-600 dark:text-amber-400">
                          [{f}]
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function PayrollApprovalPanel({
  runId,
  status,
  snapshotHash,
  onUpdated,
}: {
  runId: string;
  status: string;
  snapshotHash?: string | null;
  onUpdated?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function callEndpoint(path: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = await res.json();
      setMessage(!j.error ? `Action completed (${j.data?.run?.status ?? "OK"})` : j.error?.message ?? "Blocked");
      if (!j.error) onUpdated?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Payroll Approval, GL Posting &amp; Snapshot Lock</CardTitle>
          <p className="text-xs text-muted-foreground">
            Separation of duties enforced: Preparer cannot approve. Snapshot hash: {snapshotHash?.slice(0, 12) ?? "PENDING"}
          </p>
        </div>
        <Badge>{status}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {message && <InlineAlert title="Payroll workflow">{message}</InlineAlert>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => callEndpoint(`/api/v1/school/payroll/runs/${runId}/approve`, { action: "REVIEW" })}>
            Mark Reviewed
          </Button>
          <Button size="sm" disabled={busy} onClick={() => callEndpoint(`/api/v1/school/payroll/runs/${runId}/approve`, { action: "APPROVE" })}>
            <ShieldCheck className="mr-1 h-4 w-4" /> Approve Run
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => callEndpoint(`/api/v1/school/payroll/runs/${runId}/post`)}>
            <Lock className="mr-1 h-4 w-4" /> Post to General Ledger
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => callEndpoint(`/api/v1/school/payroll/runs/${runId}/disburse`, { method: "BANK_FILE_EXPORT" })}>
            <Download className="mr-1 h-4 w-4" /> Export Bank Batch CSV
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => callEndpoint(`/api/v1/school/payroll/payslips`, { runId })}>
            Generate Payslips
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function PayrollProcessingWizard({
  periods = [],
  currency = "INR",
}: {
  periods?: Array<{ id: string; code: string; name: string }>;
  currency?: string;
}) {
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? "");
  const [prorationBasis, setProrationBasis] = useState<"CALENDAR_DAYS" | "SCHEDULED_WORKING_DAYS" | "FIXED_CONTRACTUAL">("CALENDAR_DAYS");
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const steps = [
    "1. Select Period",
    "2. Verify Attendance",
    "3. Effective Compensation",
    "4. Adjustments & Advances",
    "5. Calculate Run",
    "6. Review Entries",
    "7. Separation Approval",
    "8. Post GL Journal",
    "9. Disburse Salary",
    "10. Issue Payslips",
  ];

  async function calculateRun() {
    setBusy(true);
    setError(null);
    setResultMsg(null);
    try {
      const res = await fetch("/api/v1/school/payroll/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodId, prorationBasis }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error?.message ?? "Calculation failed");
      setResultMsg(
        `Calculated Run #${json.data.run.runNumber} (${json.data.run.status}) for ${json.data.entriesCount} employee(s). Net: ${formatMinorString(json.data.run.totalNetMinor, currency)}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to calculate payroll");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">10-Step Monthly Payroll Processing Wizard</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {steps.map((s) => (
            <div key={s} className="rounded border border-border bg-muted/30 px-2 py-1.5 text-[11px] font-medium text-muted-foreground">
              {s}
            </div>
          ))}
        </div>

        {error && <InlineAlert variant="destructive" title="Payroll calculation error">{error}</InlineAlert>}
        {resultMsg && <InlineAlert variant="success" title="Payroll run calculated">{resultMsg}</InlineAlert>}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Payroll Period</label>
            <NativeSelect value={periodId} onChange={(e) => setPeriodId(e.target.value)} aria-label="Payroll period">
              {periods.length === 0 && <option value="">Create period first</option>}
              {periods.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Proration Policy</label>
            <NativeSelect value={prorationBasis} onChange={(e) => setProrationBasis(e.target.value as typeof prorationBasis)}>
              <option value="CALENDAR_DAYS">Calendar Days</option>
              <option value="SCHEDULED_WORKING_DAYS">Scheduled Working Days</option>
              <option value="FIXED_CONTRACTUAL">Contractual Fixed Days</option>
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button onClick={calculateRun} disabled={busy || !periodId} className="w-full">
              {busy ? "Calculating..." : "Calculate Deterministic Payroll"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function SalaryAdvanceManager({
  advances = [],
  loans = [],
  currency = "INR",
}: {
  advances?: Array<{ id: string; advanceNumber: string; principalMinor: string; recoveredMinor: string; approvalStatus: string; employee: { displayName: string; employeeCode: string } }>;
  loans?: Array<{ id: string; loanNumber: string; principalMinor: string; recoveredMinor: string; approvalStatus: string; employee: { displayName: string } }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Salary Advances &amp; Employee Loans</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {advances.length === 0 && loans.length === 0 ? (
          <p className="text-xs text-muted-foreground">No active employee advances or loans.</p>
        ) : (
          <div className="space-y-2">
            {advances.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded border border-border p-2.5 text-xs">
                <div>
                  <p className="font-semibold">{a.advanceNumber} — {a.employee.displayName}</p>
                  <p className="text-muted-foreground">Recovered: {formatMinorString(a.recoveredMinor, currency)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold tabular-nums">{formatMinorString(a.principalMinor, currency)}</p>
                  <Badge variant="outline">{a.approvalStatus}</Badge>
                </div>
              </div>
            ))}
            {loans.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded border border-border p-2.5 text-xs">
                <div>
                  <p className="font-semibold">{l.loanNumber} — {l.employee.displayName}</p>
                  <p className="text-muted-foreground">Repaid: {formatMinorString(l.recoveredMinor, currency)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold tabular-nums">{formatMinorString(l.principalMinor, currency)}</p>
                  <Badge variant="secondary">{l.approvalStatus}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PayrollDisbursementTable({
  runs = [],
  currency = "INR",
}: {
  runs?: Array<{
    id: string;
    runNumber: number;
    status: string;
    totalGrossMinor: string;
    totalNetMinor: string;
    period?: { name: string };
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Payroll Runs &amp; Disbursement History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Period</th>
                <th className="px-3 py-2">Run #</th>
                <th className="px-3 py-2 text-right">Gross</th>
                <th className="px-3 py-2 text-right">Net Payable</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Export</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                    No payroll runs recorded yet.
                  </td>
                </tr>
              ) : (
                runs.map((r) => (
                  <tr key={r.id} className="border-t border-border/60">
                    <td className="px-3 py-2 font-medium">{r.period?.name ?? "Period"}</td>
                    <td className="px-3 py-2 font-mono">#{r.runNumber}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMinorString(r.totalGrossMinor, currency)}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{formatMinorString(r.totalNetMinor, currency)}</td>
                    <td className="px-3 py-2">
                      <Badge variant={r.status === "PAID" ? "default" : "outline"}>{r.status}</Badge>
                    </td>
                    <td className="px-3 py-2">
                      <a href={`/api/v1/school/payroll/runs/${r.id}/export?format=XLSX`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                        XLSX Register
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function PayslipPreview({
  payslips = [],
  currency = "INR",
}: {
  payslips?: Array<{
    id: string;
    payslipNumber: string;
    period?: { name: string };
    employee?: { displayName: string; employeeCode: string };
    snapshot?: { grossEarningsMinor?: string; totalDeductionsMinor?: string; netSalaryMinor?: string; paymentStatus?: string };
  }>;
  currency?: string;
}) {
  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Authorized Employee Private Payslips</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {payslips.length === 0 ? (
          <p className="text-xs text-muted-foreground">No finalized payslips issued for your scope yet.</p>
        ) : (
          payslips.map((ps) => (
            <div key={ps.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-xs">
              <div>
                <p className="font-mono font-semibold">{ps.payslipNumber}</p>
                <p className="text-muted-foreground">
                  {ps.employee?.displayName} ({ps.employee?.employeeCode}) • {ps.period?.name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {formatMinorString(ps.snapshot?.netSalaryMinor ?? "0", currency)}
                </span>
                <Badge variant="outline">{ps.snapshot?.paymentStatus ?? "ISSUED"}</Badge>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
