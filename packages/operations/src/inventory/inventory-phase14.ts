import { z } from "zod";
import { formatQuantityMilli, parseQuantityMilli } from "./index";

export type StockSemanticTone = "success" | "info" | "warning" | "error" | "purple" | "neutral";

export const inventoryManagerRecordKinds = [
  "CATEGORY",
  "STORAGE_LOCATION",
  "ITEM_RETURN",
  "DAMAGED_LOST",
  "ASSET_DEPRECIATION",
  "CLASSROOM_INVENTORY",
  "UNIFORM_BOOK_DISTRIBUTION",
  "QUOTATION_COMPARISON",
  "INVOICE_RECONCILIATION",
  "INVENTORY_TASK",
  "INVENTORY_NOTICE",
] as const;
export type InventoryManagerRecordKind = (typeof inventoryManagerRecordKinds)[number];

export const inventoryManagerRecordPermissions: Record<InventoryManagerRecordKind, string> = {
  CATEGORY: "inventory.create",
  STORAGE_LOCATION: "inventory.create",
  ITEM_RETURN: "inventory.receive",
  DAMAGED_LOST: "inventory.update",
  ASSET_DEPRECIATION: "assets.view",
  CLASSROOM_INVENTORY: "inventory.issue",
  UNIFORM_BOOK_DISTRIBUTION: "inventory.issue",
  QUOTATION_COMPARISON: "procurement.manage_quotes",
  INVOICE_RECONCILIATION: "procurement.view",
  INVENTORY_TASK: "inventory.view",
  INVENTORY_NOTICE: "inventory.view",
};

export const inventoryManagerLabels: Record<string, [string, string]> = {
  Inventory: ["Inventory", "भंडार प्रबंधन"],
  Item: ["Item", "सामान"],
  "Available Stock": ["Available Stock", "उपलब्ध स्टॉक"],
  "Stock Inward": ["Stock Inward", "स्टॉक प्राप्ति"],
  "Stock Outward": ["Stock Outward", "स्टॉक निर्गमन"],
  "Issue Item": ["Issue Item", "सामान जारी करें"],
  "Return Item": ["Return Item", "सामान वापस लें"],
  "Purchase Order": ["Purchase Order", "खरीद आदेश"],
  Supplier: ["Supplier", "आपूर्तिकर्ता"],
  Quantity: ["Quantity", "मात्रा"],
  Asset: ["Asset", "संपत्ति"],
  "Scan Barcode": ["Scan Barcode", "बारकोड स्कैन करें"],
  "Low Stock": ["Low Stock", "कम स्टॉक"],
  "Out of Stock": ["Out of Stock", "स्टॉक समाप्त"],
  "Stock Transfer": ["Stock Transfer", "स्टॉक स्थानांतरण"],
  "Physical Verification": ["Physical Verification", "भौतिक सत्यापन"],
  "Damaged Item": ["Damaged Item", "क्षतिग्रस्त सामान"],
  Maintenance: ["Maintenance", "रखरखाव"],
  AVAILABLE: ["Available", "उपलब्ध"],
  RESERVED: ["Reserved", "आरक्षित"],
  ALLOCATED: ["Allocated", "आवंटित"],
  LOW_STOCK: ["Low Stock", "कम स्टॉक"],
  OUT_OF_STOCK: ["Out of Stock", "स्टॉक समाप्त"],
  AWAITING_APPROVAL: ["Awaiting Approval", "स्वीकृति लंबित"],
  INACTIVE: ["Inactive", "निष्क्रिय"],
  UNAVAILABLE: ["Unavailable", "अनुपलब्ध"],
  APPROVED: ["Approved", "स्वीकृत"],
  REQUESTED: ["Requested", "अनुरोधित"],
  DISPATCHED: ["Dispatched", "भेजा गया"],
  RECEIVED: ["Received", "प्राप्त"],
  UNDER_MAINTENANCE: ["Under Maintenance", "रखरखाव में"],
  EXPIRED: ["Expired", "समयसीमा समाप्त"],
};

export function invLabel(key: string, language = "en"): string {
  return inventoryManagerLabels[key]?.[language === "hi" ? 1 : 0] ?? key.replace(/_/g, " ");
}

/**
 * Semantic stock status colors & labels per Section 4:
 * Green — Available stock, Blue — Reserved/Allocated, Orange — Low stock,
 * Red — Out of stock, Purple — Awaiting approval, Grey — Inactive/Unavailable.
 */
export function mapStockStatusBadge(
  status: string,
  language = "en",
): { tone: StockSemanticTone; label: string } {
  const s = status.trim().toUpperCase();
  if (["AVAILABLE", "IN_STOCK", "RECEIVED", "COMPLETED", "APPROVED", "GOOD", "VALID"].includes(s)) {
    return { tone: "success", label: invLabel(s, language) };
  }
  if (["RESERVED", "ALLOCATED", "ASSIGNED", "DISPATCHED", "IN_TRANSIT"].includes(s)) {
    return { tone: "info", label: invLabel(s, language) };
  }
  if (["LOW_STOCK", "EXPIRING", "UNDER_MAINTENANCE", "PARTIALLY_ISSUED", "PARTIALLY_RECEIVED"].includes(s)) {
    return { tone: "warning", label: invLabel(s, language) };
  }
  if (["OUT_OF_STOCK", "EXPIRED", "DAMAGED", "LOST", "REJECTED", "OVERDUE"].includes(s)) {
    return { tone: "error", label: invLabel(s, language) };
  }
  if (["AWAITING_APPROVAL", "REQUESTED", "SUBMITTED", "PENDING_APPROVAL", "DRAFT"].includes(s)) {
    return { tone: "purple", label: invLabel(s, language) };
  }
  return { tone: "neutral", label: invLabel(s, language) };
}

export const inventoryWorkspaceRecordCreateSchema = z
  .object({
    branchId: z.string().uuid().optional().nullable(),
    warehouseId: z.string().uuid().optional().nullable(),
    itemId: z.string().uuid().optional().nullable(),
    assetId: z.string().uuid().optional().nullable(),
    kind: z.enum(inventoryManagerRecordKinds),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(2).max(1500).default("Inventory workspace record"),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    confidential: z.boolean().default(false),
    data: z.record(z.string(), z.unknown()).default({}),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const inventoryWorkspaceTransitionSchema = z
  .object({
    id: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    action: z.enum(["SUBMIT", "APPROVE", "REJECT", "RESOLVE", "COMPLETE", "WRITE_OFF", "CLOSE"]),
    remarks: z.string().trim().min(2).max(500).default("Action completed"),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const vendorRegistrationSchema = z
  .object({
    vendorCode: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(180),
    email: z.string().trim().email().optional().nullable(),
    phone: z.string().trim().min(6).max(40).optional().nullable(),
    address: z.string().trim().max(400).optional().nullable(),
    taxRegistration: z.string().trim().max(80).optional().nullable(),
    paymentTermsDays: z.number().int().min(0).max(365).default(30),
  })
  .strict();

export const storageLocationCreateSchema = z
  .object({
    warehouseId: z.string().uuid(),
    branchId: z.string().uuid().optional().nullable(),
    code: z.string().trim().min(2).max(32),
    name: z.string().trim().min(2).max(120),
    parentCode: z.string().trim().max(32).optional().nullable(),
    hierarchyLevel: z.enum(["SECTION", "RACK", "SHELF", "BIN"]).default("RACK"),
    assignedCategory: z.string().trim().max(64).optional().nullable(),
    capacityUnits: z.number().int().positive().max(1_000_000).optional().nullable(),
  })
  .strict();

export const itemReturnSchema = z
  .object({
    issueReference: z.string().trim().min(2).max(80),
    itemId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    issuedQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
    previouslyReturnedQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).default("0"),
    goodReturnQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
    damagedReturnQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).default("0"),
    lostQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).default("0"),
    remarks: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

/** Converts purchase unit quantity into exact integer milli base units without float drift. */
export function convertPurchaseToBaseMilli(input: {
  quantity: string;
  conversionFactorMilli: bigint;
  serializedWholeOnly?: boolean;
}): bigint {
  if (input.conversionFactorMilli <= 0n) {
    throw new RangeError("Unit conversion factor must be positive.");
  }
  const qtyMilli = parseQuantityMilli(input.quantity);
  if (qtyMilli <= 0n) {
    throw new RangeError("Quantity must be positive.");
  }
  const baseMilli = (qtyMilli * input.conversionFactorMilli) / 1000n;
  if (baseMilli <= 0n) {
    throw new RangeError("Converted base quantity must be positive.");
  }
  if (input.serializedWholeOnly && baseMilli % 1000n !== 0n) {
    throw new RangeError("Serialized items require whole-number base unit quantities.");
  }
  return baseMilli;
}

/**
 * Computes stock availability strictly separating reserved, in-transit, damaged, quarantined, and expired quantities.
 * Guarantees no negative stock or double deductions.
 */
export function calculateAvailableStockMilli(input: {
  physicalOnHandMilli: bigint;
  reservedMilli: bigint;
  inTransitMilli?: bigint;
  damagedMilli?: bigint;
  quarantinedMilli?: bigint;
  expiredMilli?: bigint;
}): {
  eligibleOnHandMilli: bigint;
  availableMilli: bigint;
  availableFormatted: string;
} {
  const unavailableFromHand =
    (input.damagedMilli ?? 0n) +
    (input.quarantinedMilli ?? 0n) +
    (input.expiredMilli ?? 0n);
  const eligibleOnHandMilli =
    input.physicalOnHandMilli > unavailableFromHand
      ? input.physicalOnHandMilli - unavailableFromHand
      : 0n;
  const availableMilli =
    eligibleOnHandMilli > input.reservedMilli
      ? eligibleOnHandMilli - input.reservedMilli
      : 0n;
  return {
    eligibleOnHandMilli,
    availableMilli,
    availableFormatted: formatQuantityMilli(availableMilli),
  };
}

/** Validates partial/full/damaged/lost returns without allowing over-return or restoring damaged stock into available stock. */
export function calculateReturnQuantities(input: {
  issuedMilli: bigint;
  previouslyReturnedMilli: bigint;
  goodReturnMilli: bigint;
  damagedReturnMilli: bigint;
  lostMilli: bigint;
}): {
  totalReturningNowMilli: bigint;
  outstandingAfterReturnMilli: bigint;
  restorableToAvailableMilli: bigint;
  nonRestorableMilli: bigint;
} {
  const outstandingBefore = input.issuedMilli - input.previouslyReturnedMilli;
  if (outstandingBefore < 0n) {
    throw new RangeError("Prior returned quantity exceeds issued quantity.");
  }
  const totalReturningNowMilli = input.goodReturnMilli + input.damagedReturnMilli + input.lostMilli;
  if (totalReturningNowMilli <= 0n) {
    throw new RangeError("At least one returned, damaged, or lost quantity is required.");
  }
  if (totalReturningNowMilli > outstandingBefore) {
    throw new Error(
      `Return quantity (${formatQuantityMilli(totalReturningNowMilli)}) cannot exceed outstanding issued quantity (${formatQuantityMilli(outstandingBefore)}).`,
    );
  }
  return {
    totalReturningNowMilli,
    outstandingAfterReturnMilli: outstandingBefore - totalReturningNowMilli,
    restorableToAvailableMilli: input.goodReturnMilli,
    nonRestorableMilli: input.damagedReturnMilli + input.lostMilli,
  };
}

/** Verifies school-wide inventory conservation across warehouse transfer dispatch and receipt stages. */
export function simulateTransferStockConservation(input: {
  sourceOnHandMilli: bigint;
  destinationOnHandMilli: bigint;
  transferMilli: bigint;
  receivedGoodMilli?: bigint;
  receivedDamagedMilli?: bigint;
}): {
  afterDispatch: { sourceMilli: bigint; inTransitMilli: bigint; destinationMilli: bigint; schoolTotalMilli: bigint };
  afterReceipt: { sourceMilli: bigint; inTransitMilli: bigint; destinationAvailableMilli: bigint; damagedMilli: bigint; schoolTotalMilli: bigint };
} {
  if (input.transferMilli <= 0n || input.transferMilli > input.sourceOnHandMilli) {
    throw new Error("Insufficient source stock for dispatch.");
  }
  const sourceAfterDispatch = input.sourceOnHandMilli - input.transferMilli;
  const schoolBefore = input.sourceOnHandMilli + input.destinationOnHandMilli;
  const good = input.receivedGoodMilli ?? input.transferMilli;
  const damaged = input.receivedDamagedMilli ?? 0n;
  if (good + damaged > input.transferMilli) {
    throw new Error("Received + damaged quantity cannot exceed dispatched transfer quantity.");
  }
  const inTransitAfterReceipt = input.transferMilli - (good + damaged);
  const destAfterReceipt = input.destinationOnHandMilli + good;
  const schoolAfterReceipt = sourceAfterDispatch + inTransitAfterReceipt + destAfterReceipt + damaged;
  return {
    afterDispatch: {
      sourceMilli: sourceAfterDispatch,
      inTransitMilli: input.transferMilli,
      destinationMilli: input.destinationOnHandMilli,
      schoolTotalMilli: schoolBefore,
    },
    afterReceipt: {
      sourceMilli: sourceAfterDispatch,
      inTransitMilli: inTransitAfterReceipt,
      destinationAvailableMilli: destAfterReceipt,
      damagedMilli: damaged,
      schoolTotalMilli: schoolAfterReceipt,
    },
  };
}

/** Computes exact integer Weighted Average Cost per unit (minor currency units) with HALF_UP rounding. */
export function calculateWeightedAverageCostMinor(input: {
  existingQtyMilli: bigint;
  existingUnitCostMinor: bigint;
  incomingQtyMilli: bigint;
  incomingUnitCostMinor: bigint;
  discountMinor?: bigint;
  taxMinor?: bigint;
}): {
  newTotalQtyMilli: bigint;
  newTotalValueMinor: bigint;
  weightedAverageUnitCostMinor: bigint;
} {
  if (input.existingQtyMilli < 0n || input.incomingQtyMilli < 0n) {
    throw new RangeError("Quantities must be non-negative.");
  }
  const existingValueMinor = (input.existingQtyMilli * input.existingUnitCostMinor) / 1000n;
  const incomingGrossMinor = (input.incomingQtyMilli * input.incomingUnitCostMinor) / 1000n;
  const incomingNetMinor =
    incomingGrossMinor - (input.discountMinor ?? 0n) + (input.taxMinor ?? 0n);
  if (incomingNetMinor < 0n) {
    throw new RangeError("Discount cannot exceed purchase gross cost.");
  }
  const newTotalQtyMilli = input.existingQtyMilli + input.incomingQtyMilli;
  const newTotalValueMinor = existingValueMinor + incomingNetMinor;
  if (newTotalQtyMilli <= 0n) {
    return { newTotalQtyMilli: 0n, newTotalValueMinor: 0n, weightedAverageUnitCostMinor: 0n };
  }
  const num = newTotalValueMinor * 1000n;
  const q = num / newTotalQtyMilli;
  const r = num % newTotalQtyMilli;
  const weightedAverageUnitCostMinor = r * 2n >= newTotalQtyMilli ? q + 1n : q;
  return {
    newTotalQtyMilli,
    newTotalValueMinor,
    weightedAverageUnitCostMinor,
  };
}

/** Handles concurrent issue allocation attempts cleanly in order without ever allowing negative stock. */
export function resolveConcurrentIssueRequests(input: {
  availableMilli: bigint;
  requests: ReadonlyArray<{ requestId: string; requestedMilli: bigint }>;
}): {
  remainingAvailableMilli: bigint;
  outcomes: Array<{ requestId: string; grantedMilli: bigint; status: "GRANTED" | "REJECTED_INSUFFICIENT_STOCK" }>;
} {
  let remaining = input.availableMilli;
  const outcomes: Array<{ requestId: string; grantedMilli: bigint; status: "GRANTED" | "REJECTED_INSUFFICIENT_STOCK" }> = [];
  for (const req of input.requests) {
    if (req.requestedMilli > 0n && req.requestedMilli <= remaining) {
      remaining -= req.requestedMilli;
      outcomes.push({ requestId: req.requestId, grantedMilli: req.requestedMilli, status: "GRANTED" });
    } else {
      outcomes.push({ requestId: req.requestId, grantedMilli: 0n, status: "REJECTED_INSUFFICIENT_STOCK" });
    }
  }
  return { remainingAvailableMilli: remaining, outcomes };
}

/** Calculates suggested replenishment taking reservations & incoming PO stock into account without exceeding max level. */
export function calculateSuggestedReplenishmentMilli(input: {
  availableMilli: bigint;
  pendingIncomingPoMilli: bigint;
  reorderPointMilli: bigint;
  preferredOrderMilli: bigint;
  maximumQuantityMilli?: bigint | null;
}): { reorderRequired: boolean; suggestedOrderMilli: bigint } {
  const projectedStock = input.availableMilli + input.pendingIncomingPoMilli;
  if (projectedStock > input.reorderPointMilli) {
    return { reorderRequired: false, suggestedOrderMilli: 0n };
  }
  let suggested = input.preferredOrderMilli;
  if (input.maximumQuantityMilli !== undefined && input.maximumQuantityMilli !== null) {
    const headroom =
      input.maximumQuantityMilli > projectedStock ? input.maximumQuantityMilli - projectedStock : 0n;
    if (suggested > headroom) suggested = headroom;
  }
  return { reorderRequired: suggested > 0n, suggestedOrderMilli: suggested };
}

/** Allocates stock across batches using FEFO (earliest expiry first) or FIFO while skipping expired/quarantined lots. */
export function allocateBatchFefoOrFifo(input: {
  strategy: "FEFO" | "FIFO";
  todayIso: string;
  requestedMilli: bigint;
  batches: ReadonlyArray<{
    batchId: string;
    batchNumber: string;
    availableMilli: bigint;
    expiresAtIso: string | null;
    receivedAtIso: string;
    quarantined?: boolean;
  }>;
}): {
  fulfilledMilli: bigint;
  shortfallMilli: bigint;
  allocations: Array<{ batchId: string; batchNumber: string; allocatedMilli: bigint }>;
} {
  const eligible = input.batches
    .filter((b) => !b.quarantined && b.availableMilli > 0n && (!b.expiresAtIso || b.expiresAtIso >= input.todayIso))
    .sort((a, b) => {
      if (input.strategy === "FEFO") {
        const ea = a.expiresAtIso ?? "9999-12-31";
        const eb = b.expiresAtIso ?? "9999-12-31";
        if (ea !== eb) return ea.localeCompare(eb);
      }
      return a.receivedAtIso.localeCompare(b.receivedAtIso);
    });

  let need = input.requestedMilli;
  const allocations: Array<{ batchId: string; batchNumber: string; allocatedMilli: bigint }> = [];
  for (const b of eligible) {
    if (need <= 0n) break;
    const take = b.availableMilli >= need ? need : b.availableMilli;
    allocations.push({ batchId: b.batchId, batchNumber: b.batchNumber, allocatedMilli: take });
    need -= take;
  }
  return {
    fulfilledMilli: input.requestedMilli - need,
    shortfallMilli: need,
    allocations,
  };
}

/** Reconciles PO vs GRN Accepted Quantity vs Supplier Invoice without altering posted finance ledgers. */
export function reconcileThreeWayPurchase(input: {
  poOrderedQtyMilli: bigint;
  poUnitCostMinor: bigint;
  grnAcceptedQtyMilli: bigint;
  invoiceBilledQtyMilli: bigint;
  invoiceUnitCostMinor: bigint;
}): {
  matched: boolean;
  mismatches: string[];
  approvedPayableMinor: bigint;
} {
  const mismatches: string[] = [];
  if (input.invoiceBilledQtyMilli > input.grnAcceptedQtyMilli) {
    mismatches.push(
      `Invoice billed quantity (${formatQuantityMilli(input.invoiceBilledQtyMilli)}) exceeds GRN accepted quantity (${formatQuantityMilli(input.grnAcceptedQtyMilli)})`,
    );
  }
  if (input.grnAcceptedQtyMilli > input.poOrderedQtyMilli) {
    mismatches.push("Received quantity exceeds Purchase Order quantity");
  }
  if (input.invoiceUnitCostMinor !== input.poUnitCostMinor) {
    mismatches.push("Invoice unit price differs from Purchase Order price");
  }
  const billableQty =
    input.invoiceBilledQtyMilli <= input.grnAcceptedQtyMilli
      ? input.invoiceBilledQtyMilli
      : input.grnAcceptedQtyMilli;
  return {
    matched: mismatches.length === 0,
    mismatches,
    approvedPayableMinor: (billableQty * input.poUnitCostMinor) / 1000n,
  };
}

/** Validates EAN-13 check digit or Code128 non-PII format cleanly. */
export function validateInventoryBarcode(code: string): {
  valid: boolean;
  format: "EAN13" | "CODE128" | "INVALID";
  reason?: string;
} {
  const clean = code.trim();
  if (/^\d{13}$/.test(clean)) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(clean[i]!) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    if (check !== Number(clean[12]!)) {
      return { valid: false, format: "INVALID", reason: "EAN-13 check digit mismatch" };
    }
    return { valid: true, format: "EAN13" };
  }
  if (/^[A-Za-z0-9._:/-]{3,80}$/.test(clean) && !/(password|secret|salary|aadhaar|pan|mobile=)/i.test(clean)) {
    return { valid: true, format: "CODE128" };
  }
  return { valid: false, format: "INVALID", reason: "Unsupported barcode characters or sensitive payload detected" };
}

/** Builds opaque, non-PII QR payload containing no cost, phone, salary, or student personal info. */
export function buildOpaqueInventoryQrPayload(input: {
  entityKind: "ITEM" | "ASSET" | "LOCATION";
  code: string;
}): string {
  const clean = input.code.trim().replace(/[^A-Za-z0-9._-]/g, "");
  return `${input.entityKind === "ITEM" ? "INV" : input.entityKind === "ASSET" ? "ASSET" : "LOC"}:${clean}`;
}

export function calculateStraightLineDepreciationMinor(input: {
  acquisitionCostMinor: bigint;
  residualValueMinor: bigint;
  usefulLifeYears: number;
  elapsedYears: number;
}): { annualDepreciationMinor: bigint; bookValueMinor: bigint } {
  if (input.usefulLifeYears <= 0) throw new RangeError("Useful life must be positive.");
  const depreciable =
    input.acquisitionCostMinor > input.residualValueMinor
      ? input.acquisitionCostMinor - input.residualValueMinor
      : 0n;
  const annualDepreciationMinor = depreciable / BigInt(input.usefulLifeYears);
  const totalDep = annualDepreciationMinor * BigInt(Math.min(input.elapsedYears, input.usefulLifeYears));
  const bookValueMinor =
    input.acquisitionCostMinor - totalDep > input.residualValueMinor
      ? input.acquisitionCostMinor - totalDep
      : input.residualValueMinor;
  return { annualDepreciationMinor, bookValueMinor };
}

export const INVENTORY_ALLOWED_OFFLINE_DRAFTS = [
  "PHYSICAL_STOCK_OBSERVATION",
  "BARCODE_COUNT_SESSION",
  "ASSET_VERIFICATION_NOTE",
  "MAINTENANCE_REQUEST_DRAFT",
  "DAMAGED_ITEM_DRAFT",
  "PURCHASE_REQUEST_DRAFT",
  "STOCK_RECEIPT_OBSERVATION",
  "INVENTORY_COUNT_DRAFT",
  "INVENTORY_MAINTENANCE_DRAFT",
  "INVENTORY_MANAGER_DRAFT",
] as const;

export function isInventoryActionAllowedOffline(action: string): boolean {
  return (INVENTORY_ALLOWED_OFFLINE_DRAFTS as readonly string[]).includes(action);
}

export function sanitizeInventoryCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildInventoryCsvExport(input: {
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>;
}): string {
  return [
    input.headers.map(sanitizeInventoryCsvCell).join(","),
    ...input.rows.map((r) => r.map(sanitizeInventoryCsvCell).join(",")),
  ].join("\r\n");
}
