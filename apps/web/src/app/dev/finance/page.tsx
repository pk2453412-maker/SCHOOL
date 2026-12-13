import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { runThreeSchoolFinanceSimulation } from "@/server/finance/demo-seed";

export const dynamic = "force-dynamic";

export default async function DevFinancePlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const schools = runThreeSchoolFinanceSimulation();

  return (
    <PageContainer className="space-y-6 py-8">
      <PageHeader
        title="Phase 21 Development Playground — Three-School Finance & Payroll Verification"
        description="Deterministic verification across three isolated fictional schools: FY setup, COA, fee structures, installments, partial + advance collections, discounts, refunds, grants, balanced GL statements, attendance-based payroll, and payslips."
      />
      <InlineAlert variant="info" title="Sandbox-only financial verification">
        Disabled in production via notFound(). Real online checkouts and live bank payroll disbursements stay disabled by default.
      </InlineAlert>
      <div className="grid gap-5 lg:grid-cols-3">
        {schools.map((s) => (
          <Card key={s.schoolCode} className="border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{s.schoolName}</CardTitle>
                <Badge variant="outline">{s.schoolCode}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">FY: {s.financialYearCode} • Currency: {s.currency}</p>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Annual Fee Structure</span><span className="font-mono font-semibold tabular-nums">{s.feeStructureTotalFormatted}</span></div>
              <div className="flex justify-between"><span>Verified Collection (+Advance)</span><span className="font-mono font-semibold tabular-nums">{s.collectedTodayFormatted}</span></div>
              <div className="flex justify-between"><span>Refund Tested</span><span className="font-mono tabular-nums">{s.refundCompletedFormatted}</span></div>
              <div className="flex justify-between"><span>Remaining Student Credit</span><span className="font-mono tabular-nums">{s.advanceCreditFormatted}</span></div>
              <div className="flex justify-between"><span>Payroll Gross / Net</span><span className="font-mono font-semibold tabular-nums">{s.payrollNetFormatted}</span></div>
              <div className="flex justify-between"><span>Payslips Generated</span><span className="font-mono">{s.payslipsGenerated}</span></div>
              <div className="mt-3 flex flex-wrap gap-1.5 pt-2">
                <Badge variant={s.trialBalanceReconciles ? "default" : "destructive"}>
                  Trial Balance: {s.trialBalanceReconciles ? "RECONCILED" : "FAILED"}
                </Badge>
                <Badge variant={s.balanceSheetReconciles ? "default" : "destructive"}>
                  Balance Sheet: {s.balanceSheetReconciles ? "A = L + E" : "FAILED"}
                </Badge>
                <Badge variant="secondary">RLS Isolated</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
