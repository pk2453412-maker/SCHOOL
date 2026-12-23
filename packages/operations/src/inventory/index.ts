import { z } from "zod";

export const stockMovementSchema = z.object({
  warehouseId: z.string().uuid(),
  itemId: z.string().uuid(),
  batchId: z.string().uuid().optional(),
  movementType: z.enum(["OPENING_STOCK", "PURCHASE_RECEIPT", "STOCK_ISSUE", "STOCK_RETURN", "TRANSFER_IN", "TRANSFER_OUT", "ADJUSTMENT_IN", "ADJUSTMENT_OUT", "DAMAGED", "EXPIRED", "PURCHASE_RETURN"]),
  quantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  unitCode: z.string().trim().min(1).max(16),
  sourceType: z.string().trim().min(2).max(48),
  sourceId: z.string().trim().min(2).max(128),
  idempotencyKey: z.string().trim().min(8).max(128),
  reason: z.string().trim().max(300).optional(),
}).strict().superRefine((movement, context) => {
  if (movement.movementType === "TRANSFER_IN" || movement.movementType === "TRANSFER_OUT") {
    context.addIssue({ code: "custom", path: ["movementType"], message: "Transfers must use the linked transfer workflow." });
  }
  if (movement.movementType === "STOCK_ISSUE") {
    context.addIssue({ code: "custom", path: ["movementType"], message: "Issues must be posted from an approved stock issue request." });
  }
  if (["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "DAMAGED", "EXPIRED", "PURCHASE_RETURN"].includes(movement.movementType) && !movement.reason) {
    context.addIssue({ code: "custom", path: ["reason"], message: "A reason is required for this movement type." });
  }
  if (/^0(?:\.0{1,3})?$/.test(movement.quantity)) {
    context.addIssue({ code: "custom", path: ["quantity"], message: "Quantity must be greater than zero." });
  }
});

export const inventoryItemSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  unitCode: z.string().trim().min(1).max(16),
  trackingType: z.enum(["CONSUMABLE", "NON_CONSUMABLE"]),
  reorderLevel: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).default("0"),
  batchTracked: z.boolean().default(false),
}).strict();

export const inventoryWarehouseSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  responsibleEmployeeId: z.string().uuid().nullable().optional(),
}).strict();

export const inventoryReorderRuleSchema = z.object({
  itemId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  minimumQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).default("0"),
  reorderPoint: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  preferredOrder: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  maximumQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).optional(),
}).strict().superRefine((rule, context) => {
  const minimum = parseQuantityMilli(rule.minimumQuantity);
  const point = parseQuantityMilli(rule.reorderPoint);
  const preferred = parseQuantityMilli(rule.preferredOrder);
  const maximum = rule.maximumQuantity === undefined ? null : parseQuantityMilli(rule.maximumQuantity);
  if (point < minimum || preferred <= 0n || (maximum !== null && maximum < point)) context.addIssue({ code: "custom", path: ["reorderPoint"], message: "Set minimum ≤ reorder point, a positive preferred order, and maximum ≥ reorder point." });
});

export const inventoryBatchSchema = z.object({
  itemId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  batchNumber: z.string().trim().min(1).max(80),
  manufacturedAt: z.string().date().nullable().optional(),
  expiresAt: z.string().date().nullable().optional(),
  storageRequirements: z.string().trim().max(300).optional(),
}).strict().superRefine((batch, context) => {
  if (batch.manufacturedAt && batch.expiresAt && batch.expiresAt < batch.manufacturedAt) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry cannot precede manufacturing date." });
  }
});

export const inventoryTransferSchema = z.object({
  itemId: z.string().uuid(),
  batchId: z.string().uuid().optional(),
  sourceWarehouseId: z.string().uuid(),
  destinationWarehouseId: z.string().uuid(),
  quantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  reason: z.string().trim().min(3).max(300),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((transfer, context) => {
  if (transfer.sourceWarehouseId === transfer.destinationWarehouseId) context.addIssue({ code: "custom", path: ["destinationWarehouseId"], message: "Source and destination warehouses must differ." });
  if (/^0(?:\.0{1,3})?$/.test(transfer.quantity)) context.addIssue({ code: "custom", path: ["quantity"], message: "Quantity must be greater than zero." });
});

export const inventoryTransferDecisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().min(3).max(300),
}).strict();

export const inventoryIssueRequestSchema = z.object({
  warehouseId: z.string().uuid(),
  departmentName: z.string().trim().min(2).max(120),
  reason: z.string().trim().min(3).max(400),
  idempotencyKey: z.string().trim().min(8).max(128),
  lines: z.array(z.object({
    itemId: z.string().uuid(),
    batchId: z.string().uuid().optional(),
    quantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  }).strict()).min(1).max(100),
}).strict().superRefine((request, context) => {
  const keys = request.lines.map((line) => `${line.itemId}:${line.batchId ?? "UNTRACKED"}`);
  if (new Set(keys).size !== keys.length) context.addIssue({ code: "custom", path: ["lines"], message: "An item and batch may appear only once per issue request." });
  request.lines.forEach((line, index) => {
    if (/^0(?:\.0{1,3})?$/.test(line.quantity)) context.addIssue({ code: "custom", path: ["lines", index, "quantity"], message: "Requested quantity must be greater than zero." });
  });
});

export const inventoryIssueDecisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().min(3).max(400),
  lines: z.array(z.object({ lineId: z.string().uuid(), approvedQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/) }).strict()).max(100).optional(),
}).strict().superRefine((decision, context) => {
  if (decision.decision === "APPROVE" && (!decision.lines || decision.lines.length === 0)) context.addIssue({ code: "custom", path: ["lines"], message: "Specify an approved quantity for each requested line." });
  if (decision.decision === "REJECT" && decision.lines?.length) context.addIssue({ code: "custom", path: ["lines"], message: "Rejected requests cannot include approved quantities." });
});

export const inventoryIssueLinePostSchema = z.object({
  quantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((input, context) => {
  if (/^0(?:\.0{1,3})?$/.test(input.quantity)) context.addIssue({ code: "custom", path: ["quantity"], message: "Issued quantity must be greater than zero." });
});

export const inventoryIssueRequestListQuerySchema = z.object({
  status: z.enum(["REQUESTED", "APPROVED", "REJECTED", "PARTIALLY_ISSUED", "ISSUED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const inventoryStocktakeSchema = z.object({
  warehouseId: z.string().uuid(),
  reference: z.string().trim().min(3).max(64),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const inventoryStocktakeCountSchema = z.object({
  countedQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
  reason: z.string().trim().max(300).optional(),
}).strict();

export const inventoryStocktakeDecisionSchema = z.object({
  decision: z.enum(["SUBMIT", "APPROVE"]),
  reason: z.string().trim().min(3).max(300).optional(),
}).strict().superRefine((value, context) => {
  if (value.decision === "APPROVE" && !value.reason) context.addIssue({ code: "custom", path: ["reason"], message: "An approval reason is required." });
});

export const inventoryExpiryReportQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(180).default(30),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict();

export const inventoryStocktakeListQuerySchema = z.object({
  status: z.enum(["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const inventoryListQuerySchema = z.object({
  itemId: z.string().uuid().optional(),
  warehouseId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
}).strict();

export const inventoryItemListQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const inventoryWarehouseListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const inventoryTransferListQuerySchema = z.object({
  status: z.enum(["REQUESTED", "APPROVED", "REJECTED", "DISPATCHED", "RECEIVED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export function parseQuantityMilli(value: string): bigint {
  const parsed = z.string().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/).parse(value);
  const [whole, fraction = ""] = parsed.split(".");
  return BigInt(whole!) * 1000n + BigInt(fraction.padEnd(3, "0") || "0");
}

export function formatQuantityMilli(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / 1000n;
  const fraction = String(absolute % 1000n).padStart(3, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

export interface StockMovement {
  movementType: "RECEIPT" | "ISSUE" | "RETURN" | "TRANSFER_IN" | "TRANSFER_OUT" | "ADJUSTMENT" | "PURCHASE_RECEIPT" | "STOCK_ISSUE" | "STOCK_RETURN" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "DAMAGED" | "EXPIRED" | "PURCHASE_RETURN" | "OPENING_STOCK";
  quantity: number;
}

export function stockBalance(movements: readonly StockMovement[]): number {
  let balance = 0;
  for (const movement of movements) {
    if (!Number.isSafeInteger(movement.quantity) || movement.quantity <= 0) throw new RangeError("Stock movement quantity must be a positive safe integer.");
    balance += ["ISSUE", "STOCK_ISSUE", "TRANSFER_OUT", "ADJUSTMENT_OUT", "DAMAGED", "EXPIRED", "PURCHASE_RETURN"].includes(movement.movementType) ? -movement.quantity : movement.quantity;
    if (!Number.isSafeInteger(balance)) throw new RangeError("Stock balance exceeds safe integer precision.");
  }
  return balance;
}

export function assertStockIssueAvailable(input: { onHand: number; requested: number }): void {
  if (!Number.isSafeInteger(input.onHand) || !Number.isSafeInteger(input.requested) || input.onHand < 0 || input.requested <= 0) throw new RangeError("Stock quantities must be valid positive integers.");
  if (input.requested > input.onHand) throw new Error("Insufficient stock; an issue cannot create a negative balance.");
}

export function createBalancedTransfer(input: { sourceWarehouseId: string; destinationWarehouseId: string; productId: string; quantity: number }): [StockMovement, StockMovement] {
  if (input.sourceWarehouseId === input.destinationWarehouseId) throw new Error("Source and destination warehouses must differ.");
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) throw new RangeError("Transfer quantity must be a positive safe integer.");
  return [{ movementType: "TRANSFER_OUT", quantity: input.quantity }, { movementType: "TRANSFER_IN", quantity: input.quantity }];
}

export * from "./inventory-phase14";
