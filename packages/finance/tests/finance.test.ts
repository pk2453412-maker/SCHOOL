import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  allocatePayment,
  assertExpenseApprovalAllowed,
  assertPeriodAllowsPosting,
  assertValidIncomeRecordPolicy,
  buildAdvanceCreditAllocationJournalLines,
  buildBalanceSheetReport,
  buildCashFlowFromPostedJournals,
  buildFeeCollectionJournalLines,
  buildFeeInvoiceJournalLines,
  buildFeeReceiptSnapshot,
  buildFeeRefundJournalLines,
  buildFinanceXlsxBuffer,
  buildFullFinancialStatementPack,
  buildIncomeAndExpenditureStatement,
  buildInterBankTransferJournalLines,
  buildPresetInstallmentDates,
  buildStudentFinancialLedger,
  buildTrialBalance,
  calculateCashRegisterSession,
  calculateDiscount,
  calculateLateFee,
  createReceiptQrPayload,
  createSandboxGatewayAdapter,
  decryptSensitiveFinancialField,
  encryptSensitiveFinancialField,
  evaluateRefundRequest,
  evaluateScholarshipAward,
  formatMinorUnits,
  feeAssignmentIdempotencyKey,
  generateInstallmentSchedule,
  invoiceLifecycleStatus,
  parseFinanceCsv,
  parseFinanceXlsxBuffer,
  parseMinorUnits,
  reconcileSubledgerWithControlAccount,
  renderFeeReceiptPdfBuffer,
  reverseJournalLines,
  serializeFinanceCsv,
  splitInstallments,
  suggestBankReconciliationMatches,
  validateJournalLines,
  validateWebhookAgainstOrder,
  verifyReceiptQrSignature,
} from "../src/index";

describe("@arclivo/finance enterprise suite", () => {
  it("keeps fee-assignment idempotency keys stable and within the database column limit", () => {
    const input = {
      studentId: "42cfe11a-e170-46ce-8256-ea4cc9ca02e2",
      academicSessionId: "8ede138e-84fb-4f1c-996d-4008ae02d066",
      structureId: "6c71a1a1-2aaf-4160-9741-c9eadfe2d3ec",
    };
    const key = feeAssignmentIdempotencyKey(input);

    expect(key).toBe(feeAssignmentIdempotencyKey(input));
    expect(key.length).toBeLessThanOrEqual(128);
  });

  it("performs exact BigInt monetary parsing, formatting, and zero-drift installment splitting", () => {
    const annual = parseMinorUnits("35000.00", "INR");
    expect(annual.amountMinor).toBe(3_500_000n);
    expect(formatMinorUnits(annual.amountMinor, "INR")).toBe("₹35,000.00");
    expect(formatMinorUnits(annual.amountMinor, "INR", "code")).toBe("INR 35,000.00");

    const threeTerms = splitInstallments(100_000n, [1n, 1n, 1n]);
    expect(threeTerms).toEqual([33_333n, 33_333n, 33_334n]);
    expect(threeTerms.reduce((a, b) => a + b, 0n)).toBe(100_000n);

    const schedule = generateInstallmentSchedule({
      totalMinor: 3_500_000n,
      slices: buildPresetInstallmentDates({ frequency: "QUARTERLY", startDateIso: "2026-04-01" }).map(
        (s) => ({ ...s, dueDateIso: s.dueDateIso }),
      ),
    });
    expect(schedule).toHaveLength(4);
    expect(schedule.reduce((sum, s) => sum + s.amountMinor, 0n)).toBe(3_500_000n);
  });

  it("enforces partial allocations, advance credits, discounts, late fees, and refund caps", () => {
    const allocation = allocatePayment({
      paymentAmountMinor: 500_000n,
      targets: [
        { invoiceId: "inv-1", outstandingMinor: 200_000n },
        { invoiceId: "inv-2", outstandingMinor: 100_000n },
      ],
    });
    expect(allocation.totalAllocatedMinor).toBe(300_000n);
    expect(allocation.unappliedCreditMinor).toBe(200_000n);

    const status = invoiceLifecycleStatus({
      totalMinor: 300_000n,
      discountMinor: 50_000n,
      allocatedMinor: 150_000n,
      dueDate: new Date("2026-06-15T00:00:00Z"),
      asOfDate: new Date("2026-06-01T00:00:00Z"),
      isCancelled: false,
      isDraft: false,
    });
    expect(status.status).toBe("PARTIALLY_PAID");
    expect(status.outstandingMinor).toBe(100_000n);

    expect(
      calculateDiscount({
        rule: {
          mode: "PERCENTAGE",
          fixedAmountMinor: 0n,
          percentageBps: 5000,
          maxDiscountMinor: 50_000n,
        },
        eligibleAmountMinor: 200_000n,
      }),
    ).toBe(50_000n);

    expect(
      calculateLateFee({
        rule: {
          mode: "DAILY_FIXED",
          fixedAmountMinor: 0n,
          dailyAmountMinor: 5_000n,
          percentageBps: 0,
          gracePeriodDays: 5,
          maxPenaltyMinor: 30_000n,
        },
        baseOutstandingMinor: 200_000n,
        dueDate: new Date("2026-06-01T00:00:00Z"),
        asOfDate: new Date("2026-06-15T00:00:00Z"),
      }),
    ).toBe(30_000n);

    expect(() =>
      evaluateRefundRequest({
        verifiedPaymentMinor: 500_000n,
        completedRefundsMinor: 300_000n,
        pendingOrApprovedRefundsMinor: 100_000n,
        requestedRefundMinor: 150_000n,
      }),
    ).toThrow(/exceeds available refundable amount/);

    const sch = evaluateScholarshipAward({
      scholarshipId: "sch-1",
      fundingSource: "State Trust",
      approvedAmountMinor: 150_000n,
      eligibleFeeMinor: 200_000n,
      sponsorFundsReceivedMinor: 0n,
    });
    expect(sch.recognizedAsCash).toBe(false);
    expect(sch.sponsorReceivableMinor).toBe(150_000n);
  });

  it("enforces double-entry invariants, trial balance, balance sheet, reversals, and period locks", () => {
    expect(
      validateJournalLines([
        { accountId: "1", accountCode: "1100", accountName: "Receivable", debitMinor: 50_000n, creditMinor: 0n },
        { accountId: "2", accountCode: "4010", accountName: "Tuition", debitMinor: 0n, creditMinor: 40_000n },
      ]).valid,
    ).toBe(false);

    expect(() => assertPeriodAllowsPosting("CLOSED")).toThrow(/Closed accounting period/);

    const accReceivable = { accountId: "a-rec", accountCode: "1100", accountName: "Student Receivable" };
    const accTuition = { accountId: "a-inc", accountCode: "4010", accountName: "Tuition Income" };
    const accDeposit = { accountId: "a-dep", accountCode: "2020", accountName: "Security Deposit" };
    const accAdvance = { accountId: "a-adv", accountCode: "2010", accountName: "Student Advance" };
    const accBank = { accountId: "a-bank", accountCode: "1020", accountName: "Main Bank" };

    const invLines = buildFeeInvoiceJournalLines({
      receivableAccount: accReceivable,
      creditBreakdowns: [
        { account: accTuition, amountMinor: 300_000n, description: "Tuition" },
        { account: accDeposit, amountMinor: 50_000n, description: "Refundable Deposit" },
      ],
    });
    const colLines = buildFeeCollectionJournalLines({
      cashOrBankAccount: accBank,
      receivableAccount: accReceivable,
      advanceLiabilityAccount: accAdvance,
      allocatedToInvoicesMinor: 350_000n,
      advanceCreditMinor: 100_000n,
      referenceLabel: "REC-001",
    });

    const pack = buildFullFinancialStatementPack({
      accounts: [
        { id: "a-rec", code: "1100", name: "Student Receivable", type: "ASSET" },
        { id: "a-bank", code: "1020", name: "Main Bank", type: "ASSET" },
        { id: "a-dep", code: "2020", name: "Security Deposit", type: "LIABILITY" },
        { id: "a-adv", code: "2010", name: "Student Advance", type: "LIABILITY" },
        { id: "a-inc", code: "4010", name: "Tuition Income", type: "INCOME" },
      ],
      postedLines: [...invLines, ...colLines],
      cashAndBankAccountIds: new Set(["a-bank"]),
    });

    expect(pack.trialBalance.reconciles).toBe(true);
    expect(pack.incomeAndExpenditure.totalIncomeMinor).toBe(300_000n);
    expect(pack.balanceSheet.totalAssetsMinor).toBe(450_000n);
    expect(pack.balanceSheet.reconciles).toBe(true);
    expect(pack.cashFlow.closingCashAndBankMinor).toBe(450_000n);

    const rev = reverseJournalLines(colLines);
    expect(validateJournalLines(rev).valid).toBe(true);
    expect(() =>
      buildInterBankTransferJournalLines({
        destinationBankAccount: accBank,
        sourceBankAccount: accBank,
        amountMinor: 10_000n,
        transferNumber: "TRF-1",
      }),
    ).toThrow(/must differ/);
    expect(() =>
      assertValidIncomeRecordPolicy({
        categoryCode: "DONATION",
        isRestrictedGrantOrDonation: true,
        isInterAccountTransfer: true,
      }),
    ).toThrow(/contra transfers/);
    expect(() =>
      assertExpenseApprovalAllowed({
        submittedByUserId: "u1",
        approverUserId: "u1",
        currentStatus: "PENDING",
      }),
    ).toThrow(/cannot self-approve/);
  });

  it("generates immutable receipt PDFs, minimal QR tokens, reconciliation suggestions, and encrypted bank fields", async () => {
    const snap = buildFeeReceiptSnapshot({
      schoolName: "Oakridge International Academy",
      schoolAddress: "Sector 14, Pune",
      branchName: "Main Campus",
      receiptNumber: "REC-2026-000001",
      studentName: "Aarav Sharma",
      admissionNumber: "OAK-1001",
      className: "Class VIII",
      sectionName: "A",
      academicSessionName: "2026-2027",
      paymentDateIso: "2026-04-12",
      currency: "INR",
      paymentAmountMinor: 500_000n,
      allocatedAmountMinor: 350_000n,
      unappliedCreditMinor: 150_000n,
      remainingBalanceMinor: 0n,
      paymentMethod: "UPI",
      paymentReference: "UPI-889911",
      collectorName: "Meera Nair",
      breakdown: [{ categoryCode: "TUITION", categoryName: "Tuition Fee", amountMinor: 350_000n }],
    });

    const pdf = await renderFeeReceiptPdfBuffer(snap, { layout: "A4" });
    expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");

    const qrJson = createReceiptQrPayload({
      schoolId: "school-1",
      receiptNumber: snap.receiptNumber,
      issuedAtIso: "2026-04-12T10:00:00Z",
      amountFormatted: formatMinorUnits(snap.paymentAmountMinor, "INR"),
      cancelled: false,
      secret: "receipt-signing-secret",
    });
    const parsedQr = JSON.parse(qrJson) as { r: string; d: string; sig: string };
    expect("studentName" in parsedQr).toBe(false);
    expect(
      verifyReceiptQrSignature({
        schoolId: "school-1",
        receiptNumber: parsedQr.r,
        issuedDate: parsedQr.d,
        cancelled: false,
        signature: parsedQr.sig,
        secret: "receipt-signing-secret",
      }),
    ).toBe(true);

    const razorpay = createSandboxGatewayAdapter("RAZORPAY");
    const rawBody = JSON.stringify({
      event: "payment.captured",
      event_id: "evt_test_1",
      payload: {
        payment: {
          entity: {
            id: "pay_1",
            order_id: "order_1",
            amount: 350_000,
            currency: "INR",
            merchant_id: "merch_a",
          },
        },
      },
    });
    const sig = createHmac("sha256", "whsec_test").update(rawBody).digest("hex");
    expect(razorpay.verifyWebhookSignature(rawBody, sig, "whsec_test")).toBe(true);
    expect(razorpay.verifyWebhookSignature(rawBody, "bad_sig", "whsec_test")).toBe(false);

    const parsedWebhook = razorpay.parseWebhookEvent(rawBody);
    expect(
      validateWebhookAgainstOrder({
        webhook: parsedWebhook,
        expectedSchoolId: "school-a",
        actualSchoolId: "school-a",
        expectedAmountMinor: 350_000n,
        expectedCurrency: "INR",
        expectedMerchantId: "merch_a",
      }).ok,
    ).toBe(true);
    expect(
      validateWebhookAgainstOrder({
        webhook: parsedWebhook,
        expectedSchoolId: "school-a",
        actualSchoolId: "school-a",
        expectedAmountMinor: 400_000n,
        expectedCurrency: "INR",
      }).ok,
    ).toBe(false);

    const enc = encryptSensitiveFinancialField("918273645501");
    expect(enc.startsWith("v1:")).toBe(true);
    expect(decryptSensitiveFinancialField(enc)).toBe("918273645501");

    const cash = calculateCashRegisterSession({
      openingBalanceMinor: 50_000n,
      transactions: [
        { direction: "IN", amountMinor: 100_000n },
        { direction: "OUT", amountMinor: 25_000n },
      ],
      countedClosingMinor: 120_000n,
    });
    expect(cash.expectedClosingMinor).toBe(125_000n);
    expect(cash.varianceMinor).toBe(-5_000n);

    const csv = serializeFinanceCsv(["Ref", "Formula"], [["REC-1", "=CMD|' /C calc'!A0"]]);
    expect(csv).toContain("'=CMD");
    expect(parseFinanceCsv(csv).rejectedFormulasCount).toBe(0);

    const xlsx = buildFinanceXlsxBuffer("Ledger", ["Code", "Total"], [["1010", "₹1,250.00"]]);
    expect(parseFinanceXlsxBuffer(xlsx).rows[0]?.Code).toBe("1010");

    const suggestions = suggestBankReconciliationMatches({
      statementLines: [
        {
          id: "st-1",
          transactionDateIso: "2026-04-12",
          referenceNumber: "UTR9988",
          debitMinor: 0n,
          creditMinor: 350_000n,
          isMatched: false,
        },
      ],
      candidates: [
        {
          id: "pay-1",
          sourceType: "FEE_PAYMENT",
          dateIso: "2026-04-12",
          reference: "UTR9988",
          direction: "INFLOW",
          amountMinor: 350_000n,
        },
      ],
    });
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]?.confidence).toBe("HIGH");

    const ledger = buildStudentFinancialLedger([
      { date: new Date("2026-04-01"), reference: "INV-1", description: "Fee Demand", kind: "CHARGE", chargeMinor: 500_000n },
      { date: new Date("2026-04-05"), reference: "CON-1", description: "Sibling Concession", kind: "CONCESSION_OR_ADJUSTMENT", adjustmentMinor: -50_000n },
      { date: new Date("2026-04-10"), reference: "REC-1", description: "Payment", kind: "PAYMENT", paymentMinor: 300_000n },
    ]);
    expect(ledger.closingBalanceMinor).toBe(150_000n);
    expect(
      reconcileSubledgerWithControlAccount({
        subledgerNetReceivableMinor: 150_000n,
        glReceivableControlBalanceMinor: 150_000n,
      }).reconciles,
    ).toBe(true);
  });
});
