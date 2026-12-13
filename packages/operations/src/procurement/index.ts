import { z } from "zod";

const milli = z
  .string()
  .trim()
  .regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/);

export const procurementApprovalSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const goodsReceiptLineSchema = z
  .object({
    purchaseOrderLineId: z.string().uuid(),
    acceptedQuantity: milli,
    damagedQuantity: milli.default("0"),
    batchNumber: z.string().trim().min(1).max(80).optional(),
    expiresAt: z.string().date().optional(),
  })
  .strict();

export const purchaseRequisitionSchema = z
  .object({
    branchId: z.string().uuid().nullable().optional(),
    departmentName: z.string().trim().min(2).max(120),
    reason: z.string().trim().min(3).max(500),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    requiredAt: z.string().date().optional(),
    currency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Z]{3}$/),
    idempotencyKey: z.string().trim().min(8).max(128),
    lines: z
      .array(
        z
          .object({
            itemId: z.string().uuid(),
            description: z.string().trim().min(2).max(300),
            quantity: milli,
            estimatedUnitCostMinor: z
              .number()
              .int()
              .nonnegative()
              .max(Number.MAX_SAFE_INTEGER)
              .optional(),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict()
  .superRefine((request, context) => {
    if (new Set(request.lines.map((line) => line.itemId)).size !== request.lines.length)
      context.addIssue({
        code: "custom",
        path: ["lines"],
        message: "An inventory item may appear only once per requisition.",
      });
    for (const [index, line] of request.lines.entries()) {
      if (/^0(?:\.0{1,3})?$/.test(line.quantity))
        context.addIssue({
          code: "custom",
          path: ["lines", index, "quantity"],
          message: "Requested quantity must be greater than zero.",
        });
    }
  });

export const supplierQuotationSchema = z
  .object({
    requisitionId: z.string().uuid(),
    vendorId: z.string().uuid(),
    quotationReference: z.string().trim().min(1).max(80),
    currency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Z]{3}$/),
    deliveryMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0),
    taxMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0),
    validUntil: z.string().date().optional(),
    terms: z.string().trim().max(500).optional(),
    lines: z
      .array(
        z
          .object({
            itemId: z.string().uuid(),
            quantity: milli,
            unitCostMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict()
  .superRefine((quote, context) => {
    if (new Set(quote.lines.map((line) => line.itemId)).size !== quote.lines.length)
      context.addIssue({
        code: "custom",
        path: ["lines"],
        message: "A quoted item may appear only once.",
      });
    for (const [index, line] of quote.lines.entries()) {
      if (/^0(?:\.0{1,3})?$/.test(line.quantity))
        context.addIssue({
          code: "custom",
          path: ["lines", index, "quantity"],
          message: "Quoted quantity must be greater than zero.",
        });
    }
  });

export const purchaseOrderSchema = z
  .object({
    quotationId: z.string().uuid(),
    deliveryAddress: z.string().trim().min(4).max(500),
    expectedAt: z.string().date().optional(),
    terms: z.string().trim().max(500).optional(),
  })
  .strict();

export const goodsReceiptSchema = z
  .object({
    orderId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(8).max(128),
    lines: z.array(goodsReceiptLineSchema).min(1).max(100),
  })
  .strict()
  .superRefine((receipt, context) => {
    if (
      new Set(receipt.lines.map((line) => line.purchaseOrderLineId)).size !== receipt.lines.length
    )
      context.addIssue({
        code: "custom",
        path: ["lines"],
        message: "An order line may appear only once in a receipt.",
      });
    for (const [index, line] of receipt.lines.entries()) {
      if (
        /^0(?:\.0{1,3})?$/.test(line.acceptedQuantity) &&
        /^0(?:\.0{1,3})?$/.test(line.damagedQuantity)
      )
        context.addIssue({
          code: "custom",
          path: ["lines", index],
          message: "Receive accepted or damaged quantity for each line.",
        });
      if (line.batchNumber && !line.expiresAt)
        context.addIssue({
          code: "custom",
          path: ["lines", index, "expiresAt"],
          message: "An expiry date is required when a batch is provided.",
        });
    }
  });

export const purchaseReturnSchema = z
  .object({
    orderId: z.string().uuid(),
    receiptId: z.string().uuid(),
    reason: z.string().trim().min(3).max(500),
    vendorConfirmation: z.string().trim().max(300).optional(),
    replacementExpected: z.boolean().default(false),
    creditNoteReference: z.string().trim().max(100).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
    lines: z
      .array(z.object({ receiptLineId: z.string().uuid(), quantity: milli }).strict())
      .min(1)
      .max(100),
  })
  .strict()
  .superRefine((input, context) => {
    if (new Set(input.lines.map((line) => line.receiptLineId)).size !== input.lines.length)
      context.addIssue({
        code: "custom",
        path: ["lines"],
        message: "A receipt line may appear only once per return.",
      });
    for (const [index, line] of input.lines.entries()) {
      if (/^0(?:\.0{1,3})?$/.test(line.quantity))
        context.addIssue({
          code: "custom",
          path: ["lines", index, "quantity"],
          message: "Return quantity must be greater than zero.",
        });
    }
  });

export const purchaseReturnDecisionSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export function assertProcurementSeparationOfDuties(input: {
  requesterId: string;
  approverId: string;
}): void {
  if (!input.requesterId || !input.approverId || input.requesterId === input.approverId)
    throw new Error("A requisition requester cannot approve their own request.");
}

export function assertReceiptWithinOutstandingQuantity(input: {
  orderedQuantity: number;
  previouslyReceived: number;
  thisReceipt: number;
}): void {
  if (
    ![input.orderedQuantity, input.previouslyReceived, input.thisReceipt].every(
      Number.isSafeInteger,
    ) ||
    input.orderedQuantity <= 0 ||
    input.previouslyReceived < 0 ||
    input.thisReceipt <= 0
  )
    throw new RangeError("Receipt quantities must be valid positive integers.");
  if (input.previouslyReceived + input.thisReceipt > input.orderedQuantity)
    throw new Error("Goods receipt exceeds the remaining purchase order quantity.");
}
