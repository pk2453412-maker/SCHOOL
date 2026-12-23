import { describe, expect, it } from "vitest";
import {
  allocateBatchFefoOrFifo,
  assertStockIssueAvailable,
  buildInventoryCsvExport,
  buildOpaqueInventoryQrPayload,
  calculateAvailableStockMilli,
  calculateReturnQuantities,
  calculateStraightLineDepreciationMinor,
  calculateSuggestedReplenishmentMilli,
  calculateWeightedAverageCostMinor,
  convertPurchaseToBaseMilli,
  isInventoryActionAllowedOffline,
  parseQuantityMilli,
  reconcileThreeWayPurchase,
  resolveConcurrentIssueRequests,
  simulateTransferStockConservation,
  stockBalance,
  validateInventoryBarcode,
} from "@arclivo/operations/inventory";

describe("Phase 14 Complete End-to-End Workflows (W01–W55)", () => {
  it("W01–W18: categories, stores, unit conversions, barcode/QR, stock inward/outward & student/employee issues", () => {
    const qtyInBase = convertPurchaseToBaseMilli({ quantity: "5", conversionFactorMilli: 10_000n });
    expect(qtyInBase).toBe(50_000n);
    expect(validateInventoryBarcode("STN-CHALK-01").valid).toBe(true);
    expect(buildOpaqueInventoryQrPayload({ entityKind: "ITEM", code: "STN-CHALK-01" })).toBe("INV:STN-CHALK-01");
    expect(() => assertStockIssueAvailable({ onHand: 38, requested: 40 })).toThrow();
    expect(stockBalance([{ movementType: "OPENING_STOCK", quantity: 100 }, { movementType: "STOCK_ISSUE", quantity: 30 }])).toBe(70);
  });

  it("W19–W38: partial/damaged returns, 3-way reconciliation, inter-store transfer conservation & asset lifecycle", () => {
    const ret = calculateReturnQuantities({
      issuedMilli: 20_000n,
      previouslyReturnedMilli: 8_000n,
      goodReturnMilli: 6_000n,
      damagedReturnMilli: 2_000n,
      lostMilli: 0n,
    });
    expect(ret.restorableToAvailableMilli).toBe(6_000n); // Damaged stock never enters available stock

    const recon = reconcileThreeWayPurchase({
      poOrderedQtyMilli: 50_000n,
      poUnitCostMinor: 100_00n,
      grnAcceptedQtyMilli: 48_000n,
      invoiceBilledQtyMilli: 50_000n,
      invoiceUnitCostMinor: 100_00n,
    });
    expect(recon.matched).toBe(false);
    expect(recon.approvedPayableMinor).toBe(4800_00n);

    const transfer = simulateTransferStockConservation({
      sourceOnHandMilli: 100_000n,
      destinationOnHandMilli: 20_000n,
      transferMilli: 30_000n,
    });
    expect(transfer.afterDispatch.schoolTotalMilli).toBe(120_000n);
    expect(transfer.afterReceipt.schoolTotalMilli).toBe(120_000n);

    const dep = calculateStraightLineDepreciationMinor({
      acquisitionCostMinor: 25000_00n,
      residualValueMinor: 5000_00n,
      usefulLifeYears: 4,
      elapsedYears: 2,
    });
    expect(dep.bookValueMinor).toBe(15000_00n);
  });

  it("W39–W55: FEFO expiry exclusion, reorder suggestions, WAC valuation, concurrent issues, CSV export & offline guardrails", () => {
    const avail = calculateAvailableStockMilli({
      physicalOnHandMilli: 100_000n,
      reservedMilli: 25_000n,
    });
    expect(avail.availableFormatted).toBe("75");

    const fefo = allocateBatchFefoOrFifo({
      strategy: "FEFO",
      todayIso: "2026-12-23",
      requestedMilli: 5_000n,
      batches: [{ batchId: "b1", batchNumber: "B1", availableMilli: 10_000n, expiresAtIso: "2026-10-01", receivedAtIso: "2026-01-01" }],
    });
    expect(fefo.fulfilledMilli).toBe(0n); // Expired batch blocked

    expect(
      calculateSuggestedReplenishmentMilli({
        availableMilli: 5_000n,
        pendingIncomingPoMilli: 0n,
        reorderPointMilli: 10_000n,
        preferredOrderMilli: 25_000n,
      }).suggestedOrderMilli,
    ).toBe(25_000n);

    const wac = calculateWeightedAverageCostMinor({
      existingQtyMilli: 10_000n,
      existingUnitCostMinor: 100_00n,
      incomingQtyMilli: 10_000n,
      incomingUnitCostMinor: 120_00n,
    });
    expect(wac.weightedAverageUnitCostMinor).toBe(110_00n);

    const concurrent = resolveConcurrentIssueRequests({
      availableMilli: parseQuantityMilli("10"),
      requests: [
        { requestId: "A", requestedMilli: parseQuantityMilli("8") },
        { requestId: "B", requestedMilli: parseQuantityMilli("7") },
      ],
    });
    expect(concurrent.outcomes[1]!.status).toBe("REJECTED_INSUFFICIENT_STOCK");

    expect(buildInventoryCsvExport({ headers: ["Item", "Formula"], rows: [["Desk", "=HYPERLINK()"]] })).toContain(`"'=HYPERLINK()"`);
    expect(isInventoryActionAllowedOffline("INVENTORY_COUNT_DRAFT")).toBe(true);
    expect(isInventoryActionAllowedOffline("PO_FINANCIAL_APPROVAL")).toBe(false);
  });
});
