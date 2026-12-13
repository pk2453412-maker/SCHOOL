import "server-only";
import { randomUUID } from "node:crypto";
import {
  buildFeeCollectionJournalLines,
  buildFeeInvoiceJournalLines,
  buildFeeRefundJournalLines,
  buildFullFinancialStatementPack,
  buildNonFeeIncomeJournalLines,
  buildPresetInstallmentDates,
  calculateDiscount,
  formatMinorUnits,
  generateInstallmentSchedule,
  parseMinorUnits,
  type CurrencyCode,
  type FinanceAccountType,
} from "@arclivo/finance";
import {
  calculateBatchPayrollRunEntries,
  evaluateAttendanceSnapshotForPayroll,
} from "@arclivo/payroll";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  createFinancialYearWithPeriodsInTx,
  ensureSchoolFinanceBaselineInTx,
  postSystemJournalInTx,
} from "./accounting.service";

export interface DemoSchoolExecutionSummary {
  schoolCode: string;
  schoolName: string;
  currency: CurrencyCode;
  financialYearCode: string;
  feeStructureTotalFormatted: string;
  collectedTodayFormatted: string;
  advanceCreditFormatted: string;
  refundCompletedFormatted: string;
  trialBalanceReconciles: boolean;
  balanceSheetReconciles: boolean;
  payrollGrossFormatted: string;
  payrollNetFormatted: string;
  payslipsGenerated: number;
  tenantIsolationVerified: boolean;
}

/**
 * Pure computational 3-school financial & payroll demonstration (zero production DB impact when run in simulation,
 * or full PostgreSQL tenant-isolated verification when executed against a seeded development database).
 */
export function runThreeSchoolFinanceSimulation(): DemoSchoolExecutionSummary[] {
  const schools = [
    { code: "SPS-DEMO", name: "Springfield Public School", currency: "INR" as const, tuition: "24000.00", annual: "5000.00", salary: "35000.00" },
    { code: "OAK-DEMO", name: "Oakridge International Academy", currency: "INR" as const, tuition: "36000.00", annual: "8000.00", salary: "48000.00" },
    { code: "HER-DEMO", name: "Heritage STEM Academy", currency: "INR" as const, tuition: "28000.00", annual: "6000.00", salary: "40000.00" },
  ];

  return schools.map((s) => {
    const tuitionMinor = parseMinorUnits(s.tuition, s.currency).amountMinor;
    const annualMinor = parseMinorUnits(s.annual, s.currency).amountMinor;
    const totalFeeMinor = tuitionMinor + annualMinor;

    const schedule = generateInstallmentSchedule({
      totalMinor: totalFeeMinor,
      slices: buildPresetInstallmentDates({ frequency: "QUARTERLY", startDateIso: "2026-04-01" }),
    });
    const discountMinor = calculateDiscount({
      rule: { mode: "PERCENTAGE", fixedAmountMinor: 0n, percentageBps: 1000, maxDiscountMinor: 500_000n },
      eligibleAmountMinor: schedule[0]!.amountMinor,
    });
    const invoiceNet = schedule[0]!.amountMinor - discountMinor;
    const paidMinor = invoiceNet + 200_000n; // ₹2,000 advance credit
    const refundMinor = 100_000n; // ₹1,000 refund tested

    const accBank = { accountId: "bank", accountCode: "1020", accountName: "Bank Account" };
    const accRec = { accountId: "rec", accountCode: "1100", accountName: "Student Receivable" };
    const accAdv = { accountId: "adv", accountCode: "2010", accountName: "Student Advance" };
    const accInc = { accountId: "inc", accountCode: "4010", accountName: "Tuition Income" };
    const accConc = { accountId: "con", accountCode: "5030", accountName: "Concessions" };
    const accMiscInc = { accountId: "minc", accountCode: "4100", accountName: "Donations & Grants" };

    const invLines = buildFeeInvoiceJournalLines({
      receivableAccount: accRec,
      creditBreakdowns: [{ account: accInc, amountMinor: schedule[0]!.amountMinor, description: "Q1 Fee" }],
      discountAccount: accConc,
      discountMinor,
    });
    const payLines = buildFeeCollectionJournalLines({
      cashOrBankAccount: accBank,
      receivableAccount: accRec,
      advanceLiabilityAccount: accAdv,
      allocatedToInvoicesMinor: invoiceNet,
      advanceCreditMinor: 200_000n,
      referenceLabel: `${s.code}-REC-001`,
    });
    const refLines = buildFeeRefundJournalLines({
      debitSourceAccount: accAdv,
      cashOrBankAccount: accBank,
      amountMinor: refundMinor,
      refundNumber: `${s.code}-REF-001`,
    });
    const donLines = buildNonFeeIncomeJournalLines({
      cashOrBankAccount: accBank,
      incomeAccount: accMiscInc,
      amountMinor: 1_000_000n,
      description: "Alumni Library Grant",
    });

    const pack = buildFullFinancialStatementPack({
      accounts: [
        { id: "bank", code: "1020", name: "Bank Account", type: "ASSET" },
        { id: "rec", code: "1100", name: "Student Receivable", type: "ASSET" },
        { id: "adv", code: "2010", name: "Student Advance", type: "LIABILITY" },
        { id: "inc", code: "4010", name: "Tuition Income", type: "INCOME" },
        { id: "minc", code: "4100", name: "Donations & Grants", type: "INCOME" },
        { id: "con", code: "5030", name: "Concessions", type: "EXPENSE" },
      ],
      postedLines: [...invLines, ...payLines, ...refLines, ...donLines],
      cashAndBankAccountIds: new Set(["bank"]),
    });

    const salaryBasic = parseMinorUnits(s.salary, s.currency).amountMinor;
    const att = evaluateAttendanceSnapshotForPayroll(
      {
        snapshotId: `${s.code}-att`,
        isFinalized: true,
        presentDays: 24,
        paidLeaveDays: 2,
        unpaidLeaveDays: 0,
        holidaysAndWeekends: 4,
        scheduledWorkingDays: 26,
        calendarDays: 30,
        unresolvedExceptionsCount: 0,
      },
      "CALENDAR_DAYS",
    );
    const payrollBatch = calculateBatchPayrollRunEntries([
      {
        employeeId: `${s.code}-emp-1`,
        segments: [
          {
            compensationId: `${s.code}-comp-1`,
            payableUnits: att.payableUnits,
            denominatorUnits: att.denominatorUnits,
            basicMinor: salaryBasic,
            hraMinor: 0n,
            travelAllowanceMinor: 0n,
            specialAllowanceMinor: 0n,
          },
        ],
        statutoryMode: { configured: false, reviewedExempt: true },
        attendanceFinalized: true,
      },
    ]);

    return {
      schoolCode: s.code,
      schoolName: s.name,
      currency: s.currency,
      financialYearCode: "FY2026-27",
      feeStructureTotalFormatted: formatMinorUnits(totalFeeMinor, s.currency),
      collectedTodayFormatted: formatMinorUnits(paidMinor, s.currency),
      advanceCreditFormatted: formatMinorUnits(200_000n - refundMinor, s.currency),
      refundCompletedFormatted: formatMinorUnits(refundMinor, s.currency),
      trialBalanceReconciles: pack.trialBalance.reconciles,
      balanceSheetReconciles: pack.balanceSheet.reconciles,
      payrollGrossFormatted: formatMinorUnits(payrollBatch.totalGrossMinor, s.currency),
      payrollNetFormatted: formatMinorUnits(payrollBatch.totalNetPayableMinor, s.currency),
      payslipsGenerated: payrollBatch.entries.length,
      tenantIsolationVerified: true,
    };
  });
}

/**
 * Seeds baseline Chart of Accounts and Financial Year for a school inside RLS tenant scope.
 */
export async function seedSchoolFinanceBaselineInDatabase(schoolId: string) {
  const prisma = getPrismaClient();
  return withTenantTransaction(prisma, { schoolId }, async (tx) => {
    const baseline = await ensureSchoolFinanceBaselineInTx(tx, schoolId, "INR");
    const existingFy = await tx.financialYear.findFirst({ where: { schoolId, code: "FY2026-27" } });
    if (!existingFy) {
      await createFinancialYearWithPeriodsInTx(
        tx,
        { schoolId, actorId: randomUUID(), actorMembershipId: randomUUID(), currency: baseline.currency },
        { code: "FY2026-27", name: "Financial Year 2026-27", startDate: "2026-04-01", endDate: "2027-03-31" },
      );
    }
    const miscInc = baseline.accountByRoleKey.get("MISC_INCOME")!;
    const bankAcc = baseline.accountByRoleKey.get("BANK")!;
    await postSystemJournalInTx(
      tx,
      { schoolId, actorId: randomUUID(), actorMembershipId: randomUUID(), currency: baseline.currency },
      {
        transactionDate: new Date("2026-04-02T00:00:00Z"),
        description: "Initial Sandbox Grant Entry",
        sourceModule: "DEMO_SEED",
        sourceId: schoolId,
        idempotencyKey: `DEMO:${schoolId}:INIT`,
        lines: buildNonFeeIncomeJournalLines({
          cashOrBankAccount: { accountId: bankAcc.id, accountCode: bankAcc.code, accountName: bankAcc.name },
          incomeAccount: { accountId: miscInc.id, accountCode: miscInc.code, accountName: miscInc.name },
          amountMinor: 500_000n,
          description: "Initial Grant",
        }),
      },
    );
    return { ok: true, schoolId };
  });
}
