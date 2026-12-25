import "server-only";
import { randomUUID } from "node:crypto";
import { nextTenantNumber } from "@arclivo/database/numbering";
import type { Prisma } from "@arclivo/database/client";
import { assetAssignmentSchema, assetSchema, assetWorkOrderCompletionSchema, assetWorkOrderSchema } from "@arclivo/operations/assets";
import { assertOperationsBranchAccess, lockOperationsIdempotencyKey, OperationsServiceError, runOperationsTransaction, type OperationsTransactionScope } from "./operations-auth";

async function audit(tx: Prisma.TransactionClient, scope: OperationsTransactionScope, action: string, entityType: string, entityId: string, metadata: Record<string, string | number | boolean | null> = {}) {
  const { writeAuditEvent } = await import("@arclivo/database/audit");
  await writeAuditEvent(tx, { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! }, { action, entityType, entityId, metadata });
}

export async function listSchoolAssets(input: { status?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("assets.view", async (tx, scope) => tx.schoolAsset.findMany({ where: { schoolId: scope.schoolId, ...(scope.branchId ? { branchId: scope.branchId } : {}), ...(input.status ? { status: input.status as never } : {}) }, orderBy: [{ name: "asc" }], take: limit, select: { id: true, branchId: true, categoryId: true, assetCode: true, name: true, serialNumber: true, purchaseDate: true, acquisitionCostMinor: true, currency: true, warrantyUntil: true, location: true, departmentName: true, status: true, condition: true, createdAt: true, updatedAt: true } }));
}

export async function createSchoolAsset(rawInput: unknown) {
  const input = assetSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction("assets.create", async (tx, scope) => {
    let categoryId: string | undefined;
    if (input.categoryCode) {
      const name = input.categoryCode.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      const category = await tx.assetCategory.upsert({ where: { schoolId_code: { schoolId: scope.schoolId, code: input.categoryCode.toUpperCase() } }, create: { schoolId: scope.schoolId, branchId: input.branchId === undefined ? scope.branchId : input.branchId, code: input.categoryCode.toUpperCase(), name }, update: {}, select: { id: true, branchId: true } });
      await assertOperationsBranchAccess(tx, scope, "assets.create", category.branchId);
      categoryId = category.id;
    }
    const asset = await tx.schoolAsset.create({ data: { schoolId: scope.schoolId, branchId: input.branchId === undefined ? scope.branchId : input.branchId, categoryId, assetCode: input.assetCode, name: input.name, serialNumber: input.serialNumber, purchaseDate: input.purchaseDate ? new Date(`${input.purchaseDate}T00:00:00.000Z`) : null, acquisitionCostMinor: input.acquisitionCostMinor === undefined ? null : BigInt(input.acquisitionCostMinor), currency: input.currency, warrantyUntil: input.warrantyUntil ? new Date(`${input.warrantyUntil}T00:00:00.000Z`) : null, location: input.location, departmentName: input.departmentName, condition: input.condition, tagToken: randomUUID(), createdByUserId: scope.actor.userId } });
    await audit(tx, scope, "ASSET_CREATED", "SchoolAsset", asset.id, { assetCode: asset.assetCode });
    const { tagToken, ...publicAsset } = asset;
    return { ...publicAsset, assetLabelToken: tagToken };
  }, { requestedBranchId });
}

export async function assignSchoolAsset(rawInput: unknown) {
  const input = assetAssignmentSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction("assets.assign", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.assetAssignment.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "assets.assign", prior.branchId);
      if (prior.assetId !== input.assetId || prior.employeeId !== (input.employeeId ?? null) || prior.location !== (input.location ?? null) || prior.assignedAt.toISOString().slice(0, 10) !== input.assignedAt) throw new OperationsServiceError("Idempotency key was used for a different asset assignment.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    await tx.$queryRaw`SELECT "id" FROM "school_assets" WHERE "id" = ${input.assetId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const asset = await tx.schoolAsset.findFirst({ where: { id: input.assetId, schoolId: scope.schoolId } });
    if (!asset || ["DISPOSED", "RETIRED", "LOST", "UNDER_MAINTENANCE"].includes(asset.status) || asset.condition === "DAMAGED") {
      throw new OperationsServiceError("This asset is damaged, under maintenance, or unavailable for assignment.", 409, "ASSET_UNAVAILABLE");
    }
    await assertOperationsBranchAccess(tx, scope, "assets.assign", asset.branchId);
    const activeWorkOrders = await tx.assetWorkOrder.count({
      where: { schoolId: scope.schoolId, assetId: asset.id, status: { in: ["OPEN", "SCHEDULED", "IN_PROGRESS"] } },
    });
    if (activeWorkOrders > 0) {
      throw new OperationsServiceError("Asset has an active maintenance work order and cannot be assigned.", 409, "ASSET_UNDER_MAINTENANCE");
    }
    if (input.branchId && asset.branchId && input.branchId !== asset.branchId) throw new OperationsServiceError("Assignment branch does not match the asset branch.", 409, "BRANCH_MISMATCH");
    const current = await tx.assetAssignment.count({ where: { schoolId: scope.schoolId, assetId: asset.id, status: "ACTIVE" } });
    if (current > 0) throw new OperationsServiceError("Asset already has an active assignment; return it first.", 409, "ASSET_ALREADY_ASSIGNED");
    if (input.employeeId) {
      const employee = await tx.employee.findFirst({ where: { id: input.employeeId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { currentBranchId: true } });
      if (!employee) throw new OperationsServiceError("Active employee was not found.", 404, "EMPLOYEE_NOT_FOUND");
      if (asset.branchId && employee.currentBranchId !== asset.branchId) throw new OperationsServiceError("Employee and asset must belong to the same branch.", 409, "BRANCH_MISMATCH");
    }
    const assignment = await tx.assetAssignment.create({ data: { schoolId: scope.schoolId, branchId: asset.branchId, assetId: asset.id, employeeId: input.employeeId, location: input.location, assignedAt: new Date(`${input.assignedAt}T00:00:00.000Z`), assignedByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    await tx.schoolAsset.update({ where: { id: asset.id }, data: { status: "ASSIGNED", location: input.location ?? asset.location } });
    await audit(tx, scope, "ASSET_ASSIGNED", "AssetAssignment", assignment.id, { assetId: asset.id, employeeId: input.employeeId ?? null });
    return assignment;
  }, { requestedBranchId });
}

export async function returnSchoolAsset(assignmentId: string) {
  return runOperationsTransaction("assets.assign", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "asset_assignments" WHERE "id" = ${assignmentId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const assignment = await tx.assetAssignment.findFirst({ where: { id: assignmentId, schoolId: scope.schoolId } });
    if (!assignment || assignment.status !== "ACTIVE") throw new OperationsServiceError("Active asset assignment was not found.", 404, "ASSIGNMENT_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "assets.assign", assignment.branchId);
    const updated = await tx.assetAssignment.update({ where: { id: assignment.id }, data: { status: "RETURNED", returnedAt: new Date() } });
    const pendingWork = await tx.assetWorkOrder.count({ where: { schoolId: scope.schoolId, assetId: assignment.assetId, status: { in: ["OPEN", "SCHEDULED", "IN_PROGRESS"] } } });
    await tx.schoolAsset.update({ where: { id: assignment.assetId }, data: { status: pendingWork ? "UNDER_MAINTENANCE" : "AVAILABLE" } });
    await audit(tx, scope, "ASSET_RETURNED", "AssetAssignment", assignment.id);
    return updated;
  });
}

export async function listAssetAssignments(input: { limit?: number } = {}) {
  return runOperationsTransaction("assets.view", async (tx, scope) => tx.assetAssignment.findMany({ where: { schoolId: scope.schoolId, ...(scope.branchId ? { branchId: scope.branchId } : {}) }, orderBy: [{ assignedAt: "desc" }], take: Math.min(Math.max(input.limit ?? 50, 1), 100) }));
}

export async function createAssetWorkOrder(rawInput: unknown) {
  const input = assetWorkOrderSchema.parse(rawInput);
  return runOperationsTransaction("assets.manage_work_orders", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.assetWorkOrder.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "assets.manage_work_orders", prior.branchId);
      if (prior.assetId !== input.assetId || prior.title !== input.title || prior.description !== input.description) throw new OperationsServiceError("Idempotency key was used for a different work order.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    const asset = await tx.schoolAsset.findFirst({ where: { id: input.assetId, schoolId: scope.schoolId }, select: { id: true, branchId: true } });
    if (!asset) throw new OperationsServiceError("Asset was not found.", 404, "ASSET_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "assets.manage_work_orders", asset.branchId);
    const workOrderNo = await nextTenantNumber(tx, { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! }, { seriesKey: "OPS_ASSET_WORK_ORDER", prefix: "WO-", padding: 6 });
    const workOrder = await tx.assetWorkOrder.create({ data: { schoolId: scope.schoolId, branchId: asset.branchId, assetId: asset.id, workOrderNo, title: input.title, description: input.description, scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null, requestedByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    await tx.schoolAsset.update({ where: { id: asset.id }, data: { status: "UNDER_MAINTENANCE" } });
    await audit(tx, scope, "ASSET_WORK_ORDER_CREATED", "AssetWorkOrder", workOrder.id, { workOrderNo });
    return workOrder;
  });
}

export async function listAssetWorkOrders(input: { limit?: number } = {}) {
  return runOperationsTransaction("assets.view", async (tx, scope) => tx.assetWorkOrder.findMany({ where: { schoolId: scope.schoolId, ...(scope.branchId ? { branchId: scope.branchId } : {}) }, orderBy: [{ createdAt: "desc" }], take: Math.min(Math.max(input.limit ?? 50, 1), 100) }));
}

export async function updateAssetWorkOrder(workOrderId: string, rawInput: unknown) {
  const input = assetWorkOrderCompletionSchema.parse(rawInput);
  return runOperationsTransaction("assets.manage_work_orders", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "asset_work_orders" WHERE "id" = ${workOrderId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const workOrder = await tx.assetWorkOrder.findFirst({ where: { id: workOrderId, schoolId: scope.schoolId } });
    if (!workOrder) throw new OperationsServiceError("Asset work order was not found.", 404, "WORK_ORDER_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "assets.manage_work_orders", workOrder.branchId);
    if (["COMPLETED", "CANCELLED"].includes(workOrder.status)) throw new OperationsServiceError("Closed work orders cannot be changed.", 409, "WORK_ORDER_CLOSED");
    const updated = await tx.assetWorkOrder.update({ where: { id: workOrder.id }, data: { status: input.status, completionNotes: input.completionNotes, completedByUserId: input.status === "COMPLETED" ? scope.actor.userId : null, completedAt: input.status === "COMPLETED" ? new Date() : null } });
    if (["COMPLETED", "CANCELLED"].includes(input.status)) {
      const [activeAssignments, openWork] = await Promise.all([
        tx.assetAssignment.count({ where: { schoolId: scope.schoolId, assetId: workOrder.assetId, status: "ACTIVE" } }),
        tx.assetWorkOrder.count({ where: { schoolId: scope.schoolId, assetId: workOrder.assetId, id: { not: workOrder.id }, status: { in: ["OPEN", "SCHEDULED", "IN_PROGRESS"] } } }),
      ]);
      await tx.schoolAsset.update({ where: { id: workOrder.assetId }, data: { status: openWork ? "UNDER_MAINTENANCE" : activeAssignments ? "ASSIGNED" : "AVAILABLE" } });
    }
    await audit(tx, scope, `ASSET_WORK_ORDER_${input.status}`, "AssetWorkOrder", workOrder.id, { completionNotes: input.completionNotes ?? null });
    return updated;
  });
}
