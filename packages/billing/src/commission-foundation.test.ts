import { describe, expect, it } from "vitest";
import { calculateCollectedCommission, calculateRefundCommissionAdjustment } from "./commission-foundation";

describe("Sales Partner lifetime commission calculations", () => {
  it("calculates first subscription commission from eligible collected revenue", () => {
    const result = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 2_000,
    });

    expect(result).toEqual({ eligibleBasisMinor: 3_000_000n, commissionMinor: 600_000n });
  });

  it("uses the renewal rate for a subsequent subscription term", () => {
    const result = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 1_000,
    });

    expect(result.commissionMinor).toBe(300_000n);
  });

  it("reconciles the five-year first-term plus four-renewal example", () => {
    const firstTerm = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 2_000,
    });
    const renewals = Array.from({ length: 4 }, () => calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 1_000,
    }));

    expect(firstTerm.commissionMinor + renewals.reduce((sum, item) => sum + item.commissionMinor, 0n)).toBe(
      1_800_000n,
    );
  });

  it("reconciles first-year and renewal totals for one hundred equal school subscriptions", () => {
    const firstYearTotal = Array.from({ length: 100 }, () => calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 2_000,
    })).reduce((sum, item) => sum + item.commissionMinor, 0n);
    const renewalTotal = Array.from({ length: 100 }, () => calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 1_000,
    })).reduce((sum, item) => sum + item.commissionMinor, 0n);

    expect(firstYearTotal).toBe(60_000_000n);
    expect(renewalTotal).toBe(30_000_000n);
  });

  it("keeps installment rounding cumulative and deterministic", () => {
    const invoice = 1_000_003n;
    let paidBefore = 0n;
    let eligibleRecorded = 0n;
    let commissionRecorded = 0n;
    for (const installment of [333_334n, 333_334n, 333_335n]) {
      const result = calculateCollectedCommission({
        eligibleInvoiceMinor: invoice,
        invoiceTotalMinor: invoice,
        collectedBeforeMinor: paidBefore,
        collectedNowMinor: installment,
        eligiblePreviouslyRecordedMinor: eligibleRecorded,
        commissionPreviouslyRecordedMinor: commissionRecorded,
        rateBasisPoints: 2_000,
      });
      paidBefore += installment;
      eligibleRecorded += result.eligibleBasisMinor;
      commissionRecorded += result.commissionMinor;
    }

    expect(eligibleRecorded).toBe(invoice);
    expect(commissionRecorded).toBe(200_001n);
  });

  it("does not classify the second installment as a renewal", () => {
    const secondInstallment = calculateCollectedCommission({
      eligibleInvoiceMinor: 1_000_000n,
      invoiceTotalMinor: 1_000_000n,
      collectedBeforeMinor: 500_000n,
      collectedNowMinor: 500_000n,
      eligiblePreviouslyRecordedMinor: 500_000n,
      commissionPreviouslyRecordedMinor: 100_000n,
      rateBasisPoints: 2_000,
    });

    expect(secondInstallment.commissionMinor).toBe(100_000n);
  });

  it("keeps two INR 15,000 installments in one INR 30,000 first-term commission", () => {
    const first = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 1_500_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 2_000,
    });
    const second = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 1_500_000n,
      collectedNowMinor: 1_500_000n,
      eligiblePreviouslyRecordedMinor: first.eligibleBasisMinor,
      commissionPreviouslyRecordedMinor: first.commissionMinor,
      rateBasisPoints: 2_000,
    });

    expect(first.commissionMinor + second.commissionMinor).toBe(600_000n);
  });

  it("reverses a partial refund cumulatively without rounding drift", () => {
    const firstRefund = calculateRefundCommissionAdjustment({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      refundedBeforeMinor: 0n,
      refundNowMinor: 750_000n,
      rateBasisPoints: 2_000,
    });
    const secondRefund = calculateRefundCommissionAdjustment({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      refundedBeforeMinor: 750_000n,
      refundNowMinor: 750_000n,
      commissionAdjustmentPreviouslyMinor: firstRefund.commissionAdjustmentMinor,
      rateBasisPoints: 2_000,
    });

    expect(firstRefund.commissionAdjustmentMinor + secondRefund.commissionAdjustmentMinor).toBe(300_000n);
  });
});
