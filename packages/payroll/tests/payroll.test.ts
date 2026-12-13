import { describe, expect, it } from "vitest";
import {
  aggregateApprovedPayrollAdjustments,
  approvePayrollRun,
  assertCanDisburse,
  assertLiveBankTransferExecutionAllowed,
  assertNoDuplicateRegularEmployeeRun,
  buildBankPaymentExportFile,
  buildPayslipSnapshot,
  buildRepaymentSchedule,
  calculateBatchPayrollRunEntries,
  calculateConfiguredStatutoryAmounts,
  calculatePayrollEntry,
  computeSafePeriodRecovery,
  evaluateAttendanceSnapshotForPayroll,
  evaluateEmployeeFinalSettlement,
  renderPayslipPdfBuffer,
  selectEffectiveCompensationWindows,
} from "../src/index";

describe("@arclivo/payroll enterprise suite", () => {
  it("prorates mid-month join & mid-period salary revision without retroactive distortion", () => {
    const compSelection = selectEffectiveCompensationWindows({
      employmentStartDate: new Date("2026-12-01"),
      employmentEndDate: null,
      employmentStatus: "ACTIVE",
      periodStart: new Date("2026-12-01"),
      periodEnd: new Date("2026-12-30"),
      compensations: [
        {
          compensationId: "comp-1",
          salaryStructureId: "str-1",
          effectiveFrom: new Date("2026-12-01"),
          effectiveTo: new Date("2026-12-15"),
          basicMinor: 2_000_000n,
          hraMinor: 1_000_000n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
        {
          compensationId: "comp-2",
          salaryStructureId: "str-1",
          effectiveFrom: new Date("2026-12-16"),
          effectiveTo: null,
          basicMinor: 3_000_000n,
          hraMinor: 1_000_000n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
      ],
    });
    expect(compSelection.eligible).toBe(true);
    expect(compSelection.windows).toHaveLength(2);
    expect(compSelection.windows[0]?.activeDays).toBe(15);
    expect(compSelection.windows[1]?.activeDays).toBe(15);

    const calc = calculatePayrollEntry({
      employeeId: "emp-1",
      segments: compSelection.windows.map((w) => ({
        compensationId: w.compensationId,
        payableUnits: w.activeDays,
        denominatorUnits: 30,
        basicMinor: w.segment.basicMinor,
        hraMinor: w.segment.hraMinor,
        travelAllowanceMinor: w.segment.travelAllowanceMinor,
        specialAllowanceMinor: w.segment.specialAllowanceMinor,
      })),
      statutoryMode: { configured: false, reviewedExempt: true },
      attendanceFinalized: true,
    });
    // First 15 days = 15,000 + second 15 days = 20,000 -> total 35,000.00 INR = 3,500,000 minor
    expect(calc.grossEarningsMinor).toBe(3_500_000n);
    expect(calc.netSalaryMinor).toBe(3_500_000n);
    expect(calc.status).toBe("APPROVED");
  });

  it("blocks finalization when statutory rules are unconfigured, flags negative net pay, and protects paid leave", () => {
    const unconfigured = calculatePayrollEntry({
      employeeId: "emp-2",
      segments: [
        {
          compensationId: "c1",
          payableUnits: 26,
          denominatorUnits: 26,
          basicMinor: 3_000_000n,
          hraMinor: 0n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
      ],
      statutoryMode: { configured: false, reviewedExempt: false },
    });
    expect(unconfigured.reviewFlags).toContain("STATUTORY_RULES_UNCONFIGURED");
    expect(unconfigured.status).toBe("REVIEW_REQUIRED");

    const att = evaluateAttendanceSnapshotForPayroll(
      {
        snapshotId: "snap-1",
        isFinalized: true,
        presentDays: 22,
        paidLeaveDays: 2,
        unpaidLeaveDays: 2,
        holidaysAndWeekends: 4,
        scheduledWorkingDays: 26,
        calendarDays: 30,
        unresolvedExceptionsCount: 0,
        lateCount: 5, // Must never auto-deduct!
      },
      "SCHEDULED_WORKING_DAYS",
    );
    expect(att.payableUnits).toBe(24);
    expect(att.paidLeaveIncluded).toBe(true);

    const negativeNet = calculatePayrollEntry({
      employeeId: "emp-3",
      segments: [
        {
          compensationId: "c1",
          payableUnits: 5,
          denominatorUnits: 26,
          basicMinor: 1_000_000n,
          hraMinor: 0n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
      ],
      advanceRecoveryMinor: 500_000n,
      statutoryMode: { configured: false, reviewedExempt: true },
    });
    expect(negativeNet.netSalaryMinor).toBeLessThan(0n);
    expect(negativeNet.reviewFlags).toContain("NEGATIVE_NET_PAY");
  });

  it("enforces separation of duties, snapshot immutability, advance recovery caps, payslip PDF, and settlement safety", async () => {
    const statAmounts = calculateConfiguredStatutoryAmounts({
      grossEarningsMinor: 3_000_000n,
      basicEarningsMinor: 2_000_000n,
      employeeRateBps: 1200,
      employerRateBps: 1200,
      wageCeilingMinor: 1_500_000n,
    });
    expect(statAmounts.employeeDeductionMinor).toBe(180_000n);
    expect(statAmounts.employerContributionMinor).toBe(180_000n);

    const sched = buildRepaymentSchedule({
      principalMinor: 500_000n,
      monthlyRecoveryMinor: 200_000n,
    });
    expect(sched.map((s) => s.plannedAmountMinor)).toEqual([200_000n, 200_000n, 100_000n]);

    expect(
      computeSafePeriodRecovery({
        isDisbursed: false,
        approvalStatus: "APPROVED",
        remainingPrincipalMinor: 500_000n,
        scheduledMonthlyRecoveryMinor: 100_000n,
        alreadyRecoveredThisPeriod: false,
      }).recoverableMinor,
    ).toBe(0n);

    const adj = aggregateApprovedPayrollAdjustments([
      { id: "a1", category: "BONUS", direction: "EARNING", amountMinor: 250_000n, approvalStatus: "APPROVED" },
      { id: "a2", category: "OVERTIME", direction: "EARNING", amountMinor: 100_000n, approvalStatus: "PENDING" },
    ]);
    expect(adj.bonusMinor).toBe(250_000n);
    expect(adj.unapprovedCount).toBe(1);

    const batch = calculateBatchPayrollRunEntries([
      {
        employeeId: "emp-1",
        segments: [
          {
            compensationId: "c1",
            payableUnits: 30,
            denominatorUnits: 30,
            basicMinor: 3_000_000n,
            hraMinor: 500_000n,
            travelAllowanceMinor: 0n,
            specialAllowanceMinor: 0n,
          },
        ],
        bonusMinor: adj.bonusMinor,
        statutoryMode: {
          configured: true,
          ruleVersionId: "rule-v1",
          employeeContributionMinor: statAmounts.employeeDeductionMinor,
          employerContributionMinor: statAmounts.employerContributionMinor,
          taxWithholdingMinor: 0n,
        },
      },
    ]);

    expect(() =>
      approvePayrollRun({
        preparedByUserId: "hr-1",
        approverUserId: "hr-1",
        expectedSnapshotHash: batch.snapshotHash,
        currentSnapshotHash: batch.snapshotHash,
        hasReviewRequiredEntries: false,
        statutoryUnconfiguredBlocked: false,
        currentStatus: "PENDING_APPROVAL",
      }),
    ).toThrow(/Separation of duties/);

    const approved = approvePayrollRun({
      preparedByUserId: "hr-1",
      reviewedByUserId: "hr-2",
      approverUserId: "owner-1",
      expectedSnapshotHash: batch.snapshotHash,
      currentSnapshotHash: batch.snapshotHash,
      hasReviewRequiredEntries: false,
      statutoryUnconfiguredBlocked: false,
      currentStatus: "PENDING_APPROVAL",
    });
    expect(approved.approved).toBe(true);

    expect(() =>
      assertCanDisburse({
        runStatus: "APPROVED", // Not yet POSTED!
        approvedSnapshotHash: batch.snapshotHash,
        currentSnapshotHash: batch.snapshotHash,
        approverUserId: "owner-1",
        paymentAuthorizerUserId: "acc-1",
      }),
    ).toThrow(/must be POSTED/);

    expect(() =>
      assertNoDuplicateRegularEmployeeRun({
        runType: "REGULAR",
        existingRegularPeriodEmployeeIds: new Set(["emp-1"]),
        employeeId: "emp-1",
      }),
    ).toThrow(/Duplicate regular payroll entry/);

    expect(() => assertLiveBankTransferExecutionAllowed(true)).toThrow(/disabled by safety policy/);

    const bankExport = buildBankPaymentExportFile([
      {
        employeeCode: "EMP-001",
        employeeName: "=FormulaTest",
        bankName: "HDFC Bank",
        accountLast4: "4421",
        routingLast4: "0012",
        amountMajor: "35700.00",
        currency: "INR",
        paymentReference: "PAY-2026-12-001",
      },
    ]);
    expect(bankExport.csvContent).toContain("'=FormulaTest");

    const payslipSnap = buildPayslipSnapshot({
      schoolName: "Oakridge International Academy",
      schoolAddress: "Sector 14, Pune",
      branchName: "Main Campus",
      payslipNumber: "PAY-202612-0001",
      periodLabel: "December 2026",
      payDateIso: "2027-01-05",
      employeeCode: "EMP-001",
      employeeName: "Raghav Kulkarni",
      departmentName: "Mathematics",
      designationName: "Senior Lecturer",
      currency: "INR",
      payableUnits: 30,
      denominatorUnits: 30,
      earnings: batch.entries[0]!.earnings.map((e) => ({ code: e.code, name: e.name, amountMinor: e.amountMinor })),
      deductions: batch.entries[0]!.deductions.map((d) => ({ code: d.code, name: d.name, amountMinor: d.amountMinor })),
      employerContributions: [
        { code: "STATUTORY_ER", name: "Employer Statutory", amountMinor: statAmounts.employerContributionMinor },
      ],
      grossEarningsMinor: batch.entries[0]!.grossEarningsMinor,
      totalDeductionsMinor: batch.entries[0]!.totalDeductionsMinor,
      netSalaryMinor: batch.entries[0]!.netSalaryMinor,
      paymentStatus: "PAID",
      paidDateIso: "2027-01-05",
    });

    const pdf = await renderPayslipPdfBuffer(payslipSnap);
    expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");

    expect(() =>
      evaluateEmployeeFinalSettlement({
        employeeId: "emp-1",
        lastWorkingDate: new Date("2026-12-20"),
        outstandingSalaryMinor: 1_500_000n,
        approvedReimbursementsMinor: 0n,
        outstandingAdvancesAndLoansMinor: 100_000n,
        leaveEncashmentPolicyConfigured: false,
        leaveEncashmentMinor: 50_000n,
        statutoryGratuityPolicyConfigured: false,
        clearanceCompleted: true,
      }),
    ).toThrow(/cannot be fabricated/);
  });
});
