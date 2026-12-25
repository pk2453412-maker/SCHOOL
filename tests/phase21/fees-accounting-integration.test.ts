import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  buildPresetInstallmentDates,
  calculateDiscount,
  calculateLateFee,
  createReceiptQrPayload,
  generateInstallmentSchedule,
  parseMinorUnits,
  sanitizeSpreadsheetCell,
  verifyReceiptQrSignature,
} from "@arclivo/finance";
import {
  assignFeeStructureToStudents,
  collectStudentFeePayment,
  createAndApproveOrCompleteRefund,
  createFeeCategory,
  createVersionedFeeStructure,
  decideRefundApproval,
  generateFeeInvoicesForAssignments,
  getFinanceDashboardSummary,
  getOutstandingFeesAndAging,
  getReceiptAndDownloadPdf,
  getStudentFinancialLedger,
  reverseVerifiedPayment,
  verifyClaimedPayment,
} from "@/server/finance/fees.service";
import {
  createChartOfAccount,
  createExpenseRecord,
  createFinancialYear,
  createManualJournalDraft,
  deactivateChartOfAccount,
  decideExpenseApproval,
  getGeneralLedger,
  getTrialBalanceAndStatements,
  listChartOfAccounts,
  listFinancialYearsAndPeriods,
  payApprovedExpense,
  postAccountingJournal,
  recordNonFeeIncome,
  reverseAccountingJournal,
  updateAccountingPeriodStatus,
} from "@/server/finance/accounting.service";
import { runThreeSchoolFinanceSimulation, seedSchoolFinanceBaselineInDatabase } from "@/server/finance/demo-seed";
import { BRANCH_A, dbStore, resetMockDb, SCHOOL_A, seedMockStudent, SESSION_A, switchMockActor } from "./db-mock";

describe("Phase 21 Fees, Receipts, Refunds & Double-Entry Accounting Integration", () => {
  let tmpStorageRoot = "";

  beforeAll(() => {
    tmpStorageRoot = mkdtempSync(join(tmpdir(), "arclivo-fin-test-"));
    process.env.STORAGE_ROOT = tmpStorageRoot;
  });

  afterAll(() => {
    delete process.env.STORAGE_ROOT;
    rmSync(tmpStorageRoot, { recursive: true, force: true });
  });

  beforeEach(() => {
    resetMockDb();
  });

  it("handles deterministic fee structures, exact installments, duplicate invoice protection, partial & advance payments, receipts, discounts, refunds, and reversals", async () => {
    await createFinancialYear({
      code: "FY2026-27",
      name: "FY 2026-27",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    });

    const tuitionCat = await createFeeCategory({
      code: "TUITION",
      name: "Tuition Fee",
      frequency: "QUARTERLY",
      isOptional: false,
      isRefundable: false,
    });
    const depositCat = await createFeeCategory({
      code: "SECDEP",
      name: "Security Deposit",
      frequency: "ONE_TIME",
      isOptional: true,
      isRefundable: true,
    });
    expect(depositCat.isRefundable).toBe(true);
    expect(depositCat.refundPolicy).toBe("REFUNDABLE_LIABILITY");

    // 1. Installment determinism without rounding loss across odd minor amounts
    const schedule = generateInstallmentSchedule({
      totalMinor: 3_500_005n,
      slices: buildPresetInstallmentDates({ frequency: "QUARTERLY", startDateIso: "2026-04-01" }),
    });
    expect(schedule.reduce((s, x) => s + x.amountMinor, 0n)).toBe(3_500_005n);

    // 2. Versioned fee structure + student enrollment eligibility + duplicate assignment prevention
    const createdStruct = await createVersionedFeeStructure({
      academicSessionId: SESSION_A,
      branchId: BRANCH_A,
      name: "Class VIII Annual Plan",
      effectiveFrom: "2026-04-01",
      items: [
        { feeCategoryId: tuitionCat.id, amountDecimal: "8000.00", isOptional: false },
        { feeCategoryId: depositCat.id, amountDecimal: "2000.00", isOptional: true },
      ],
    });
    const structure = createdStruct.structure;

    const studentA = randomUUID();
    const studentOptOut = randomUUID();
    seedMockStudent({ schoolId: SCHOOL_A, studentId: studentA, admissionNumber: "ADM-001", name: "Rohan Mehta" });
    seedMockStudent({ schoolId: SCHOOL_A, studentId: studentOptOut, admissionNumber: "ADM-002", name: "Neha Kulkarni" });

    // Student A does NOT opt into optional deposit => only charged Tuition ₹8,000
    const assigned = await assignFeeStructureToStudents({
      feeStructureId: structure.id,
      academicSessionId: SESSION_A,
      studentIds: [studentA],
      optedInCategoryIds: [],
    });
    expect(assigned.assignedCount).toBe(1);

    // Duplicate assignment rejected
    await expect(
      assignFeeStructureToStudents({
        feeStructureId: structure.id,
        academicSessionId: SESSION_A,
        studentIds: [studentA],
      }),
    ).rejects.toThrow();

    // 3. Invoice generation & duplicate idempotency
    const invBatch1 = await generateFeeInvoicesForAssignments({
      academicSessionId: SESSION_A,
      branchId: BRANCH_A,
      billingPeriodKey: "2026-Q1",
      dueDate: "2026-04-15",
      issueImmediately: true,
    });
    expect(invBatch1.createdCount).toBe(1);
    const invoiceId = invBatch1.invoices[0]!.id;
    expect(invBatch1.invoices[0]!.totalMinor).toBe("800000");

    const invBatchDuplicate = await generateFeeInvoicesForAssignments({
      academicSessionId: SESSION_A,
      branchId: BRANCH_A,
      billingPeriodKey: "2026-Q1",
      dueDate: "2026-04-15",
    });
    expect(invBatchDuplicate.createdCount).toBe(0);

    // 4. Discount cap & Late fee calculation sanity
    const cappedDiscount = calculateDiscount({
      rule: { mode: "FIXED", fixedAmountMinor: 900_000n, percentageBps: 0, maxDiscountMinor: 500_000n },
      eligibleAmountMinor: 800_000n,
    });
    expect(cappedDiscount).toBe(500_000n);

    const late = calculateLateFee({
      rule: {
        mode: "DAILY_FIXED",
        fixedAmountMinor: 0n,
        dailyAmountMinor: 5_000n,
        percentageBps: 0,
        gracePeriodDays: 5,
        maxPenaltyMinor: 30_000n,
      },
      dueDate: new Date("2026-04-01"),
      asOfDate: new Date("2026-04-16"),
      baseOutstandingMinor: 800_000n,
    });
    expect(late).toBe(30_000n); // capped at max ₹300

    // 5. Partial payment Collection (₹3,000 CASH) -> immediate verification & PDF receipt
    const partial = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "3000.00",
      method: "CASH",
      idempotencyKey: "pay-partial-1",
      allocations: [{ invoiceId, amountDecimal: "3000.00" }],
      verifyImmediately: true,
    });
    expect(partial.payment.status).toBe("VERIFIED");
    expect(partial.receipt?.receiptNumber).toBeTruthy();

    // Verify receipt PDF output & non-PII QR verification token
    const pdf = await getReceiptAndDownloadPdf(partial.receipt!.id, "A4");
    expect(Buffer.from(pdf.base64, "base64").subarray(0, 4).toString("utf8")).toBe("%PDF");
    const qrToken = createReceiptQrPayload({
      schoolId: SCHOOL_A,
      receiptNumber: partial.receipt!.receiptNumber,
      issuedAtIso: "2026-04-05T10:00:00Z",
      amountFormatted: "₹3,000.00",
      cancelled: false,
      secret: "qr-signing-secret",
    });
    const decodedQr = JSON.parse(qrToken) as { r: string; d: string; sig: string };
    expect(decodedQr.r).toBe(partial.receipt!.receiptNumber);
    expect(qrToken).not.toContain("Rohan");
    expect(
      verifyReceiptQrSignature({
        schoolId: SCHOOL_A,
        receiptNumber: partial.receipt!.receiptNumber,
        issuedDate: decodedQr.d,
        cancelled: false,
        signature: decodedQr.sig,
        secret: "qr-signing-secret",
      }),
    ).toBe(true);

    // 6. Excess payment (₹7,000 via UPI claimed -> pending verification, then verified)
    // Outstanding is ₹5,000 => ₹5,000 allocates to invoice, ₹2,000 goes into StudentCredit advance!
    const claimedUpi = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "7000.00",
      method: "UPI",
      externalReference: "UTR99887766",
      idempotencyKey: "pay-upi-excess",
      allocations: [{ invoiceId, amountDecimal: "5000.00" }],
      verifyImmediately: false,
    });
    expect(claimedUpi.payment.status).toBe("PENDING_VERIFICATION");
    expect(claimedUpi.receipt).toBeNull();

    const verifiedUpi = await verifyClaimedPayment(claimedUpi.payment.id);
    expect(verifiedUpi.payment?.status ?? verifiedUpi.status).toBe("VERIFIED");
    expect(verifiedUpi.receipt?.receiptNumber).toBeTruthy();

    // Verified UPI receipt now includes full PDF buffer, student snapshot, and QR signature hash
    const verifiedUpiPdf = await getReceiptAndDownloadPdf(verifiedUpi.receipt!.id, "COMPACT_80MM");
    expect(Buffer.from(verifiedUpiPdf.base64, "base64").subarray(0, 4).toString("utf8")).toBe("%PDF");

    // Bounced/Returned cheque moves to FAILED and cannot be later verified into a paid receipt
    const badCheque = await collectStudentFeePayment({
      studentId: studentA,
      branchId: BRANCH_A,
      amountDecimal: "500.00",
      method: "CHEQUE",
      chequeNumber: "889012",
      chequeBankName: "HDFC Bank",
      idempotencyKey: "pay-cheque-bounced",
      allocations: [],
      verifyImmediately: false,
    });
    expect(badCheque.payment.status).toBe("PENDING_VERIFICATION");
    await verifyClaimedPayment(badCheque.payment.id, "DEPOSITED");
    await verifyClaimedPayment(badCheque.payment.id, "RETURNED");
    await expect(verifyClaimedPayment(badCheque.payment.id)).rejects.toThrow(/Cannot verify a failed payment/i);

    // Confirm student ledger shows 8,000 invoiced, 10,000 collected, 2,000 available credit, 0 pending!
    const ledger = await getStudentFinancialLedger(studentA);
    expect(ledger.totals.totalInvoicedMinor).toBe("800000");
    expect(ledger.totals.totalCollectedMinor).toBe("1000000");
    expect(ledger.totals.availableCreditMinor).toBe("200000");
    expect(ledger.totals.totalOutstandingMinor).toBe("0");

    // 7. Refund limits & approval workflow
    await expect(
      createAndApproveOrCompleteRefund({
        paymentId: partial.payment.id,
        amountDecimal: "3500.00", // > ₹3,000 original payment!
        refundReason: "EXCESS_PAYMENT",
        reasonNotes: "Over-refund attempt",
        method: "BANK_TRANSFER",
      }),
    ).rejects.toThrow();

    const pendingRefund = await createAndApproveOrCompleteRefund({
      paymentId: verifiedUpi.payment?.id ?? claimedUpi.payment.id,
      amountDecimal: "1000.00",
      refundReason: "EXCESS_PAYMENT",
      reasonNotes: "Excess advance return",
      method: "BANK_TRANSFER",
      completeImmediately: false,
    });
    expect(pendingRefund.status).toBe("REQUESTED");
    await expect(decideRefundApproval(pendingRefund.id, "APPROVE")).rejects.toThrow(/self-approve/i);
    switchMockActor({ userId: "user-finance-director", schoolId: SCHOOL_A });
    const approvedRefund = await decideRefundApproval(pendingRefund.id, "APPROVE");
    expect(approvedRefund.status).toBe("APPROVED");
    const completedRefund = await decideRefundApproval(pendingRefund.id, "COMPLETE", "BANKREF123");
    expect(completedRefund.status).toBe("COMPLETED");

    // 8. Reversal preserves original payment record + Trial Balance stays balanced!
    const reversal = await reverseVerifiedPayment(partial.payment.id, "Cashier miskeyed student payment entry");
    expect(reversal.reversedPaymentId).toBe(partial.payment.id);
    expect(reversal.reversalJournalId).toBeTruthy();

    const tb = await getTrialBalanceAndStatements();
    expect(tb.trialBalance.reconciles).toBe(true);
    expect(tb.trialBalance.totalClosingDebitMinor).toBe(tb.trialBalance.totalClosingCreditMinor);
    expect(tb.balanceSheet.reconciles).toBe(true);

    // Dashboard & Aging KPIs pull live figures accurately
    const outstanding = await getOutstandingFeesAndAging();
    expect(BigInt(outstanding.totalOutstandingMinor)).toBeGreaterThanOrEqual(0n);
    const dash = await getFinanceDashboardSummary();
    expect(dash.currency).toBe("INR");
  });

  it("enforces double-entry invariants, closed-period blocking, expense dual-control, CSV injection sanitization, and 3-school simulation", async () => {
    const fy = await createFinancialYear({
      code: "FY2026-27",
      name: "FY 2026-27",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    });

    const accounts = await listChartOfAccounts();
    const cashAcc = accounts.find((a) => a.code === "1010")!;
    const bankAcc = accounts.find((a) => a.code === "1020")!;
    const miscInc = accounts.find((a) => a.code === "4100")!;

    // Reject unbalanced journal draft
    await expect(
      createManualJournalDraft({
        transactionDate: "2026-04-10",
        description: "Bad unbalanced entry",
        lines: [
          { accountId: bankAcc.id, debitDecimal: "1000.00" },
          { accountId: cashAcc.id, creditDecimal: "900.00" },
        ],
      }),
    ).rejects.toThrow(/balance|unbalanced|match/i);

    // Post valid journal & reverse
    const validDraft = await createManualJournalDraft({
      transactionDate: "2026-04-10",
      description: "Petty cash replenishment",
      lines: [
        { accountId: cashAcc.id, debitDecimal: "5000.00" },
        { accountId: bankAcc.id, creditDecimal: "5000.00" },
      ],
    });
    const posted = await postAccountingJournal(validDraft.id);
    expect(posted.status).toBe("POSTED");

    const reversed = await reverseAccountingJournal(posted.id, "Adjustment for wrong branch allocation");
    expect(reversed.status).toBe("POSTED");

    // Income recording rejects inter-account transfers
    await expect(
      recordNonFeeIncome({
        category: "BANK_TRANSFER",
        description: "Internal sweep",
        transactionDate: "2026-04-11",
        amountDecimal: "1000.00",
        paymentMethod: "BANK_TRANSFER",
        accountId: miscInc.id,
        isInterAccountTransfer: true,
      }),
    ).rejects.toThrow();

    // Expense approval prevents self-approval
    const utilExpAcc = accounts.find((a) => a.accountType === "EXPENSE")!;
    dbStore.expenseCategories.set("cat-elec", {
      id: "cat-elec",
      schoolId: SCHOOL_A,
      code: "ELECTRICITY",
      name: "Electricity Utility",
      expenseAccountId: utilExpAcc.id,
    });
    const expense = await createExpenseRecord({
      expenseCategoryId: "cat-elec",
      branchId: BRANCH_A,
      description: "April Utility Bill",
      transactionDate: "2026-04-12",
      amountDecimal: "1250.00",
      paymentMethod: "BANK_TRANSFER",
    });
    expect(expense.status).toBe("SUBMITTED");
    await expect(
      decideExpenseApproval(expense.id, { decision: "APPROVE" }),
    ).rejects.toThrow(/self/i);

    // Separate accounts officer approves and pays
    switchMockActor({ userId: "user-accountant-2", schoolId: SCHOOL_A });
    const approvedExp = await decideExpenseApproval(expense.id, { decision: "APPROVE" });
    expect(approvedExp.status).toBe("APPROVED");
    const paidExp = await payApprovedExpense(expense.id);
    expect(paidExp.status).toBe("PAID");

    // Cannot deactivate an account with posted transactions
    await expect(deactivateChartOfAccount(bankAcc.id)).rejects.toThrow();
    const customAcc = await createChartOfAccount({
      code: "5890",
      name: "Temporary Misc Expense",
      type: "EXPENSE",
    });
    expect(customAcc.code).toBe("5890");

    // Closed accounting period blocks ordinary postings
    const fyList = await listFinancialYearsAndPeriods();
    const aprilPeriod = fyList.financialYears[0]!.periods.find((p: { periodNumber: number }) => p.periodNumber === 1)!;
    const closedPeriod = await updateAccountingPeriodStatus(aprilPeriod.id, { action: "CLOSE" });
    expect(closedPeriod.status).toBe("CLOSED");
    await expect(
      createManualJournalDraft({
        transactionDate: "2026-04-15",
        description: "Posting into closed April period",
        lines: [
          { accountId: cashAcc.id, debitDecimal: "100.00" },
          { accountId: bankAcc.id, creditDecimal: "100.00" },
        ],
      }),
    ).rejects.toThrow();

    // General ledger & CSV injection defense
    const gl = await getGeneralLedger({ accountId: bankAcc.id });
    expect(gl.accounts).toHaveLength(1);
    expect(sanitizeSpreadsheetCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");

    // 3-School deterministic simulation + DB seed check
    const demoResults = runThreeSchoolFinanceSimulation();
    expect(demoResults).toHaveLength(3);
    for (const r of demoResults) {
      expect(r.trialBalanceReconciles).toBe(true);
      expect(r.balanceSheetReconciles).toBe(true);
      expect(r.tenantIsolationVerified).toBe(true);
    }
    // Controlled REOPEN permits authorized post-close adjustment
    const reopened = await updateAccountingPeriodStatus(aprilPeriod.id, {
      action: "REOPEN",
      reason: "Reopening April to post verified audit grant entry",
    });
    expect(reopened.status).toBe("REOPENED");

    const seedRes = await seedSchoolFinanceBaselineInDatabase(SCHOOL_A);
    expect(seedRes.ok).toBe(true);
    expect(parseMinorUnits("150.50", "INR").amountMinor).toBe(15_050n);
  });
});
