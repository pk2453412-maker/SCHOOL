import "server-only";
import type { Prisma } from "@arclivo/database/client";
import {
  formatQuantityMilli,
  inventoryBatchSchema,
  inventoryItemSchema,
  inventoryReorderRuleSchema,
  inventoryIssueDecisionSchema,
  inventoryIssueLinePostSchema,
  inventoryIssueRequestListQuerySchema,
  inventoryIssueRequestSchema,
  inventoryStocktakeCountSchema,
  inventoryStocktakeDecisionSchema,
  inventoryStocktakeListQuerySchema,
  inventoryStocktakeSchema,
  inventoryTransferDecisionSchema,
  inventoryTransferSchema,
  inventoryWarehouseSchema,
  parseQuantityMilli,
  stockMovementSchema,
} from "@arclivo/operations/inventory";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { enqueueCommunicationOutboxEventInTx } from "@/server/communication/outbox-writer";
import {
  assertOperationsBranchAccess,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  runOperationsTransaction,
  type OperationsTransactionScope,
} from "./operations-auth";

const inboundTypes = new Set([
  "OPENING_STOCK",
  "PURCHASE_RECEIPT",
  "STOCK_RETURN",
  "ADJUSTMENT_IN",
]);
const outboundTypes = new Set([
  "STOCK_ISSUE",
  "ADJUSTMENT_OUT",
  "DAMAGED",
  "EXPIRED",
  "PURCHASE_RETURN",
]);

function branchWhere(branchIds: string[] | null, includeUnassigned: boolean) {
  if (branchIds === null && includeUnassigned) return {};
  return {
    OR: [
      ...(includeUnassigned ? [{ branchId: null }] : []),
      ...(branchIds ? [{ branchId: { in: branchIds } }] : []),
    ],
  };
}

async function branchVisibility(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  permission: string,
) {
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const hasSchoolScope = summary.grants.some(
    (grant) => grant.permissionKey === permission && grant.scopes.includes("SCHOOL"),
  );
  if (scope.branchId) return { branchIds: [scope.branchId], includeUnassigned: hasSchoolScope };
  if (hasSchoolScope) return { branchIds: null as string[] | null, includeUnassigned: true };
  const branches = await tx.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  return { branchIds: branches.map((branch) => branch.branchId), includeUnassigned: false };
}

async function auditInventory(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, string | number | boolean | null> = {},
) {
  const { writeAuditEvent } = await import("@arclivo/database/audit");
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actor.userId,
      actorMembershipId: scope.actor.membershipId!,
    },
    { action, entityType, entityId, metadata },
  );
}

function movementPermission(type: string): string {
  if (inboundTypes.has(type)) return "inventory.receive";
  if (outboundTypes.has(type))
    return type === "STOCK_ISSUE"
      ? "inventory.issue"
      : type === "PURCHASE_RETURN"
        ? "procurement.return"
        : "inventory.update";
  if (type === "TRANSFER_OUT") return "inventory.transfer";
  if (type === "TRANSFER_IN") return "inventory.receive";
  throw new OperationsServiceError(
    "This movement type is created only by its linked transfer workflow.",
    400,
    "TRANSFER_WORKFLOW_REQUIRED",
  );
}

function serializeMovement(movement: {
  id: string;
  itemId: string;
  warehouseId: string;
  batchId: string | null;
  transferId: string | null;
  movementType: string;
  quantityMilli: bigint;
  unitCode: string;
  occurredAt: Date;
  sourceType: string;
  sourceId: string;
  reason: string | null;
  createdAt: Date;
}) {
  return {
    ...movement,
    quantity: formatQuantityMilli(movement.quantityMilli),
    quantityMilli: movement.quantityMilli.toString(),
  };
}

export async function listInventoryItems(input: { limit?: number; cursor?: string } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const items = await tx.inventoryItem.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ name: "asc" }],
      take: limit,
    });
    return items.map((item) => ({
      ...item,
      reorderLevel: formatQuantityMilli(item.reorderLevelMilli),
      reorderLevelMilli: item.reorderLevelMilli.toString(),
    }));
  });
}

export async function createInventoryItem(rawInput: unknown) {
  const input = inventoryItemSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction(
    "inventory.create",
    async (tx, scope) => {
      if (input.categoryId) {
        const category = await tx.inventoryCategory.findFirst({
          where: { id: input.categoryId, schoolId: scope.schoolId, status: "ACTIVE" },
          select: { branchId: true },
        });
        if (!category)
          throw new OperationsServiceError(
            "Inventory category is unavailable.",
            404,
            "CATEGORY_NOT_FOUND",
          );
        await assertOperationsBranchAccess(tx, scope, "inventory.create", category.branchId);
      }
      const item = await tx.inventoryItem.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId === undefined ? scope.branchId : input.branchId,
          categoryId: input.categoryId,
          sku: input.sku,
          name: input.name,
          description: input.description,
          unitCode: input.unitCode.toUpperCase(),
          trackingType: input.trackingType,
          reorderLevelMilli: parseQuantityMilli(input.reorderLevel),
          batchTracked: input.batchTracked,
        },
      });
      await auditInventory(tx, scope, "INVENTORY_ITEM_CREATED", "InventoryItem", item.id, {
        sku: item.sku,
      });
      return {
        ...item,
        reorderLevel: input.reorderLevel,
        reorderLevelMilli: item.reorderLevelMilli.toString(),
      };
    },
    { requestedBranchId },
  );
}

export async function listInventoryWarehouses(input: { limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    return tx.inventoryWarehouse.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        isActive: true,
      },
      orderBy: [{ name: "asc" }],
      take: limit,
    });
  });
}

export async function createInventoryWarehouse(rawInput: unknown) {
  const input = inventoryWarehouseSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction(
    "inventory.create",
    async (tx, scope) => {
      if (input.responsibleEmployeeId) {
        const employee = await tx.employee.findFirst({
          where: { id: input.responsibleEmployeeId, schoolId: scope.schoolId, status: "ACTIVE" },
          select: { currentBranchId: true },
        });
        if (!employee)
          throw new OperationsServiceError(
            "Responsible employee is unavailable.",
            404,
            "EMPLOYEE_NOT_FOUND",
          );
        const branchId = input.branchId === undefined ? scope.branchId : input.branchId;
        if (branchId && employee.currentBranchId !== branchId)
          throw new OperationsServiceError(
            "Warehouse manager must be assigned to the warehouse branch.",
            409,
            "BRANCH_MISMATCH",
          );
      }
      const warehouse = await tx.inventoryWarehouse.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId === undefined ? scope.branchId : input.branchId,
          code: input.code,
          name: input.name,
          responsibleEmployeeId: input.responsibleEmployeeId,
        },
      });
      await auditInventory(
        tx,
        scope,
        "INVENTORY_WAREHOUSE_CREATED",
        "InventoryWarehouse",
        warehouse.id,
      );
      return warehouse;
    },
    { requestedBranchId },
  );
}

export async function listInventoryReorderRules(input: { limit?: number } = {}) {
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const rules = await tx.inventoryReorderRule.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        isActive: true,
      },
      orderBy: [{ updatedAt: "desc" }],
      take: Math.min(Math.max(input.limit ?? 100, 1), 200),
    });
    return rules.map((rule) => ({
      ...rule,
      minimumQuantity: formatQuantityMilli(rule.minimumQuantityMilli),
      minimumQuantityMilli: rule.minimumQuantityMilli.toString(),
      reorderPoint: formatQuantityMilli(rule.reorderPointMilli),
      reorderPointMilli: rule.reorderPointMilli.toString(),
      preferredOrder: formatQuantityMilli(rule.preferredOrderMilli),
      preferredOrderMilli: rule.preferredOrderMilli.toString(),
      maximumQuantity:
        rule.maximumQuantityMilli === null ? null : formatQuantityMilli(rule.maximumQuantityMilli),
      maximumQuantityMilli: rule.maximumQuantityMilli?.toString() ?? null,
    }));
  });
}

export async function saveInventoryReorderRule(rawInput: unknown) {
  const input = inventoryReorderRuleSchema.parse(rawInput);
  return runOperationsTransaction("inventory.update", async (tx, scope) => {
    const [item, warehouse] = await Promise.all([
      tx.inventoryItem.findFirst({
        where: { id: input.itemId, schoolId: scope.schoolId, status: "ACTIVE" },
        select: { id: true, branchId: true },
      }),
      tx.inventoryWarehouse.findFirst({
        where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true },
        select: { id: true, branchId: true },
      }),
    ]);
    if (!item || !warehouse)
      throw new OperationsServiceError(
        "Active inventory item and warehouse are required for a reorder rule.",
        404,
        "REORDER_RESOURCE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.update", warehouse.branchId);
    if (item.branchId && warehouse.branchId && item.branchId !== warehouse.branchId)
      throw new OperationsServiceError(
        "Item and warehouse belong to different branches.",
        409,
        "BRANCH_MISMATCH",
      );
    const rule = await tx.inventoryReorderRule.upsert({
      where: {
        schoolId_itemId_warehouseId: {
          schoolId: scope.schoolId,
          itemId: item.id,
          warehouseId: warehouse.id,
        },
      },
      create: {
        schoolId: scope.schoolId,
        branchId: warehouse.branchId,
        itemId: item.id,
        warehouseId: warehouse.id,
        minimumQuantityMilli: parseQuantityMilli(input.minimumQuantity),
        reorderPointMilli: parseQuantityMilli(input.reorderPoint),
        preferredOrderMilli: parseQuantityMilli(input.preferredOrder),
        maximumQuantityMilli:
          input.maximumQuantity === undefined ? null : parseQuantityMilli(input.maximumQuantity),
      },
      update: {
        minimumQuantityMilli: parseQuantityMilli(input.minimumQuantity),
        reorderPointMilli: parseQuantityMilli(input.reorderPoint),
        preferredOrderMilli: parseQuantityMilli(input.preferredOrder),
        maximumQuantityMilli:
          input.maximumQuantity === undefined ? null : parseQuantityMilli(input.maximumQuantity),
        isActive: true,
      },
    });
    await auditInventory(
      tx,
      scope,
      "INVENTORY_REORDER_RULE_SAVED",
      "InventoryReorderRule",
      rule.id,
      { itemId: item.id, warehouseId: warehouse.id },
    );
    return {
      ...rule,
      minimumQuantity: formatQuantityMilli(rule.minimumQuantityMilli),
      reorderPoint: formatQuantityMilli(rule.reorderPointMilli),
      preferredOrder: formatQuantityMilli(rule.preferredOrderMilli),
      maximumQuantity:
        rule.maximumQuantityMilli === null ? null : formatQuantityMilli(rule.maximumQuantityMilli),
    };
  });
}

export async function createInventoryBatch(rawInput: unknown) {
  const input = inventoryBatchSchema.parse(rawInput);
  return runOperationsTransaction("inventory.receive", async (tx, scope) => {
    const item = await tx.inventoryItem.findFirst({
      where: { id: input.itemId, schoolId: scope.schoolId, status: "ACTIVE" },
      select: { id: true, branchId: true, batchTracked: true },
    });
    const warehouse = await tx.inventoryWarehouse.findFirst({
      where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!item || !warehouse)
      throw new OperationsServiceError(
        "Item or warehouse is unavailable.",
        404,
        "ITEM_OR_WAREHOUSE_NOT_FOUND",
      );
    if (!item.batchTracked)
      throw new OperationsServiceError(
        "This item is not configured for batch tracking.",
        409,
        "BATCH_TRACKING_DISABLED",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.receive", warehouse.branchId);
    if (item.branchId && warehouse.branchId && item.branchId !== warehouse.branchId)
      throw new OperationsServiceError(
        "Item and warehouse must belong to the same branch.",
        409,
        "BRANCH_MISMATCH",
      );
    const batch = await tx.inventoryBatch.create({
      data: {
        schoolId: scope.schoolId,
        branchId: warehouse.branchId,
        itemId: item.id,
        warehouseId: warehouse.id,
        batchNumber: input.batchNumber,
        manufacturedAt: input.manufacturedAt
          ? new Date(`${input.manufacturedAt}T00:00:00.000Z`)
          : null,
        expiresAt: input.expiresAt ? new Date(`${input.expiresAt}T00:00:00.000Z`) : null,
        storageRequirements: input.storageRequirements,
      },
    });
    await auditInventory(tx, scope, "INVENTORY_BATCH_CREATED", "InventoryBatch", batch.id);
    return batch;
  });
}

export async function postMovementInTransaction(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  input: {
    itemId: string;
    warehouseId: string;
    batchId?: string;
    movementType: string;
    quantityMilli: bigint;
    unitCode: string;
    sourceType: string;
    sourceId: string;
    idempotencyKey: string;
    reason?: string;
    transferId?: string;
  },
) {
  const permission = movementPermission(input.movementType);
  const item = await tx.inventoryItem.findFirst({
    where: { id: input.itemId, schoolId: scope.schoolId, status: "ACTIVE" },
  });
  const warehouse = await tx.inventoryWarehouse.findFirst({
    where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true },
  });
  if (!item || !warehouse)
    throw new OperationsServiceError(
      "Active inventory item and warehouse are required.",
      404,
      "ITEM_OR_WAREHOUSE_NOT_FOUND",
    );
  await assertOperationsBranchAccess(tx, scope, permission, warehouse.branchId);
  await tx.$queryRaw`SELECT "id" FROM "inventory_warehouses" WHERE "id" = ${warehouse.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
  if (item.unitCode !== input.unitCode.toUpperCase())
    throw new OperationsServiceError(
      "Movement unit does not match the inventory item's unit.",
      409,
      "UNIT_MISMATCH",
    );
  if (item.branchId && warehouse.branchId && item.branchId !== warehouse.branchId)
    throw new OperationsServiceError(
      "Item and warehouse belong to different branches.",
      409,
      "BRANCH_MISMATCH",
    );
  if (item.batchTracked && !input.batchId)
    throw new OperationsServiceError(
      "Batch-tracked items require a batch on every movement.",
      400,
      "BATCH_REQUIRED",
    );
  if (!item.batchTracked && input.batchId)
    throw new OperationsServiceError(
      "Batch supplied for an item that is not batch tracked.",
      400,
      "BATCH_NOT_ALLOWED",
    );
  let batch: { id: string; expiresAt: Date | null } | null = null;
  if (input.batchId) {
    batch = await tx.inventoryBatch.findFirst({
      where: {
        id: input.batchId,
        schoolId: scope.schoolId,
        itemId: item.id,
        warehouseId: warehouse.id,
      },
      select: { id: true, expiresAt: true },
    });
    if (!batch)
      throw new OperationsServiceError(
        "Batch does not belong to this item and warehouse.",
        409,
        "BATCH_MISMATCH",
      );
    if (
      ["STOCK_ISSUE", "STOCK_RETURN", "PURCHASE_RETURN"].includes(input.movementType) &&
      batch.expiresAt &&
      batch.expiresAt < new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)
    )
      throw new OperationsServiceError(
        "Expired stock cannot be issued or returned to usable inventory.",
        409,
        "BATCH_EXPIRED",
      );
    if (
      input.movementType === "PURCHASE_RECEIPT" &&
      batch.expiresAt &&
      batch.expiresAt < new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)
    )
      throw new OperationsServiceError(
        "Expired goods cannot be received into usable stock.",
        409,
        "BATCH_EXPIRED",
      );
  }
  if (
    input.movementType === "EXPIRED" &&
    (!batch?.expiresAt ||
      batch.expiresAt >= new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`))
  )
    throw new OperationsServiceError(
      "Expired write-off requires an expired, batch-tracked item.",
      409,
      "BATCH_NOT_EXPIRED",
    );
  const batchKey = batch?.id ?? "UNTRACKED";
  const signedQuantity =
    outboundTypes.has(input.movementType) || input.movementType === "TRANSFER_OUT"
      ? -input.quantityMilli
      : input.quantityMilli;
  const balance = await tx.inventoryBalance.upsert({
    where: {
      schoolId_itemId_warehouseId_batchKey: {
        schoolId: scope.schoolId,
        itemId: item.id,
        warehouseId: warehouse.id,
        batchKey,
      },
    },
    create: {
      schoolId: scope.schoolId,
      branchId: warehouse.branchId,
      itemId: item.id,
      warehouseId: warehouse.id,
      batchId: batch?.id,
      batchKey,
      quantityMilli: 0n,
    },
    update: {},
    select: { id: true },
  });
  await tx.$queryRaw`SELECT "id" FROM "inventory_balances" WHERE "id" = ${balance.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
  const currentBalance = await tx.inventoryBalance.findFirstOrThrow({
    where: { id: balance.id, schoolId: scope.schoolId },
    select: { quantityMilli: true },
  });
  const sums = await tx.$queryRaw<Array<{ quantity: bigint }>>`
    SELECT COALESCE(SUM("quantity_milli"), 0)::bigint AS "quantity"
    FROM "inventory_movements"
    WHERE "school_id" = ${scope.schoolId}::uuid AND "item_id" = ${item.id}::uuid
      AND "warehouse_id" = ${warehouse.id}::uuid AND "batch_id" IS NOT DISTINCT FROM ${batch?.id ?? null}::uuid
  `;
  const ledgerBalance = sums[0]?.quantity ?? 0n;
  if (ledgerBalance !== currentBalance.quantityMilli)
    throw new OperationsServiceError(
      "Cached stock balance does not match the movement ledger; reconcile the warehouse before posting.",
      409,
      "STOCK_BALANCE_DRIFT",
      { cached: currentBalance.quantityMilli.toString(), ledger: ledgerBalance.toString() },
    );
  if (signedQuantity < 0n) {
    const reservations = await tx.inventoryReservation.aggregate({
      where: {
        schoolId: scope.schoolId,
        itemId: item.id,
        warehouseId: warehouse.id,
        batchId: batch?.id ?? null,
        status: "ACTIVE",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      _sum: { quantityMilli: true },
    });
    const available = currentBalance.quantityMilli - (reservations._sum.quantityMilli ?? 0n);
    if (input.quantityMilli > available)
      throw new OperationsServiceError(
        "Insufficient available stock after active reservations.",
        409,
        "INSUFFICIENT_STOCK",
        {
          available: formatQuantityMilli(available),
          requested: formatQuantityMilli(input.quantityMilli),
        },
      );
  }
  const movement = await tx.inventoryMovement.create({
    data: {
      schoolId: scope.schoolId,
      branchId: warehouse.branchId,
      itemId: item.id,
      warehouseId: warehouse.id,
      batchId: batch?.id,
      transferId: input.transferId,
      movementType: input.movementType as never,
      quantityMilli: signedQuantity,
      unitCode: item.unitCode,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      createdByUserId: scope.actor.userId,
    },
  });
  await tx.inventoryBalance.update({
    where: { id: balance.id },
    data: { quantityMilli: currentBalance.quantityMilli + signedQuantity },
  });
  await auditInventory(
    tx,
    scope,
    `INVENTORY_${input.movementType}`,
    "InventoryMovement",
    movement.id,
    { itemId: item.id, warehouseId: warehouse.id, quantityMilli: signedQuantity.toString() },
  );
  return serializeMovement(movement);
}

export async function recordInventoryMovement(rawInput: unknown) {
  const input = stockMovementSchema.parse(rawInput);
  const quantityMilli = parseQuantityMilli(input.quantity);
  return runOperationsTransaction(movementPermission(input.movementType), async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.inventoryMovement.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      const warehouse = await tx.inventoryWarehouse.findFirst({
        where: { id: prior.warehouseId, schoolId: scope.schoolId },
        select: { branchId: true },
      });
      if (!warehouse)
        throw new OperationsServiceError("Warehouse is unavailable.", 404, "WAREHOUSE_NOT_FOUND");
      await assertOperationsBranchAccess(
        tx,
        scope,
        movementPermission(input.movementType),
        warehouse.branchId,
      );
      if (
        prior.itemId !== input.itemId ||
        prior.warehouseId !== input.warehouseId ||
        prior.batchId !== (input.batchId ?? null) ||
        prior.movementType !== input.movementType ||
        prior.quantityMilli !== parseQuantityMilli(input.quantity) ||
        prior.unitCode !== input.unitCode.toUpperCase() ||
        prior.sourceType !== input.sourceType ||
        prior.sourceId !== input.sourceId ||
        prior.reason !== (input.reason ?? null)
      )
        throw new OperationsServiceError(
          "Idempotency key was used for a different stock movement.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return serializeMovement(prior);
    }
    return postMovementInTransaction(tx, scope, { ...input, quantityMilli });
  });
}

export async function listInventoryBalances(
  input: { itemId?: string; warehouseId?: string; limit?: number } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 200);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const scopedWhere = {
      schoolId: scope.schoolId,
      ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
    };
    const balances = await tx.inventoryBalance.findMany({
      where: {
        ...scopedWhere,
        ...(input.itemId ? { itemId: input.itemId } : {}),
        ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      take: limit,
    });
    const items = balances.length
      ? await tx.inventoryItem.findMany({
          where: { ...scopedWhere, id: { in: [...new Set(balances.map(({ itemId }) => itemId))] } },
          select: { id: true, name: true },
        })
      : [];
    const itemNames = new Map(items.map(({ id, name }) => [id, name]));
    return balances.map((balance) => ({
      ...balance,
      itemName: itemNames.get(balance.itemId) ?? null,
      quantityMilli: balance.quantityMilli.toString(),
      quantity: formatQuantityMilli(balance.quantityMilli),
    }));
  });
}

export async function listInventoryMovements(
  input: { itemId?: string; warehouseId?: string; limit?: number } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const movements = await tx.inventoryMovement.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.itemId ? { itemId: input.itemId } : {}),
        ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
      },
      orderBy: [{ occurredAt: "desc" }],
      take: limit,
    });
    return movements.map(serializeMovement);
  });
}

export async function createInventoryTransfer(rawInput: unknown) {
  const input = inventoryTransferSchema.parse(rawInput);
  return runOperationsTransaction("inventory.transfer", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.inventoryTransfer.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      const [source, destination] = await Promise.all([
        tx.inventoryWarehouse.findFirst({
          where: { id: prior.sourceWarehouseId, schoolId: scope.schoolId },
          select: { branchId: true },
        }),
        tx.inventoryWarehouse.findFirst({
          where: { id: prior.destinationWarehouseId, schoolId: scope.schoolId },
          select: { branchId: true },
        }),
      ]);
      if (!source || !destination)
        throw new OperationsServiceError(
          "Transfer warehouses are unavailable.",
          404,
          "WAREHOUSE_NOT_FOUND",
        );
      await assertOperationsBranchAccess(tx, scope, "inventory.transfer", source.branchId);
      await assertOperationsBranchAccess(tx, scope, "inventory.transfer", destination.branchId);
      if (
        prior.itemId !== input.itemId ||
        prior.batchId !== (input.batchId ?? null) ||
        prior.sourceWarehouseId !== input.sourceWarehouseId ||
        prior.destinationWarehouseId !== input.destinationWarehouseId ||
        prior.quantityMilli !== parseQuantityMilli(input.quantity) ||
        prior.reason !== input.reason
      )
        throw new OperationsServiceError(
          "Idempotency key was used for a different transfer.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return {
        ...prior,
        quantity: formatQuantityMilli(prior.quantityMilli),
        quantityMilli: prior.quantityMilli.toString(),
      };
    }
    const [item, source, destination] = await Promise.all([
      tx.inventoryItem.findFirst({
        where: { id: input.itemId, schoolId: scope.schoolId, status: "ACTIVE" },
        select: { id: true, branchId: true, batchTracked: true },
      }),
      tx.inventoryWarehouse.findFirst({
        where: { id: input.sourceWarehouseId, schoolId: scope.schoolId, isActive: true },
        select: { id: true, branchId: true },
      }),
      tx.inventoryWarehouse.findFirst({
        where: { id: input.destinationWarehouseId, schoolId: scope.schoolId, isActive: true },
        select: { id: true, branchId: true },
      }),
    ]);
    if (!item || !source || !destination)
      throw new OperationsServiceError(
        "Inventory item and both active warehouses are required.",
        404,
        "TRANSFER_RESOURCE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.transfer", source.branchId);
    await assertOperationsBranchAccess(tx, scope, "inventory.transfer", destination.branchId);
    if (item.batchTracked && !input.batchId)
      throw new OperationsServiceError(
        "Batch-tracked items require a batch for transfer.",
        400,
        "BATCH_REQUIRED",
      );
    if (!item.batchTracked && input.batchId)
      throw new OperationsServiceError(
        "Batch supplied for an item that is not batch tracked.",
        400,
        "BATCH_NOT_ALLOWED",
      );
    if (input.batchId) {
      const batch = await tx.inventoryBatch.findFirst({
        where: {
          id: input.batchId,
          schoolId: scope.schoolId,
          itemId: item.id,
          warehouseId: source.id,
        },
        select: { id: true },
      });
      if (!batch)
        throw new OperationsServiceError(
          "Transfer batch must be present in the source warehouse.",
          409,
          "BATCH_MISMATCH",
        );
    }
    return tx.inventoryTransfer
      .create({
        data: {
          schoolId: scope.schoolId,
          branchId: source.branchId === destination.branchId ? source.branchId : null,
          itemId: item.id,
          batchId: input.batchId,
          sourceWarehouseId: source.id,
          destinationWarehouseId: destination.id,
          quantityMilli: parseQuantityMilli(input.quantity),
          reason: input.reason,
          idempotencyKey: input.idempotencyKey,
          requestedByUserId: scope.actor.userId,
        },
      })
      .then(async (transfer) => {
        await auditInventory(
          tx,
          scope,
          "INVENTORY_TRANSFER_REQUESTED",
          "InventoryTransfer",
          transfer.id,
        );
        return {
          ...transfer,
          quantity: formatQuantityMilli(transfer.quantityMilli),
          quantityMilli: transfer.quantityMilli.toString(),
        };
      });
  });
}

export async function listInventoryTransfers(
  input: {
    status?: "REQUESTED" | "APPROVED" | "REJECTED" | "DISPATCHED" | "RECEIVED" | "CANCELLED";
    limit?: number;
  } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const transfers = await tx.inventoryTransfer.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
    });
    return transfers.map((transfer) => ({
      ...transfer,
      quantity: formatQuantityMilli(transfer.quantityMilli),
      quantityMilli: transfer.quantityMilli.toString(),
    }));
  });
}

export async function decideInventoryTransfer(transferId: string, rawInput: unknown) {
  const input = inventoryTransferDecisionSchema.parse(rawInput);
  return runOperationsTransaction("inventory.approve_transfers", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "inventory_transfers" WHERE "id" = ${transferId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const transfer = await tx.inventoryTransfer.findFirst({
      where: { id: transferId, schoolId: scope.schoolId },
    });
    if (!transfer)
      throw new OperationsServiceError(
        "Inventory transfer request was not found.",
        404,
        "TRANSFER_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.approve_transfers", transfer.branchId);
    if (transfer.status !== "REQUESTED")
      throw new OperationsServiceError(
        "Only requested transfers can be approved or rejected.",
        409,
        "TRANSFER_NOT_PENDING",
      );
    if (transfer.requestedByUserId === scope.actor.userId)
      throw new OperationsServiceError(
        "A transfer requester cannot approve their own transfer.",
        403,
        "SEPARATION_OF_DUTIES",
      );
    const updated = await tx.inventoryTransfer.update({
      where: { id: transfer.id },
      data: {
        status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
        approvedByUserId: scope.actor.userId,
        approvedAt: new Date(),
        approvalReason: input.reason,
      },
    });
    await auditInventory(
      tx,
      scope,
      `INVENTORY_TRANSFER_${input.decision}D`,
      "InventoryTransfer",
      transfer.id,
      { reason: input.reason },
    );
    return {
      ...updated,
      quantity: formatQuantityMilli(updated.quantityMilli),
      quantityMilli: updated.quantityMilli.toString(),
    };
  });
}

async function lockTransfer(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  transferId: string,
) {
  await tx.$queryRaw`SELECT "id" FROM "inventory_transfers" WHERE "id" = ${transferId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
  const transfer = await tx.inventoryTransfer.findFirst({
    where: { id: transferId, schoolId: scope.schoolId },
  });
  if (!transfer)
    throw new OperationsServiceError(
      "Inventory transfer request was not found.",
      404,
      "TRANSFER_NOT_FOUND",
    );
  return transfer;
}

export async function dispatchInventoryTransfer(transferId: string) {
  return runOperationsTransaction("inventory.transfer", async (tx, scope) => {
    const transfer = await lockTransfer(tx, scope, transferId);
    await assertOperationsBranchAccess(tx, scope, "inventory.transfer", transfer.branchId);
    if (transfer.status !== "APPROVED")
      throw new OperationsServiceError(
        "Only an approved transfer can be dispatched.",
        409,
        "TRANSFER_NOT_APPROVED",
      );
    const movement = await postMovementInTransaction(tx, scope, {
      itemId: transfer.itemId,
      warehouseId: transfer.sourceWarehouseId,
      batchId: transfer.batchId ?? undefined,
      movementType: "TRANSFER_OUT",
      quantityMilli: transfer.quantityMilli,
      unitCode: (
        await tx.inventoryItem.findFirstOrThrow({
          where: { id: transfer.itemId, schoolId: scope.schoolId },
          select: { unitCode: true },
        })
      ).unitCode,
      sourceType: "TRANSFER",
      sourceId: transfer.id,
      transferId: transfer.id,
      idempotencyKey: `TRANSFER_OUT:${transfer.id}`,
      reason: transfer.reason,
    });
    const updated = await tx.inventoryTransfer.update({
      where: { id: transfer.id },
      data: {
        status: "DISPATCHED",
        dispatchedByUserId: scope.actor.userId,
        dispatchedAt: new Date(),
      },
    });
    await auditInventory(
      tx,
      scope,
      "INVENTORY_TRANSFER_DISPATCHED",
      "InventoryTransfer",
      transfer.id,
      { movementId: movement.id },
    );
    return {
      ...updated,
      quantity: formatQuantityMilli(updated.quantityMilli),
      quantityMilli: updated.quantityMilli.toString(),
    };
  });
}

export async function receiveInventoryTransfer(transferId: string) {
  return runOperationsTransaction("inventory.receive", async (tx, scope) => {
    const transfer = await lockTransfer(tx, scope, transferId);
    const destination = await tx.inventoryWarehouse.findFirst({
      where: { id: transfer.destinationWarehouseId, schoolId: scope.schoolId },
      select: { branchId: true },
    });
    if (!destination)
      throw new OperationsServiceError(
        "Destination warehouse was not found.",
        404,
        "WAREHOUSE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.receive", destination.branchId);
    if (transfer.status !== "DISPATCHED")
      throw new OperationsServiceError(
        "Only dispatched stock can be received.",
        409,
        "TRANSFER_NOT_DISPATCHED",
      );
    const item = await tx.inventoryItem.findFirstOrThrow({
      where: { id: transfer.itemId, schoolId: scope.schoolId },
      select: { unitCode: true },
    });
    let destinationBatchId: string | undefined;
    if (transfer.batchId) {
      const sourceBatch = await tx.inventoryBatch.findFirst({
        where: { id: transfer.batchId, schoolId: scope.schoolId },
        select: {
          batchNumber: true,
          manufacturedAt: true,
          expiresAt: true,
          storageRequirements: true,
        },
      });
      if (!sourceBatch)
        throw new OperationsServiceError("Transfer batch was not found.", 404, "BATCH_NOT_FOUND");
      const batch = await tx.inventoryBatch.upsert({
        where: {
          schoolId_itemId_warehouseId_batchNumber: {
            schoolId: scope.schoolId,
            itemId: transfer.itemId,
            warehouseId: transfer.destinationWarehouseId,
            batchNumber: sourceBatch.batchNumber,
          },
        },
        create: {
          schoolId: scope.schoolId,
          branchId: destination.branchId,
          itemId: transfer.itemId,
          warehouseId: transfer.destinationWarehouseId,
          batchNumber: sourceBatch.batchNumber,
          manufacturedAt: sourceBatch.manufacturedAt,
          expiresAt: sourceBatch.expiresAt,
          storageRequirements: sourceBatch.storageRequirements,
        },
        update: {},
        select: { id: true },
      });
      destinationBatchId = batch.id;
    }
    const movement = await postMovementInTransaction(tx, scope, {
      itemId: transfer.itemId,
      warehouseId: transfer.destinationWarehouseId,
      batchId: destinationBatchId,
      movementType: "TRANSFER_IN",
      quantityMilli: transfer.quantityMilli,
      unitCode: item.unitCode,
      sourceType: "TRANSFER",
      sourceId: transfer.id,
      transferId: transfer.id,
      idempotencyKey: `TRANSFER_IN:${transfer.id}`,
      reason: transfer.reason,
    });
    const updated = await tx.inventoryTransfer.update({
      where: { id: transfer.id },
      data: { status: "RECEIVED", receivedByUserId: scope.actor.userId, receivedAt: new Date() },
    });
    await auditInventory(
      tx,
      scope,
      "INVENTORY_TRANSFER_RECEIVED",
      "InventoryTransfer",
      transfer.id,
      { movementId: movement.id },
    );
    return {
      ...updated,
      quantity: formatQuantityMilli(updated.quantityMilli),
      quantityMilli: updated.quantityMilli.toString(),
    };
  });
}

export async function createInventoryIssueRequest(rawInput: unknown) {
  const input = inventoryIssueRequestSchema.parse(rawInput);
  return runOperationsTransaction("inventory.issue", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.inventoryIssueRequest.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "inventory.issue", prior.branchId);
      const priorLines = await tx.inventoryIssueRequestLine.findMany({
        where: { schoolId: scope.schoolId, requestId: prior.id },
        orderBy: [{ itemId: "asc" }, { batchKey: "asc" }],
      });
      const same =
        prior.warehouseId === input.warehouseId &&
        prior.departmentName === input.departmentName &&
        prior.reason === input.reason &&
        priorLines.length === input.lines.length &&
        input.lines.every((line) =>
          priorLines.some(
            (stored) =>
              stored.itemId === line.itemId &&
              stored.batchId === (line.batchId ?? null) &&
              stored.requestedQuantityMilli === parseQuantityMilli(line.quantity),
          ),
        );
      if (!same)
        throw new OperationsServiceError(
          "Idempotency key was used for a different issue request.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return { ...prior, lines: priorLines };
    }
    const warehouse = await tx.inventoryWarehouse.findFirst({
      where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!warehouse)
      throw new OperationsServiceError(
        "Active warehouse was not found.",
        404,
        "WAREHOUSE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.issue", warehouse.branchId);
    const prepared = [] as Array<{
      itemId: string;
      batchId: string | null;
      batchKey: string;
      requestedQuantityMilli: bigint;
    }>;
    for (const line of input.lines) {
      const item = await tx.inventoryItem.findFirst({
        where: { id: line.itemId, schoolId: scope.schoolId, status: "ACTIVE" },
        select: { id: true, branchId: true, batchTracked: true },
      });
      if (!item)
        throw new OperationsServiceError(
          "An issue request item is unavailable.",
          404,
          "ITEM_NOT_FOUND",
        );
      if (item.branchId && warehouse.branchId && item.branchId !== warehouse.branchId)
        throw new OperationsServiceError(
          "Item and warehouse belong to different branches.",
          409,
          "BRANCH_MISMATCH",
        );
      if (item.batchTracked !== Boolean(line.batchId))
        throw new OperationsServiceError(
          item.batchTracked
            ? "Batch-tracked items require a batch."
            : "This item does not accept a batch.",
          400,
          item.batchTracked ? "BATCH_REQUIRED" : "BATCH_NOT_ALLOWED",
        );
      if (line.batchId) {
        const batch = await tx.inventoryBatch.findFirst({
          where: {
            id: line.batchId,
            schoolId: scope.schoolId,
            itemId: item.id,
            warehouseId: warehouse.id,
          },
          select: { id: true, expiresAt: true },
        });
        if (!batch)
          throw new OperationsServiceError(
            "Issue batch is not in the selected warehouse.",
            409,
            "BATCH_MISMATCH",
          );
        if (
          batch.expiresAt &&
          batch.expiresAt < new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)
        )
          throw new OperationsServiceError(
            "Expired stock cannot be requested for issue.",
            409,
            "BATCH_EXPIRED",
          );
      }
      prepared.push({
        itemId: item.id,
        batchId: line.batchId ?? null,
        batchKey: line.batchId ?? "UNTRACKED",
        requestedQuantityMilli: parseQuantityMilli(line.quantity),
      });
    }
    const request = await tx.inventoryIssueRequest.create({
      data: {
        schoolId: scope.schoolId,
        branchId: warehouse.branchId,
        warehouseId: warehouse.id,
        departmentName: input.departmentName,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        requestedByUserId: scope.actor.userId,
      },
    });
    const lines = await Promise.all(
      prepared.map((line) =>
        tx.inventoryIssueRequestLine.create({
          data: {
            schoolId: scope.schoolId,
            branchId: warehouse.branchId,
            requestId: request.id,
            itemId: line.itemId,
            batchId: line.batchId,
            batchKey: line.batchKey,
            requestedQuantityMilli: line.requestedQuantityMilli,
          },
        }),
      ),
    );
    await auditInventory(
      tx,
      scope,
      "INVENTORY_ISSUE_REQUESTED",
      "InventoryIssueRequest",
      request.id,
      { lineCount: lines.length },
    );
    return {
      ...request,
      lines: lines.map((line) => ({
        ...line,
        requestedQuantity: formatQuantityMilli(line.requestedQuantityMilli),
        requestedQuantityMilli: line.requestedQuantityMilli.toString(),
      })),
    };
  });
}

export async function listInventoryIssueRequests(
  input: {
    status?: "REQUESTED" | "APPROVED" | "REJECTED" | "PARTIALLY_ISSUED" | "ISSUED" | "CANCELLED";
    limit?: number;
  } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const requests = await tx.inventoryIssueRequest.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
    });
    const lines = requests.length
      ? await tx.inventoryIssueRequestLine.findMany({
          where: {
            schoolId: scope.schoolId,
            requestId: { in: requests.map((request) => request.id) },
          },
          orderBy: [{ createdAt: "asc" }],
        })
      : [];
    return requests.map((request) => ({
      ...request,
      lines: lines
        .filter((line) => line.requestId === request.id)
        .map((line) => ({
          ...line,
          requestedQuantity: formatQuantityMilli(line.requestedQuantityMilli),
          requestedQuantityMilli: line.requestedQuantityMilli.toString(),
          approvedQuantity:
            line.approvedQuantityMilli === null
              ? null
              : formatQuantityMilli(line.approvedQuantityMilli),
          approvedQuantityMilli: line.approvedQuantityMilli?.toString() ?? null,
          issuedQuantity: formatQuantityMilli(line.issuedQuantityMilli),
          issuedQuantityMilli: line.issuedQuantityMilli.toString(),
        })),
    }));
  });
}

export async function decideInventoryIssueRequest(requestId: string, rawInput: unknown) {
  const input = inventoryIssueDecisionSchema.parse(rawInput);
  return runOperationsTransaction("inventory.approve_issues", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "inventory_issue_requests" WHERE "id" = ${requestId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const request = await tx.inventoryIssueRequest.findFirst({
      where: { id: requestId, schoolId: scope.schoolId },
    });
    if (!request)
      throw new OperationsServiceError(
        "Issue request was not found.",
        404,
        "ISSUE_REQUEST_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.approve_issues", request.branchId);
    if (request.status !== "REQUESTED")
      throw new OperationsServiceError(
        "Only pending issue requests can be decided.",
        409,
        "ISSUE_REQUEST_NOT_PENDING",
      );
    if (request.requestedByUserId === scope.actor.userId)
      throw new OperationsServiceError(
        "A requester cannot approve their own stock request.",
        403,
        "SEPARATION_OF_DUTIES",
      );
    const lines = await tx.inventoryIssueRequestLine.findMany({
      where: { schoolId: scope.schoolId, requestId: request.id },
      orderBy: [{ itemId: "asc" }, { batchKey: "asc" }],
    });
    if (input.decision === "REJECT") {
      const updated = await tx.inventoryIssueRequest.update({
        where: { id: request.id },
        data: {
          status: "REJECTED",
          approvedByUserId: scope.actor.userId,
          approvedAt: new Date(),
          approvalReason: input.reason,
        },
      });
      await auditInventory(
        tx,
        scope,
        "INVENTORY_ISSUE_REJECTED",
        "InventoryIssueRequest",
        request.id,
        { reason: input.reason },
      );
      return { ...updated, lines };
    }
    const submitted = input.lines!;
    if (
      submitted.length !== lines.length ||
      new Set(submitted.map((line) => line.lineId)).size !== lines.length ||
      lines.some((line) => !submitted.some((entry) => entry.lineId === line.id))
    )
      throw new OperationsServiceError(
        "Provide one approved quantity for every requested line.",
        400,
        "ISSUE_LINES_INCOMPLETE",
      );
    for (const line of lines) {
      const approved = parseQuantityMilli(
        submitted.find((entry) => entry.lineId === line.id)!.approvedQuantity,
      );
      if (approved > line.requestedQuantityMilli)
        throw new OperationsServiceError(
          "Approved quantity cannot exceed requested quantity.",
          400,
          "APPROVAL_EXCEEDS_REQUEST",
        );
      if (approved === 0n) continue;
      const balance = await tx.inventoryBalance.upsert({
        where: {
          schoolId_itemId_warehouseId_batchKey: {
            schoolId: scope.schoolId,
            itemId: line.itemId,
            warehouseId: request.warehouseId,
            batchKey: line.batchKey,
          },
        },
        create: {
          schoolId: scope.schoolId,
          branchId: request.branchId,
          itemId: line.itemId,
          warehouseId: request.warehouseId,
          batchId: line.batchId,
          batchKey: line.batchKey,
          quantityMilli: 0n,
        },
        update: {},
        select: { id: true },
      });
      await tx.$queryRaw`SELECT "id" FROM "inventory_balances" WHERE "id" = ${balance.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const current = await tx.inventoryBalance.findFirstOrThrow({
        where: { id: balance.id, schoolId: scope.schoolId },
        select: { quantityMilli: true },
      });
      const ledger = await tx.$queryRaw<
        Array<{ quantity: bigint }>
      >`SELECT COALESCE(SUM("quantity_milli"), 0)::bigint AS "quantity" FROM "inventory_movements" WHERE "school_id" = ${scope.schoolId}::uuid AND "item_id" = ${line.itemId}::uuid AND "warehouse_id" = ${request.warehouseId}::uuid AND "batch_id" IS NOT DISTINCT FROM ${line.batchId}::uuid`;
      if ((ledger[0]?.quantity ?? 0n) !== current.quantityMilli)
        throw new OperationsServiceError(
          "Stock balance differs from its ledger; reconcile before approving this request.",
          409,
          "STOCK_BALANCE_DRIFT",
        );
      const reserved = await tx.inventoryReservation.aggregate({
        where: {
          schoolId: scope.schoolId,
          itemId: line.itemId,
          warehouseId: request.warehouseId,
          batchId: line.batchId,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        _sum: { quantityMilli: true },
      });
      if (approved > current.quantityMilli - (reserved._sum.quantityMilli ?? 0n))
        throw new OperationsServiceError(
          "Approved quantity exceeds currently available stock.",
          409,
          "INSUFFICIENT_STOCK",
          { itemId: line.itemId },
        );
      await tx.inventoryReservation.create({
        data: {
          schoolId: scope.schoolId,
          branchId: request.branchId,
          itemId: line.itemId,
          warehouseId: request.warehouseId,
          batchId: line.batchId,
          quantityMilli: approved,
          sourceType: "ISSUE_REQUEST",
          sourceId: request.id,
          idempotencyKey: `ISSUE_RESERVE:${request.id}:${line.id}`,
          createdByUserId: scope.actor.userId,
        },
      });
      await tx.inventoryIssueRequestLine.update({
        where: { id: line.id },
        data: { approvedQuantityMilli: approved },
      });
    }
    const updated = await tx.inventoryIssueRequest.update({
      where: { id: request.id },
      data: {
        status: "APPROVED",
        approvedByUserId: scope.actor.userId,
        approvedAt: new Date(),
        approvalReason: input.reason,
      },
    });
    await auditInventory(
      tx,
      scope,
      "INVENTORY_ISSUE_APPROVED",
      "InventoryIssueRequest",
      request.id,
      { reason: input.reason },
    );
    return {
      ...updated,
      lines: await tx.inventoryIssueRequestLine.findMany({
        where: { schoolId: scope.schoolId, requestId: request.id },
      }),
    };
  });
}

export async function postInventoryIssueLine(requestId: string, lineId: string, rawInput: unknown) {
  const input = inventoryIssueLinePostSchema.parse(rawInput);
  return runOperationsTransaction("inventory.issue", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.inventoryMovement.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      const priorRequest = await tx.inventoryIssueRequest.findFirst({
        where: { id: requestId, schoolId: scope.schoolId },
      });
      const priorLine = await tx.inventoryIssueRequestLine.findFirst({
        where: { id: lineId, schoolId: scope.schoolId, requestId },
      });
      if (!priorRequest || !priorLine)
        throw new OperationsServiceError(
          "Issue request line was not found.",
          404,
          "ISSUE_LINE_NOT_FOUND",
        );
      await assertOperationsBranchAccess(tx, scope, "inventory.issue", priorRequest.branchId);
      const priorWarehouse = await tx.inventoryWarehouse.findFirst({
        where: { id: prior.warehouseId, schoolId: scope.schoolId },
        select: { branchId: true },
      });
      if (!priorWarehouse)
        throw new OperationsServiceError("Warehouse is unavailable.", 404, "WAREHOUSE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "inventory.issue", priorWarehouse.branchId);
      if (
        prior.sourceType !== "ISSUE_REQUEST" ||
        prior.sourceId !== requestId ||
        prior.itemId !== priorLine.itemId ||
        prior.batchId !== priorLine.batchId ||
        prior.movementType !== "STOCK_ISSUE" ||
        prior.quantityMilli !== parseQuantityMilli(input.quantity)
      )
        throw new OperationsServiceError(
          "Idempotency key was used for a different issue movement.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return serializeMovement(prior);
    }
    await tx.$queryRaw`SELECT "id" FROM "inventory_issue_requests" WHERE "id" = ${requestId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const request = await tx.inventoryIssueRequest.findFirst({
      where: { id: requestId, schoolId: scope.schoolId },
    });
    const line = await tx.inventoryIssueRequestLine.findFirst({
      where: { id: lineId, schoolId: scope.schoolId, requestId },
    });
    if (!request || !line)
      throw new OperationsServiceError(
        "Issue request line was not found.",
        404,
        "ISSUE_LINE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.issue", request.branchId);
    if (
      !["APPROVED", "PARTIALLY_ISSUED"].includes(request.status) ||
      line.approvedQuantityMilli === null
    )
      throw new OperationsServiceError(
        "Only approved requests can be fulfilled.",
        409,
        "ISSUE_NOT_APPROVED",
      );
    const quantityMilli = parseQuantityMilli(input.quantity);
    const remaining = line.approvedQuantityMilli - line.issuedQuantityMilli;
    if (quantityMilli > remaining)
      throw new OperationsServiceError(
        "Issue exceeds this line's approved remaining quantity.",
        409,
        "ISSUE_EXCEEDS_APPROVAL",
      );
    const reservation = await tx.inventoryReservation.findUnique({
      where: {
        schoolId_idempotencyKey: {
          schoolId: scope.schoolId,
          idempotencyKey: `ISSUE_RESERVE:${request.id}:${line.id}`,
        },
      },
    });
    if (
      !reservation ||
      reservation.status !== "ACTIVE" ||
      reservation.quantityMilli < quantityMilli
    )
      throw new OperationsServiceError(
        "Approved stock reservation is unavailable.",
        409,
        "RESERVATION_NOT_AVAILABLE",
      );
    const nextReserved = reservation.quantityMilli - quantityMilli;
    await tx.inventoryReservation.update({
      where: { id: reservation.id },
      data: { quantityMilli: nextReserved, status: nextReserved === 0n ? "CONSUMED" : "ACTIVE" },
    });
    const movement = await postMovementInTransaction(tx, scope, {
      itemId: line.itemId,
      warehouseId: request.warehouseId,
      batchId: line.batchId ?? undefined,
      movementType: "STOCK_ISSUE",
      quantityMilli,
      unitCode: (
        await tx.inventoryItem.findFirstOrThrow({
          where: { id: line.itemId, schoolId: scope.schoolId },
          select: { unitCode: true },
        })
      ).unitCode,
      sourceType: "ISSUE_REQUEST",
      sourceId: request.id,
      idempotencyKey: input.idempotencyKey,
      reason: request.reason,
    });
    const issuedQuantityMilli = line.issuedQuantityMilli + quantityMilli;
    await tx.inventoryIssueRequestLine.update({
      where: { id: line.id },
      data: { issuedQuantityMilli },
    });
    const allLines = await tx.inventoryIssueRequestLine.findMany({
      where: { schoolId: scope.schoolId, requestId: request.id },
    });
    const status = allLines.every(
      (candidate) =>
        (candidate.id === line.id ? issuedQuantityMilli : candidate.issuedQuantityMilli) >=
        (candidate.approvedQuantityMilli ?? 0n),
    )
      ? "ISSUED"
      : "PARTIALLY_ISSUED";
    await tx.inventoryIssueRequest.update({ where: { id: request.id }, data: { status } });
    await auditInventory(tx, scope, "INVENTORY_STOCK_ISSUED", "InventoryMovement", movement.id, {
      requestId: request.id,
      lineId: line.id,
    });
    return movement;
  });
}

export async function createInventoryStocktake(rawInput: unknown) {
  const input = inventoryStocktakeSchema.parse(rawInput);
  return runOperationsTransaction("inventory.stocktake", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.inventoryStocktake.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "inventory.stocktake", prior.branchId);
      if (prior.warehouseId !== input.warehouseId || prior.reference !== input.reference)
        throw new OperationsServiceError(
          "Idempotency key was used for a different stocktake.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return {
        ...prior,
        items: await tx.inventoryStocktakeItem.findMany({
          where: { schoolId: scope.schoolId, stocktakeId: prior.id },
        }),
      };
    }
    const warehouse = await tx.inventoryWarehouse.findFirst({
      where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!warehouse)
      throw new OperationsServiceError(
        "Active warehouse was not found.",
        404,
        "WAREHOUSE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "inventory.stocktake", warehouse.branchId);
    await tx.$queryRaw`SELECT "id" FROM "inventory_warehouses" WHERE "id" = ${warehouse.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const balances = await tx.inventoryBalance.findMany({
      where: { schoolId: scope.schoolId, warehouseId: warehouse.id },
      orderBy: [{ itemId: "asc" }, { batchKey: "asc" }],
    });
    for (const balance of balances)
      await tx.$queryRaw`SELECT "id" FROM "inventory_balances" WHERE "id" = ${balance.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const lockedBalances = balances.length
      ? await tx.inventoryBalance.findMany({
          where: { schoolId: scope.schoolId, id: { in: balances.map((balance) => balance.id) } },
          orderBy: [{ itemId: "asc" }, { batchKey: "asc" }],
        })
      : [];
    const take = await tx.inventoryStocktake.create({
      data: {
        schoolId: scope.schoolId,
        branchId: warehouse.branchId,
        warehouseId: warehouse.id,
        reference: input.reference,
        idempotencyKey: input.idempotencyKey,
        createdByUserId: scope.actor.userId,
        status: "IN_PROGRESS",
      },
    });
    const items = await Promise.all(
      lockedBalances.map((balance) =>
        tx.inventoryStocktakeItem.create({
          data: {
            schoolId: scope.schoolId,
            branchId: warehouse.branchId,
            stocktakeId: take.id,
            itemId: balance.itemId,
            batchId: balance.batchId,
            batchKey: balance.batchKey,
            systemQuantityMilli: balance.quantityMilli,
          },
        }),
      ),
    );
    await auditInventory(tx, scope, "INVENTORY_STOCKTAKE_STARTED", "InventoryStocktake", take.id, {
      lineCount: items.length,
    });
    return { ...take, items };
  });
}

export async function listInventoryStocktakes(
  input: {
    status?: "DRAFT" | "IN_PROGRESS" | "SUBMITTED" | "APPROVED" | "CANCELLED";
    limit?: number;
  } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const stocktakes = await tx.inventoryStocktake.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ startedAt: "desc" }],
      take: limit,
    });
    const items = stocktakes.length
      ? await tx.inventoryStocktakeItem.findMany({
          where: {
            schoolId: scope.schoolId,
            stocktakeId: { in: stocktakes.map((take) => take.id) },
          },
          orderBy: [{ itemId: "asc" }],
        })
      : [];
    return stocktakes.map((take) => ({
      ...take,
      items: items
        .filter((item) => item.stocktakeId === take.id)
        .map((item) => ({
          ...item,
          systemQuantity: formatQuantityMilli(item.systemQuantityMilli),
          systemQuantityMilli: item.systemQuantityMilli.toString(),
          countedQuantity:
            item.countedQuantityMilli === null
              ? null
              : formatQuantityMilli(item.countedQuantityMilli),
          countedQuantityMilli: item.countedQuantityMilli?.toString() ?? null,
        })),
    }));
  });
}

export async function listExpiringInventoryBatches(input: { days?: number; limit?: number } = {}) {
  const requestedDays = Number.isSafeInteger(input.days) ? input.days! : 30;
  const requestedLimit = Number.isSafeInteger(input.limit) ? input.limit! : 50;
  const days = Math.min(Math.max(requestedDays, 1), 180);
  const limit = Math.min(Math.max(requestedLimit, 1), 100);
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const until = new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
  return runOperationsTransaction("inventory.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "inventory.view");
    const batches = await tx.inventoryBatch.findMany({
      where: {
        schoolId: scope.schoolId,
        expiresAt: { gte: today, lte: until },
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
      },
      orderBy: [{ expiresAt: "asc" }, { batchNumber: "asc" }],
      take: limit,
      select: { id: true, itemId: true, warehouseId: true, batchNumber: true, expiresAt: true },
    });
    const [items, warehouses, balances] = await Promise.all([
      batches.length
        ? tx.inventoryItem.findMany({
            where: { schoolId: scope.schoolId, id: { in: batches.map((batch) => batch.itemId) } },
            select: { id: true, sku: true, name: true, unitCode: true },
          })
        : Promise.resolve([]),
      batches.length
        ? tx.inventoryWarehouse.findMany({
            where: {
              schoolId: scope.schoolId,
              id: { in: batches.map((batch) => batch.warehouseId) },
            },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      batches.length
        ? tx.inventoryBalance.findMany({
            where: { schoolId: scope.schoolId, batchId: { in: batches.map((batch) => batch.id) } },
            select: { batchId: true, quantityMilli: true },
          })
        : Promise.resolve([]),
    ]);
    return batches.map((batch) => ({
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      expiresAt: batch.expiresAt?.toISOString().slice(0, 10) ?? null,
      item: items.find((item) => item.id === batch.itemId) ?? null,
      warehouse: warehouses.find((warehouse) => warehouse.id === batch.warehouseId) ?? null,
      onHand: formatQuantityMilli(
        balances
          .filter((balance) => balance.batchId === batch.id)
          .reduce((sum, balance) => sum + balance.quantityMilli, 0n),
      ),
    }));
  });
}

export async function countInventoryStocktakeItem(
  stocktakeId: string,
  itemId: string,
  rawInput: unknown,
) {
  const input = inventoryStocktakeCountSchema.parse(rawInput);
  return runOperationsTransaction("inventory.stocktake", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "inventory_stocktakes" WHERE "id" = ${stocktakeId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const take = await tx.inventoryStocktake.findFirst({
      where: { id: stocktakeId, schoolId: scope.schoolId },
    });
    if (!take)
      throw new OperationsServiceError("Stocktake was not found.", 404, "STOCKTAKE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "inventory.stocktake", take.branchId);
    if (take.status !== "IN_PROGRESS")
      throw new OperationsServiceError(
        "Only an in-progress stocktake can be counted.",
        409,
        "STOCKTAKE_NOT_OPEN",
      );
    const item = await tx.inventoryStocktakeItem.findFirst({
      where: { id: itemId, schoolId: scope.schoolId, stocktakeId },
    });
    if (!item)
      throw new OperationsServiceError(
        "Stocktake line was not found.",
        404,
        "STOCKTAKE_LINE_NOT_FOUND",
      );
    const counted = parseQuantityMilli(input.countedQuantity);
    return tx.inventoryStocktakeItem
      .update({
        where: { id: item.id },
        data: {
          countedQuantityMilli: counted,
          reason: input.reason,
          countedByUserId: scope.actor.userId,
          countedAt: new Date(),
        },
      })
      .then((updated) => ({
        ...updated,
        countedQuantity: formatQuantityMilli(counted),
        countedQuantityMilli: counted.toString(),
      }));
  });
}

export async function decideInventoryStocktake(stocktakeId: string, rawInput: unknown) {
  const input = inventoryStocktakeDecisionSchema.parse(rawInput);
  return runOperationsTransaction("inventory.stocktake", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "inventory_stocktakes" WHERE "id" = ${stocktakeId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const take = await tx.inventoryStocktake.findFirst({
      where: { id: stocktakeId, schoolId: scope.schoolId },
    });
    if (!take)
      throw new OperationsServiceError("Stocktake was not found.", 404, "STOCKTAKE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "inventory.stocktake", take.branchId);
    const lines = await tx.inventoryStocktakeItem.findMany({
      where: { schoolId: scope.schoolId, stocktakeId },
      orderBy: [{ itemId: "asc" }, { batchKey: "asc" }],
    });
    if (input.decision === "SUBMIT") {
      if (take.status !== "IN_PROGRESS" || lines.some((line) => line.countedQuantityMilli === null))
        throw new OperationsServiceError(
          "Count every listed stock line before submitting the stocktake.",
          409,
          "STOCKTAKE_COUNTS_INCOMPLETE",
        );
      const updated = await tx.inventoryStocktake.update({
        where: { id: take.id },
        data: { status: "SUBMITTED", submittedAt: new Date() },
      });
      await auditInventory(
        tx,
        scope,
        "INVENTORY_STOCKTAKE_SUBMITTED",
        "InventoryStocktake",
        take.id,
      );
      return updated;
    }
    if (take.status !== "SUBMITTED")
      throw new OperationsServiceError(
        "Only submitted stocktakes can be approved.",
        409,
        "STOCKTAKE_NOT_SUBMITTED",
      );
    if (
      take.createdByUserId === scope.actor.userId ||
      lines.some((line) => line.countedByUserId === scope.actor.userId)
    )
      throw new OperationsServiceError(
        "A stocktake counter cannot approve their own count.",
        403,
        "SEPARATION_OF_DUTIES",
      );
    await tx.$queryRaw`SELECT "id" FROM "inventory_warehouses" WHERE "id" = ${take.warehouseId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const currentBalances = await tx.inventoryBalance.findMany({
      where: { schoolId: scope.schoolId, warehouseId: take.warehouseId },
      select: { itemId: true, batchKey: true },
    });
    const snapshotKeys = new Set(lines.map((line) => `${line.itemId}:${line.batchKey}`));
    if (
      currentBalances.length !== lines.length ||
      currentBalances.some((balance) => !snapshotKeys.has(`${balance.itemId}:${balance.batchKey}`))
    )
      throw new OperationsServiceError(
        "Stock changed after this count began; recount before approval.",
        409,
        "STOCKTAKE_STALE",
      );
    for (const line of lines) {
      const existingBalance = await tx.inventoryBalance.findUnique({
        where: {
          schoolId_itemId_warehouseId_batchKey: {
            schoolId: scope.schoolId,
            itemId: line.itemId,
            warehouseId: take.warehouseId,
            batchKey: line.batchKey,
          },
        },
        select: { id: true },
      });
      if (existingBalance)
        await tx.$queryRaw`SELECT "id" FROM "inventory_balances" WHERE "id" = ${existingBalance.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const balance = await tx.inventoryBalance.findUnique({
        where: {
          schoolId_itemId_warehouseId_batchKey: {
            schoolId: scope.schoolId,
            itemId: line.itemId,
            warehouseId: take.warehouseId,
            batchKey: line.batchKey,
          },
        },
        select: { id: true, quantityMilli: true },
      });
      if (!balance || balance.quantityMilli !== line.systemQuantityMilli)
        throw new OperationsServiceError(
          "Stock changed after this count began; recount before approval.",
          409,
          "STOCKTAKE_STALE",
          { lineId: line.id },
        );
      const ledger = await tx.$queryRaw<
        Array<{ quantity: bigint }>
      >`SELECT COALESCE(SUM("quantity_milli"), 0)::bigint AS "quantity" FROM "inventory_movements" WHERE "school_id" = ${scope.schoolId}::uuid AND "item_id" = ${line.itemId}::uuid AND "warehouse_id" = ${take.warehouseId}::uuid AND "batch_id" IS NOT DISTINCT FROM ${line.batchId}::uuid`;
      if ((ledger[0]?.quantity ?? 0n) !== line.systemQuantityMilli)
        throw new OperationsServiceError(
          "Stock ledger and balance differ; reconcile before stocktake approval.",
          409,
          "STOCK_BALANCE_DRIFT",
          { lineId: line.id },
        );
      const delta = line.countedQuantityMilli! - line.systemQuantityMilli;
      if (delta === 0n) continue;
      const item = await tx.inventoryItem.findFirstOrThrow({
        where: { id: line.itemId, schoolId: scope.schoolId },
        select: { unitCode: true },
      });
      await postMovementInTransaction(tx, scope, {
        itemId: line.itemId,
        warehouseId: take.warehouseId,
        batchId: line.batchId ?? undefined,
        movementType: delta > 0n ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
        quantityMilli: delta > 0n ? delta : -delta,
        unitCode: item.unitCode,
        sourceType: "STOCKTAKE",
        sourceId: take.id,
        idempotencyKey: `STOCKTAKE:${take.id}:${line.id}`,
        reason: line.reason || input.reason!,
      });
    }
    const updated = await tx.inventoryStocktake.update({
      where: { id: take.id },
      data: {
        status: "APPROVED",
        approvedByUserId: scope.actor.userId,
        approvedAt: new Date(),
        reason: input.reason,
      },
    });
    await auditInventory(tx, scope, "INVENTORY_STOCKTAKE_APPROVED", "InventoryStocktake", take.id, {
      adjustmentLines: lines.filter(
        (line) => line.countedQuantityMilli !== line.systemQuantityMilli,
      ).length,
    });
    const owner = await tx.user.findUnique({
      where: { id: take.createdByUserId },
      select: { email: true, status: true },
    });
    if (owner?.status === "ACTIVE") {
      await enqueueCommunicationOutboxEventInTx(tx, {
        schoolId: scope.schoolId,
        branchId: take.branchId,
        aggregateType: "InventoryStocktake",
        aggregateId: take.id,
        eventName: "inventory.stocktake.approved",
        idempotencyKey: `inventory:stocktake:${take.id}:approved`,
        payload: {
          channel: "IN_APP",
          recipientAddress: owner.email,
          recipientUserId: take.createdByUserId,
          stocktake_reference: take.reference,
        },
      });
    }
    return updated;
  });
}
