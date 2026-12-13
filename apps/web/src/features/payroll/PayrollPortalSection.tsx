import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { listAuthorizedPayslips, listPayrollPeriodsAndRuns } from "@/server/payroll/payroll.service";
import {
  PayrollApprovalPanel,
  PayrollCalculationTable,
  PayrollDashboard,
  PayrollDisbursementTable,
  PayrollProcessingWizard,
  PayslipPreview,
  SalaryAdvanceManager,
} from "./PayrollComponents";
import { formatMinorString } from "../finance/formatters";

export type PayrollSectionKey =
  | "home"
  | "periods"
  | "process"
  | "runs"
  | "approvals"
  | "payments"
  | "payslips"
  | "advances"
  | "loans"
  | "adjustments"
  | "final-settlements"
  | "reports"
  | "settings";

export async function PayrollPortalView({ section }: { section: PayrollSectionKey }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  if (section === "payslips") {
    const payslipData = await listAuthorizedPayslips().catch(() => null);
    if (!payslipData) return <AccessDeniedState />;
    return (
      <PageContainer className="space-y-5 py-5">
        <PageHeader
          title="Employee Payslips"
          description="Immutable private payslips stored on local VPS storage. Employees see strictly their own authorized payslips."
        />
        <PayslipPreview payslips={payslipData.payslips as never} />
      </PageContainer>
    );
  }

  const data = await listPayrollPeriodsAndRuns().catch(() => null);
  if (!data) return <AccessDeniedState />;
  const currency = data.currency ?? "INR";
  const latestRun = data.runs?.[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Employee Payroll & Statutory Management"
        description="Deterministic payroll grounded in Phase 20 finalized attendance snapshots and Phase 18 effective-dated salary structures."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/payroll"><Button size="sm" variant="outline">Overview</Button></Link>
            <Link href="/portal/payroll/process"><Button size="sm">Process Wizard</Button></Link>
            <Link href="/portal/payroll/payslips"><Button size="sm" variant="outline">Payslips</Button></Link>
            <Link href="/portal/payroll/advances"><Button size="sm" variant="outline">Advances &amp; Loans</Button></Link>
          </div>
        }
      />

      {section === "process" ? (
        <div className="space-y-5">
          <PayrollProcessingWizard periods={data.periods as never} currency={currency} />
          {latestRun && (
            <>
              <PayrollApprovalPanel
                runId={latestRun.id}
                status={latestRun.status}
                snapshotHash={latestRun.snapshotHash}
              />
              <PayrollCalculationTable entries={latestRun.entries as never} currency={currency} />
            </>
          )}
        </div>
      ) : section === "approvals" && latestRun ? (
        <div className="space-y-5">
          <PayrollApprovalPanel runId={latestRun.id} status={latestRun.status} snapshotHash={latestRun.snapshotHash} />
          <PayrollCalculationTable entries={latestRun.entries as never} currency={currency} />
        </div>
      ) : section === "advances" || section === "loans" ? (
        <SalaryAdvanceManager advances={data.advances as never} loans={data.loans as never} currency={currency} />
      ) : section === "adjustments" ? (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Approved Payroll Adjustments (Bonus / Overtime / Arrears)</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data.adjustments ?? []).map((a: Record<string, unknown>) => (
              <div key={String(a.id)} className="flex items-center justify-between rounded border border-border p-2.5">
                <span>{String(a.label)} — {String(a.reason)}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold tabular-nums">{formatMinorString(String(a.amountMinor ?? "0"), currency)}</span>
                  <Badge variant="outline">{String(a.status)}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : section === "settings" ? (
        <Card className="border-border">
          <CardHeader><CardTitle className="text-base">Reviewed Effective-Dated Statutory Payroll Rules</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs">
            <InlineAlert variant="warning" title="No hardcoded statutory deductions">
              PF, ESI, Professional Tax, and Income Tax withholding require verified accountant-reviewed configuration per jurisdiction before payroll finalization.
            </InlineAlert>
            {(data.statutoryRules ?? []).map((r: Record<string, unknown>) => (
              <div key={String(r.id)} className="flex items-center justify-between rounded border border-border p-2.5">
                <span><span className="font-mono font-semibold">{String(r.code)}</span> — {String(r.name)}</span>
                <Badge>{Boolean(r.isEnabled) ? "CONFIGURED" : "DISABLED"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : section === "runs" || section === "payments" || section === "reports" ? (
        <PayrollDisbursementTable runs={data.runs as never} currency={currency} />
      ) : section === "final-settlements" ? (
        <InlineAlert title="Employee Final Settlements">
          Separates exit clearance, advance/loan recovery, and unconfigured gratuity safeguards without fabricating statutory benefits.
        </InlineAlert>
      ) : (
        <PayrollDashboard
          currency={currency}
          periods={data.periods as never}
          runs={data.runs as never}
          statutoryRules={data.statutoryRules as never}
        />
      )}
    </PageContainer>
  );
}
