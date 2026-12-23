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
  createBalancedTransfer,
  formatQuantityMilli,
  invLabel,
  isInventoryActionAllowedOffline,
  mapStockStatusBadge,
  parseQuantityMilli,
  reconcileThreeWayPurchase,
  resolveConcurrentIssueRequests,
  sanitizeInventoryCsvCell,
  simulateTransferStockConservation,
  stockBalance,
  validateInventoryBarcode,
} from "../src/inventory/index";

describe("Phase 14 Inventory Accuracy, Valuation & Domain Engine (55+ Scenarios)", () => {
  it("TEST A — Stock Balance: 100 opening + 50 receipt - 30 issue + 10 return = 130 units", () => {
    const balance = stockBalance([
      { movementType: "OPENING_STOCK", quantity: 100 },
      { movementType: "PURCHASE_RECEIPT", quantity: 50 },
      { movementType: "STOCK_ISSUE", quantity: 30 },
      { movementType: "STOCK_RETURN", quantity: 10 },
    ]);
    expect(balance).toBe(130);
    expect(() => stockBalance([{ movementType: "OPENING_STOCK", quantity: -5 }])).toThrow();
    expect(() => assertStockIssueAvailable({ onHand: 10, requested: 12 })).toThrow(/Insufficient/);
  });

  it("TEST B — Partial, Full, Damaged & Over-Return Validation", () => {
    // 20 issued, 8 returned -> 12 outstanding
    const partial = calculateReturnQuantities({
      issuedMilli: 20_000n,
      previouslyReturnedMilli: 0n,
      goodReturnMilli: 8_000n,
      damagedReturnMilli: 0n,
      lostMilli: 0n,
    });
    expect(formatQuantityMilli(partial.outstandingAfterReturnMilli)).toBe("12");
    expect(partial.restorableToAvailableMilli).toBe(8_000n);

    // Next return: 6 good + 2 damaged out of 12 remaining -> only 6 restored to available stock, 4 remaining
    const damagedMix = calculateReturnQuantities({
      issuedMilli: 20_000n,
      previouslyReturnedMilli: 8_000n,
      goodReturnMilli: 6_000n,
      damagedReturnMilli: 2_000n,
      lostMilli: 0n,
    });
    expect(damagedMix.restorableToAvailableMilli).toBe(6_000n);
    expect(damagedMix.nonRestorableMilli).toBe(2_000n);
    expect(damagedMix.outstandingAfterReturnMilli).toBe(4_000n);

    // Complete final 4 remaining
    const full = calculateReturnQuantities({
      issuedMilli: 20_000n,
      previouslyReturnedMilli: 16_000n,
      goodReturnMilli: 4_000n,
      damagedReturnMilli: 0n,
      lostMilli: 0n,
    });
    expect(full.outstandingAfterReturnMilli).toBe(0n);

    // Over-return strictly blocked
    expect(() =>
      calculateReturnQuantities({
        issuedMilli: 20_000n,
        previouslyReturnedMilli: 16_000n,
        goodReturnMilli: 5_000n,
        damagedReturnMilli: 0n,
        lostMilli: 0n,
      }),
    ).toThrow(/exceed outstanding/);
  });

  it("TEST C — Stock Reservation & Unavailable Bucket Isolation", () => {
    // 100 eligible on-hand, 25 reserved -> 75 available
    const resC = calculateAvailableStockMilli({
      physicalOnHandMilli: 100_000n,
      reservedMilli: 25_000n,
    });
    expect(resC.availableFormatted).toBe("75");

    // Damaged (5) + Quarantined (3) + Expired (2) excluded cleanly without double subtraction
    const isolated = calculateAvailableStockMilli({
      physicalOnHandMilli: 100_000n,
      reservedMilli: 25_000n,
      damagedMilli: 5_000n,
      quarantinedMilli: 3_000n,
      expiredMilli: 2_000n,
    });
    expect(isolated.eligibleOnHandMilli).toBe(90_000n);
    expect(isolated.availableMilli).toBe(65_000n);
  });

  it("TEST D — Store Transfer Conservation (70 + 30 in-transit + 20 = 120 -> 70 + 0 + 50 = 120)", () => {
    const sim = simulateTransferStockConservation({
      sourceOnHandMilli: 100_000n,
      destinationOnHandMilli: 20_000n,
      transferMilli: 30_000n,
    });
    expect(sim.afterDispatch).toEqual({
      sourceMilli: 70_000n,
      inTransitMilli: 30_000n,
      destinationMilli: 20_000n,
      schoolTotalMilli: 120_000n,
    });
    expect(sim.afterReceipt).toEqual({
      sourceMilli: 70_000n,
      inTransitMilli: 0n,
      destinationAvailableMilli: 50_000n,
      damagedMilli: 0n,
      schoolTotalMilli: 120_000n,
    });

    const balanced = createBalancedTransfer({
      sourceWarehouseId: "w1",
      destinationWarehouseId: "w2",
      productId: "p1",
      quantity: 30,
    });
    expect(balanced[0]!.quantity).toBe(30);
    expect(balanced[1]!.quantity).toBe(30);
  });

  it("TEST E — Unit Conversion: 1 Box = 10 Pieces, 5 Boxes Received - 12 Pieces Issued = 38 Pieces", () => {
    const receivedBase = convertPurchaseToBaseMilli({
      quantity: "5",
      conversionFactorMilli: 10_000n,
    });
    expect(receivedBase).toBe(50_000n);
    const issuedBase = parseQuantityMilli("12");
    expect(formatQuantityMilli(receivedBase - issuedBase)).toBe("38");

    // Fractional unit conversion (e.g. 1.5 Ream * 500 = 750 Sheets)
    const sheets = convertPurchaseToBaseMilli({
      quantity: "1.5",
      conversionFactorMilli: 500_000n,
    });
    expect(formatQuantityMilli(sheets)).toBe("750");

    // Serialized items forbid fractional quantities
    expect(() =>
      convertPurchaseToBaseMilli({
        quantity: "1.5",
        conversionFactorMilli: 1_000n,
        serializedWholeOnly: true,
      }),
    ).toThrow(/whole-number/);
  });

  it("TEST F — Weighted Average Cost: 10 @ 100 + 10 @ 120 = 110 per unit (+ discount/tax precision)", () => {
    const wac = calculateWeightedAverageCostMinor({
      existingQtyMilli: 10_000n,
      existingUnitCostMinor: 100_00n,
      incomingQtyMilli: 10_000n,
      incomingUnitCostMinor: 120_00n,
    });
    expect(wac.weightedAverageUnitCostMinor).toBe(110_00n);
    expect(wac.newTotalQtyMilli).toBe(20_000n);

    // Discount & Tax handling
    const wacTaxDisc = calculateWeightedAverageCostMinor({
      existingQtyMilli: 10_000n,
      existingUnitCostMinor: 100_00n,
      incomingQtyMilli: 10_000n,
      incomingUnitCostMinor: 120_00n,
      discountMinor: 100_00n,
      taxMinor: 100_00n,
    });
    expect(wacTaxDisc.weightedAverageUnitCostMinor).toBe(110_00n);
  });

  it("TEST G — Concurrent Stock Issue Requests (Request A = 8, Request B = 7 against 10 available)", () => {
    const res = resolveConcurrentIssueRequests({
      availableMilli: 10_000n,
      requests: [
        { requestId: "req-A", requestedMilli: 8_000n },
        { requestId: "req-B", requestedMilli: 7_000n },
      ],
    });
    expect(res.outcomes[0]).toEqual({ requestId: "req-A", grantedMilli: 8_000n, status: "GRANTED" });
    expect(res.outcomes[1]).toEqual({ requestId: "req-B", grantedMilli: 0n, status: "REJECTED_INSUFFICIENT_STOCK" });
    expect(res.remainingAvailableMilli).toBe(2_000n);
  });

  it("FEFO/FIFO Batch Exclusion, 3-Way Invoice Reconciliation, Reorder Caps & Asset Depreciation", () => {
    // FEFO picks non-expired earliest-expiring batch first & ignores expired/quarantined batches
    const fefo = allocateBatchFefoOrFifo({
      strategy: "FEFO",
      todayIso: "2026-12-23",
      requestedMilli: 15_000n,
      batches: [
        { batchId: "b-exp", batchNumber: "B-EXP", availableMilli: 50_000n, expiresAtIso: "2026-12-01", receivedAtIso: "2026-01-01" },
        { batchId: "b-qur", batchNumber: "B-QUR", availableMilli: 50_000n, expiresAtIso: "2027-01-01", receivedAtIso: "2026-02-01", quarantined: true },
        { batchId: "b-late", batchNumber: "B-LATE", availableMilli: 20_000n, expiresAtIso: "2027-12-01", receivedAtIso: "2026-03-01" },
        { batchId: "b-soon", batchNumber: "B-SOON", availableMilli: 10_000n, expiresAtIso: "2027-02-01", receivedAtIso: "2026-04-01" },
      ],
    });
    expect(fefo.fulfilledMilli).toBe(15_000n);
    expect(fefo.allocations).toEqual([
      { batchId: "b-soon", batchNumber: "B-SOON", allocatedMilli: 10_000n },
      { batchId: "b-late", batchNumber: "B-LATE", allocatedMilli: 5_000n },
    ]);

    // 3-Way PO / GRN / Invoice mismatch flag (invoice billed 12 vs accepted 10)
    const recon = reconcileThreeWayPurchase({
      poOrderedQtyMilli: 15_000n,
      poUnitCostMinor: 500_00n,
      grnAcceptedQtyMilli: 10_000n,
      invoiceBilledQtyMilli: 12_000n,
      invoiceUnitCostMinor: 550_00n,
    });
    expect(recon.matched).toBe(false);
    expect(recon.mismatches).toHaveLength(2);
    expect(recon.approvedPayableMinor).toBe(5000_00n); // Capped at accepted qty * PO unit price

    // Suggested replenishment accounts for pending POs and caps at max level
    const rep = calculateSuggestedReplenishmentMilli({
      availableMilli: 10_000n,
      pendingIncomingPoMilli: 5_000n,
      reorderPointMilli: 20_000n,
      preferredOrderMilli: 30_000n,
      maximumQuantityMilli: 35_000n,
    });
    expect(rep).toEqual({ reorderRequired: true, suggestedOrderMilli: 20_000n });

    // Straight-line depreciation floored at residual value
    const dep = calculateStraightLineDepreciationMinor({
      acquisitionCostMinor: 10000_00n,
      residualValueMinor: 1000_00n,
      usefulLifeYears: 3,
      elapsedYears: 5,
    });
    expect(dep).toEqual({ annualDepreciationMinor: 3000_00n, bookValueMinor: 1000_00n });
  });

  it("Barcode/QR Validation, 6 Semantic Stock Badges (EN/HI), Offline Safety & CSV Formula Escaping", () => {
    expect(validateInventoryBarcode("8901030895296")).toEqual({ valid: true, format: "EAN13" });
    expect(validateInventoryBarcode("8901030895290").valid).toBe(false);
    expect(validateInventoryBarcode("INV-CHALK-01")).toEqual({ valid: true, format: "CODE128" });
    expect(buildOpaqueInventoryQrPayload({ entityKind: "ASSET", code: "AST-104" })).toBe("ASSET:AST-104");

    expect(mapStockStatusBadge("AVAILABLE", "hi")).toEqual({ tone: "success", label: "उपलब्ध" });
    expect(mapStockStatusBadge("RESERVED", "en")).toEqual({ tone: "info", label: "Reserved" });
    expect(mapStockStatusBadge("LOW_STOCK", "hi")).toEqual({ tone: "warning", label: "कम स्टॉक" });
    expect(mapStockStatusBadge("OUT_OF_STOCK", "hi")).toEqual({ tone: "error", label: "स्टॉक समाप्त" });
    expect(mapStockStatusBadge("AWAITING_APPROVAL", "hi")).toEqual({ tone: "purple", label: "स्वीकृति लंबित" });
    expect(mapStockStatusBadge("INACTIVE", "en")).toEqual({ tone: "neutral", label: "Inactive" });
    expect(invLabel("Purchase Order", "hi")).toBe("खरीद आदेश");

    expect(isInventoryActionAllowedOffline("PHYSICAL_STOCK_OBSERVATION")).toBe(true);
    expect(isInventoryActionAllowedOffline("BARCODE_COUNT_SESSION")).toBe(true);
    expect(isInventoryActionAllowedOffline("PO_FINANCIAL_APPROVAL")).toBe(false);
    expect(isInventoryActionAllowedOffline("STOCK_ADJUSTMENT_POST")).toBe(false);

    expect(sanitizeInventoryCsvCell("=SUM(A1:A2)")).toBe(`"'=SUM(A1:A2)"`);
    const csv = buildInventoryCsvExport({ headers: ["SKU", "Stock"], rows: [["CH-1", "=100"]] });
    expect(csv).toContain(`"CH-1","'=100"`);
  });
});
