import { z } from "zod";

export const assetSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  categoryCode: z.string().trim().min(2).max(40).optional(),
  assetCode: z.string().trim().min(2).max(48),
  name: z.string().trim().min(2).max(160),
  serialNumber: z.string().trim().max(100).optional(),
  purchaseDate: z.string().date().optional(),
  acquisitionCostMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
  currency: z.string().trim().length(3).regex(/^[A-Z]{3}$/).optional(),
  warrantyUntil: z.string().date().optional(),
  location: z.string().trim().max(180).optional(),
  departmentName: z.string().trim().max(120).optional(),
  condition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"]).default("GOOD"),
}).strict().superRefine((asset, context) => {
  if (asset.acquisitionCostMinor !== undefined && !asset.currency) context.addIssue({ code: "custom", path: ["currency"], message: "Currency is required with acquisition cost." });
});

export const assetAssignmentSchema = z.object({
  assetId: z.string().uuid(),
  employeeId: z.string().uuid().optional(),
  branchId: z.string().uuid().nullable().optional(),
  location: z.string().trim().max(180).optional(),
  assignedAt: z.string().date(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().refine((value) => value.employeeId || value.location, { message: "Assign an employee or a physical location." });

export const assetWorkOrderSchema = z.object({
  assetId: z.string().uuid(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(3).max(800),
  scheduledAt: z.string().datetime().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const assetWorkOrderCompletionSchema = z.object({ status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]), completionNotes: z.string().trim().min(3).max(800).optional() }).strict().superRefine((value, context) => {
  if (value.status === "COMPLETED" && !value.completionNotes) context.addIssue({ code: "custom", path: ["completionNotes"], message: "Record the work completed before closing a work order." });
});

export function assertAssetNotAlreadyAssigned(input: { activeAssignmentCount: number }): void {
  if (!Number.isSafeInteger(input.activeAssignmentCount) || input.activeAssignmentCount < 0) throw new RangeError("Assignment count must be a non-negative integer.");
  if (input.activeAssignmentCount > 0) throw new Error("Asset already has an active assignment; close or transfer it first.");
}
