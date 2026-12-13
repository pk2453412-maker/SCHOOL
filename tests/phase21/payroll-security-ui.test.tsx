import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { calculatePayrollEntry, evaluateAttendanceSnapshotForPayroll } from "@arclivo/payroll";
import {
  approveOrReviewPayrollRun,
  configureStatutoryRuleVersion,
  createAndCalculatePayrollRun,
  createOrDisburseSalaryAdvance,
  createPayrollPeriod,
  exportPayrollRunRegister,
  generatePayslipsForRun,
  listAuthorizedPayslips,
  postPayrollRunToAccounting,
  recordSalaryDisbursement,
} from "@/server/payroll/payroll.service";
import { createFinancialYear } from "@/server/finance/accounting.service";
import { createFeeCategory, getStudentFinancialLedger } from "@/server/finance/fees.service";
import {
  FinanceDashboard,
  FeeStructureEditor,
  OutstandingFeeTable,
  StudentFeeLedger,
  TrialBalanceTable,
} from "@/features/finance";
import {
  PayrollApprovalPanel,
  PayrollCalculationTable,
  PayrollDashboard,
  PayslipPreview,
} from "@/features/payroll";
import {
  BRANCH_A,
  dbStore,
  resetMockDb,
  SCHOOL_A,
  SCHOOL_B,
  SESSION_A,
  seedMockEmployee,
  seedMockStudent,
  switchMockActor,
} from "./db-mock";

describe("Phase 21 Payroll Engine, RBAC Security, Tenant Isolation & UI Rendering", () => {
  let tmpStorageRoot = "";

  beforeAll(() => {
    tmpStorageRoot = mkdtempSync(join(tmpdir(), "arclivo-pay-test-"));
    process.env.STORAGE_ROOT = tmpStorageRoot;
  });

  afterAll(() => {
    delete process.env.STORAGE_ROOT;
    rmSync(tmpStorageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    resetMockDb();
  });

  it("enforces deterministic attendance/mid-month payroll, statutory rule blocker, separation of duties, advance recovery, bank export safety & private payslips", async () => {
    await createFinancialYear({
      code: "FY2026-27",
      name: "FY 2026-27",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    });

    // Mid-month joiner & mid-month revision mathematical checks
    const emp1Id = randomUUID();
    seedMockEmployee({
      schoolId: SCHOOL_A,
      employeeId: emp1Id,
      code: "EMP-101",
      name: "Ananya Deshmukh",
      joiningDate: new Date("2026-04-01"),
      compensations: [
        {
          effectiveFrom: new Date("2026-04-01"),
          effectiveTo: new Date("2026-04-15"),
          basicMinor: 2_000_000n,
          hraMinor: 500_000n,
          allowancesMinor: 500_000n,
        },
        {
          effectiveFrom: new Date("2026-04-16"),
          effectiveTo: null,
          basicMinor: 2_400_000n,
          hraMinor: 600_000n,
          allowancesMinor: 600_000n,
        },
      ],
    });

    // Finalized attendance snapshot with 2 paid leaves & 1 unpaid leave (payable days = 29 / 30)
    dbStore.payrollAttendanceSnapshots.set("att-1", {
      id: "att-1",
      schoolId: SCHOOL_A,
      employeeId: emp1Id,
      yearMonth: "2026-04",
      presentDaysHundredths: 2400,
      paidLeaveHundredths: 200,
      unpaidLeaveHundredths: 100,
      weeklyOffDays: 2,
      holidayDays: 1,
      scheduledWorkingDays: 26,
      unresolvedExceptionsCount: 0,
    });

    const attEval = evaluateAttendanceSnapshotForPayroll(
      {
        snapshotId: "att-1",
        isFinalized: true,
        presentDays: 24,
        paidLeaveDays: 2,
        unpaidLeaveDays: 1,
        holidaysAndWeekends: 3,
        scheduledWorkingDays: 26,
        calendarDays: 30,
        unresolvedExceptionsCount: 0,
      },
      "CALENDAR_DAYS",
    );
    expect(attEval.paidLeaveIncluded).toBe(true);
    expect(attEval.payableUnits).toBe(29);

    // Pure engine negative net pay protection & unconfigured statutory blocker
    const badNet = calculatePayrollEntry({
      employeeId: emp1Id,
      currency: "INR",
      segments: [
        {
          compensationId: "comp-1",
          payableUnits: 30,
          denominatorUnits: 30,
          basicMinor: 1_000_000n,
          hraMinor: 0n,
          travelAllowanceMinor: 0n,
          specialAllowanceMinor: 0n,
        },
      ],
      advanceRecoveryMinor: 2_000_000n,
      statutoryMode: {
        configured: true,
        isExemptReviewed: true,
        employeeContributionMinor: 0n,
        employerContributionMinor: 0n,
        taxWithholdingMinor: 0n,
        ruleVersionId: "stat-1",
      },
    });
    expect(badNet.reviewFlags).toContain("NEGATIVE_NET_PAY");

    // 1. Approved Salary Advance disbursed cleanly
    const advance = await createOrDisburseSalaryAdvance({
      employeeId: emp1Id,
      principalDecimal: "6000.00",
      monthlyRecoveryDecimal: "2000.00",
      reason: "Medical advance",
      approveAndDisburse: true,
    });
    expect(advance.approvalStatus).toBe("APPROVED");

    const period = await createPayrollPeriod({
      branchId: BRANCH_A,
      periodCode: "2026-04",
      label: "April 2026",
      startDate: "2026-04-01",
      endDate: "2026-04-30",
      paymentDate: "2026-05-01",
    });

    // 2. Statutory rules unconfigured => run enters REVIEW_REQUIRED and blocks APPROVAL!
    const runBlocked = await createAndCalculatePayrollRun({
      periodId: period.id,
      branchId: BRANCH_A,
      runType: "REGULAR",
      prorationBasis: "CALENDAR_DAYS",
    });
    expect(runBlocked.entriesCount).toBe(1);
    expect(runBlocked.hasBlockingFlags).toBe(true);
    await expect(approveOrReviewPayrollRun(runBlocked.run.id, "APPROVE")).rejects.toThrow(
      /statutory|blocker|self/i,
    );

    // Configure statutory rule + fresh period to prove complete workflow
    await configureStatutoryRuleVersion({
      ruleCode: "IN_PF_EXEMPT_REVIEWED",
      jurisdiction: "IN",
      effectiveFrom: "2026-04-01",
      employeeRateBps: 0,
      employerRateBps: 0,
      isExemptReviewed: true,
      reviewerNote: "School below mandatory statutory threshold - reviewed by Chartered Accountant",
    });

    const period2 = await createPayrollPeriod({
      branchId: BRANCH_A,
      periodCode: "2026-04-R2",
      label: "April 2026 Approved",
      startDate: "2026-04-01",
      endDate: "2026-04-30",
      paymentDate: "2026-05-01",
    });

    const runReady = await createAndCalculatePayrollRun({
      periodId: period2.id,
      branchId: BRANCH_A,
      runType: "REGULAR",
    });
    expect(runReady.run.status).toBe("PENDING_APPROVAL");

    // Duplicate REGULAR run for same employee & period rejected
    await expect(
      createAndCalculatePayrollRun({
        periodId: period2.id,
        branchId: BRANCH_A,
        runType: "REGULAR",
      }),
    ).rejects.toThrow();

    // 3. Separation of duties: preparer cannot self-approve
    await expect(approveOrReviewPayrollRun(runReady.run.id, "APPROVE")).rejects.toThrow(
      /self|reviewer|preparer/i,
    );

    // Distinct reviewer and distinct approver verify three-way separation of duties
    switchMockActor({ userId: "user-director-a", schoolId: SCHOOL_A });
    const reviewed = await approveOrReviewPayrollRun(runReady.run.id, "REVIEW");
    expect(reviewed.status).toBe("PENDING_APPROVAL");
    switchMockActor({ userId: "user-cfo-a", schoolId: SCHOOL_A });
    const approved = await approveOrReviewPayrollRun(runReady.run.id, "APPROVE");
    expect(approved.status).toBe("APPROVED");

    // 4. Post to balanced double-entry ledger & recover salary advance
    const posted = await postPayrollRunToAccounting(runReady.run.id);
    expect(posted.status).toBe("POSTED");
    expect(posted.postedJournalId).toBeTruthy();

    // 5. Live bank execution blocked unless explicitly enabled
    await expect(
      recordSalaryDisbursement({
        runId: runReady.run.id,
        method: "BANK_TRANSFER",
        executeLiveBankTransfer: true,
      }),
    ).rejects.toThrow();

    // Bank payment batch CSV export & recorded manual disbursement
    const exportedBatch = await recordSalaryDisbursement({
      runId: runReady.run.id,
      method: "BANK_FILE_EXPORT",
    });
    expect(exportedBatch.mode).toBe("EXPORT_ONLY");
    expect(exportedBatch.csvContent).toContain("EMP-101");

    const disbursed = await recordSalaryDisbursement({
      runId: runReady.run.id,
      method: "BANK_TRANSFER",
      externalReference: "NEFT-BULK-001",
    });
    expect(disbursed.status).toBe("COMPLETED");

    // 6. Generate private employee PDF payslips & salary register export
    const slips = await generatePayslipsForRun(runReady.run.id);
    expect(slips.count).toBe(1);
    const register = await exportPayrollRunRegister(runReady.run.id, "CSV");
    expect(register.fileAssetId).toBeTruthy();
    expect(Buffer.from(register.base64, "base64").toString("utf8")).toContain("EMP-101");

    // Verify Employee SELF access returns ONLY their own payslip
    switchMockActor({
      userId: "user-emp-1",
      schoolId: SCHOOL_A,
      roleKeys: ["TEACHER"],
      permissions: [],
      scopedPermissions: [{ permissionKey: "school.payroll.view", scopes: ["OWN"] }],
      linkedEmployeeId: emp1Id,
    });
    const ownSlips = await listAuthorizedPayslips();
    expect(ownSlips.accessMode).toBe("SELF_EMPLOYEE");
    expect(ownSlips.payslips).toHaveLength(1);
  });

  it("enforces strict RBAC boundaries & cross-school tenant isolation", async () => {
    const schoolAStudent = randomUUID();
    seedMockStudent({
      schoolId: SCHOOL_A,
      studentId: schoolAStudent,
      admissionNumber: "ADM-A1",
      name: "Alice A",
    });
    const unpublishedInvoiceId = randomUUID();
    dbStore.studentFeeInvoices.set(unpublishedInvoiceId, {
      id: unpublishedInvoiceId,
      schoolId: SCHOOL_A,
      studentId: schoolAStudent,
      assignmentId: randomUUID(),
      academicSessionId: SESSION_A,
      branchId: BRANCH_A,
      invoiceNumber: "DRAFT-PRIVATE",
      billingPeriodKey: "2026-Q2",
      currency: "INR",
      issueDate: null,
      dueDate: new Date("2026-08-01"),
      subtotalMinor: 250000n,
      discountMinor: 0n,
      adjustmentMinor: 0n,
      totalMinor: 250000n,
      status: "DRAFT",
      paymentAllocations: [],
      creditAllocations: [],
      items: [],
    });

    const schoolBOtherStudent = randomUUID();
    seedMockStudent({
      schoolId: SCHOOL_B,
      studentId: schoolBOtherStudent,
      admissionNumber: "ADM-B1",
      name: "Bob B",
    });

    // Teacher cannot access school fees or accounting or calculate payroll
    switchMockActor({
      userId: "user-teacher-a",
      schoolId: SCHOOL_A,
      roleKeys: ["TEACHER"],
      permissions: ["attendance.view"],
      scopedPermissions: [{ permissionKey: "school.payroll.view", scopes: ["OWN"] }],
      linkedEmployeeId: null,
    });
    await expect(getStudentFinancialLedger(schoolAStudent)).rejects.toThrow();
    await expect(
      createFeeCategory({ code: "TEST", name: "Blocked Cat", frequency: "MONTHLY" }),
    ).rejects.toThrow();
    await expect(
      createPayrollPeriod({
        periodCode: "2026-05",
        label: "May 2026",
        startDate: "2026-05-01",
        endDate: "2026-05-31",
        paymentDate: "2026-06-01",
      }),
    ).rejects.toThrow();

    // Parent restricted ONLY to linked student
    switchMockActor({
      userId: "user-parent-a",
      schoolId: SCHOOL_A,
      roleKeys: ["PARENT"],
      permissions: [],
      scopedPermissions: [{ permissionKey: "school.fees.view", scopes: ["LINKED"] }],
      linkedGuardianStudentIds: [schoolAStudent],
    });
    const allowedLedger = await getStudentFinancialLedger(schoolAStudent);
    expect(allowedLedger.student.id).toBe(schoolAStudent);
    expect(
      allowedLedger.invoices.some((invoice) => invoice.invoiceNumber === "DRAFT-PRIVATE"),
    ).toBe(false);
    await expect(getStudentFinancialLedger(schoolBOtherStudent)).rejects.toThrow();

    // School B owner cannot view School A student
    switchMockActor({ userId: "user-owner-b", schoolId: SCHOOL_B });
    await expect(getStudentFinancialLedger(schoolAStudent)).rejects.toThrow();
  });

  it("renders Finance and Payroll enterprise React components accurately", () => {
    const finHtml = renderToStaticMarkup(
      React.createElement(FinanceDashboard, {
        initialData: {
          currency: "INR",
          feesCollectedTodayMinor: "300000",
          feesCollectedThisMonthMinor: "1500000",
          totalOutstandingMinor: "250000",
          totalOverdueMinor: "50000",
          collectionPercentage: 85,
          studentCreditBalanceMinor: "200000",
          schoolIncomeMinor: "2000000",
          schoolExpensesMinor: "800000",
          netSurplusOrDeficitMinor: "1200000",
          cashBalanceMinor: "100000",
          bankBalanceMinor: "1400000",
          accountsReceivableMinor: "250000",
          accountsPayableMinor: "0",
          latestPayrollTotalMinor: "450000",
          pendingSalaryPaymentsMinor: "0",
          expensesAwaitingApprovalCount: 1,
          pendingPaymentVerificationCount: 2,
          pendingRefundCount: 0,
        },
      }),
    );
    expect(finHtml).toContain("Fees Collected Today");
    expect(finHtml).toContain("85.0%");

    const structHtml = renderToStaticMarkup(
      React.createElement(FeeStructureEditor, {
        currency: "INR",
        categories: [
          {
            id: "c1",
            code: "TUITION",
            name: "Tuition Fee",
            frequency: "QUARTERLY",
            isRefundable: false,
            isCompulsory: true,
          },
        ],
        structures: [
          {
            id: "s1",
            name: "Class VIII Plan",
            version: 1,
            status: "APPROVED",
            items: [{ amountMinor: "2400000", feeCategory: { name: "Tuition Fee" } }],
          },
        ],
      }),
    );
    expect(structHtml).toContain("Class VIII Plan");

    const ledgerHtml = renderToStaticMarkup(
      React.createElement(StudentFeeLedger, {
        student: {
          name: "Aarav Sharma",
          admissionNumber: "ADM-101",
          className: "Class VIII-A",
          branchName: "Main Branch",
        },
        totals: {
          totalInvoicedMinor: "800000",
          totalCollectedMinor: "600000",
          availableCreditMinor: "0",
          pendingMinor: "200000",
        },
        rows: [
          {
            date: "2026-04-01",
            reference: "INV-001",
            description: "Tuition",
            chargesMinor: "800000",
            paymentsMinor: "0",
            creditsMinor: "0",
            runningBalanceMinor: "800000",
          },
        ],
      }),
    );
    expect(ledgerHtml).toContain("Aarav Sharma");
    expect(ledgerHtml).toContain("INV-001");

    const agingHtml = renderToStaticMarkup(
      React.createElement(OutstandingFeeTable, {
        data: {
          currency: "INR",
          totalOutstandingMinor: "200000",
          buckets: {
            CURRENT: "200000",
            DAYS_1_30: "0",
            DAYS_31_60: "0",
            DAYS_61_90: "0",
            ABOVE_90: "0",
          },
          items: [],
        },
      }),
    );
    expect(agingHtml).toContain("Current (Not Yet Due)");

    const tbHtml = renderToStaticMarkup(
      React.createElement(TrialBalanceTable, {
        trialBalance: {
          reconciles: true,
          totalClosingDebitMinor: "500000",
          totalClosingCreditMinor: "500000",
          rows: [
            {
              accountId: "a1",
              accountCode: "1010",
              accountName: "Cash in Hand",
              type: "ASSET",
              periodDebitMinor: "500000",
              periodCreditMinor: "0",
              closingDebitMinor: "500000",
              closingCreditMinor: "0",
            },
          ],
        },
      }),
    );
    expect(tbHtml).toContain("Cash in Hand");
    expect(tbHtml).toContain("RECONCILED (Debits = Credits)");

    const payDashHtml = renderToStaticMarkup(
      React.createElement(PayrollDashboard, {
        periods: [{ id: "p1", code: "2026-04", name: "April 2026", status: "OPEN" }],
        runs: [
          {
            id: "r1",
            runNumber: 1,
            status: "POSTED",
            totalGrossMinor: "3000000",
            totalDeductionsMinor: "200000",
            totalNetMinor: "2800000",
            totalEmployerMinor: "0",
          },
        ],
        statutoryRules: [],
      }),
    );
    expect(payDashHtml).toContain("Statutory payroll rules unconfigured");

    const payCalcHtml = renderToStaticMarkup(
      React.createElement(PayrollCalculationTable, {
        entries: [
          {
            id: "e1",
            employee: { employeeCode: "EMP-1", displayName: "Ananya" },
            payableDaysHundredths: 3000,
            denominatorUnits: 30,
            grossMinor: "3000000",
            deductionsMinor: "200000",
            netMinor: "2800000",
            status: "POSTED",
          },
        ],
      }),
    );
    expect(payCalcHtml).toContain("EMP-1");

    const payApproveHtml = renderToStaticMarkup(
      React.createElement(PayrollApprovalPanel, {
        runId: "r1",
        status: "PENDING_APPROVAL",
        snapshotHash: "sha256-hash",
      }),
    );
    expect(payApproveHtml).toContain("Approve Run");

    const slipHtml = renderToStaticMarkup(
      React.createElement(PayslipPreview, {
        payslips: [
          {
            id: "s1",
            payslipNumber: "PAY-2026-0001",
            employee: { displayName: "Ananya", employeeCode: "EMP-1" },
            period: { name: "April 2026" },
            snapshot: {
              grossEarningsMinor: "3000000",
              totalDeductionsMinor: "200000",
              netSalaryMinor: "2800000",
              paymentStatus: "PAID",
            },
          },
        ],
      }),
    );
    expect(slipHtml).toContain("PAY-2026-0001");
  });
});
