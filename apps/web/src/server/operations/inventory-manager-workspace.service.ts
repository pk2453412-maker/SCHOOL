import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  calculateAvailableStockMilli,
  calculateReturnQuantities,
  calculateSuggestedReplenishmentMilli,
  formatQuantityMilli,
  inventoryManagerRecordPermissions,
  inventoryWorkspaceRecordCreateSchema,
  inventoryWorkspaceTransitionSchema,
  itemReturnSchema,
  parseQuantityMilli,
  storageLocationCreateSchema,
  vendorRegistrationSchema,
} from "@arclivo/operations/inventory";
import { writeAuditEvent } from "@arclivo/database/audit";
import { postMovementInTransaction } from "./inventory.service";
import {
  OperationsServiceError,
  assertOperationsBranchAccess,
  lockOperationsIdempotencyKey,
  runOperationsTransaction,
} from "./operations-auth";

const workspaceMutationSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("CREATE_RECORD"), record: inventoryWorkspaceRecordCreateSchema }).strict(),
  z.object({ operation: z.literal("TRANSITION_RECORD"), transition: inventoryWorkspaceTransitionSchema }).strict(),
  z
    .object({
      operation: z.literal("CREATE_CATEGORY"),
      code: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(120),
      parentId: z.string().uuid().optional().nullable(),
    })
    .strict(),
  z.object({ operation: z.literal("CREATE_STORAGE_LOCATION"), location: storageLocationCreateSchema }).strict(),
  z.object({ operation: z.literal("CREATE_VENDOR"), vendor: vendorRegistrationSchema }).strict(),
  z.object({ operation: z.literal("RECORD_ITEM_RETURN"), itemReturn: itemReturnSchema }).strict(),
]);

export async function getInventoryManagerWorkspace(filters?: { warehouseId?: string; kind?: string }) {
  return runOperationsTransaction(
    "inventory.view",
    async (tx, scope) => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
      const thirtyDaysLater = new Date(todayDate.getTime() + 30 * 86_400_000);
      const whId = filters?.warehouseId || undefined;
      const branchScopeWhere = scope.branchId
        ? { OR: [{ branchId: scope.branchId }, { branchId: null }] }
        : {};

      const [
        categories,
        items,
        warehouses,
        storageLocations,
        balances,
        reservations,
        movements,
        transfers,
        issueRequests,
        stocktakes,
        reorderRules,
        batches,
        vendors,
        requisitions,
        orders,
        receipts,
        returns,
        assets,
        assignments,
        workOrders,
        records,
        employee,
      ] = await Promise.all([
        tx.inventoryCategory.findMany({ where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchScopeWhere }, orderBy: { name: "asc" }, take: 100 }),
        tx.inventoryItem.findMany({ where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchScopeWhere }, orderBy: { name: "asc" }, take: 200 }),
        tx.inventoryWarehouse.findMany({ where: { schoolId: scope.schoolId, isActive: true, ...branchScopeWhere }, orderBy: { name: "asc" }, take: 60 }),
        tx.inventoryStorageLocation.findMany({
          where: { schoolId: scope.schoolId, isActive: true, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          orderBy: { code: "asc" },
          take: 120,
        }),
        tx.inventoryBalance.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          take: 300,
        }),
        tx.inventoryReservation.findMany({
          where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          take: 200,
        }),
        tx.inventoryMovement.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          orderBy: { occurredAt: "desc" },
          take: 100,
        }),
        tx.inventoryTransfer.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(whId ? { OR: [{ sourceWarehouseId: whId }, { destinationWarehouseId: whId }] } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.inventoryIssueRequest.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.inventoryStocktake.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          orderBy: { startedAt: "desc" },
          take: 30,
        }),
        tx.inventoryReorderRule.findMany({
          where: { schoolId: scope.schoolId, isActive: true, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          take: 100,
        }),
        tx.inventoryBatch.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere, ...(whId ? { warehouseId: whId } : {}) },
          orderBy: { expiresAt: "asc" },
          take: 100,
        }),
        tx.vendor.findMany({
          where: { schoolId: scope.schoolId, status: "ACTIVE" },
          select: {
            id: true,
            vendorCode: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            taxRegistration: true,
            paymentTermsDays: true,
            status: true,
            createdAt: true,
          },
          orderBy: { name: "asc" },
          take: 100,
        }),
        tx.purchaseRequisition.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere },
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
        tx.purchaseOrder.findMany({
          where: { schoolId: scope.schoolId, ...branchScopeWhere },
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
        tx.goodsReceipt.findMany({ where: { schoolId: scope.schoolId, ...branchScopeWhere }, orderBy: { receivedAt: "desc" }, take: 40 }),
        tx.purchaseReturn.findMany({ where: { schoolId: scope.schoolId, ...branchScopeWhere }, orderBy: { createdAt: "desc" }, take: 30 }),
        tx.schoolAsset.findMany({ where: { schoolId: scope.schoolId, ...branchScopeWhere }, orderBy: { name: "asc" }, take: 150 }),
        tx.assetAssignment.findMany({ where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchScopeWhere }, orderBy: { assignedAt: "desc" }, take: 100 }),
        tx.assetWorkOrder.findMany({ where: { schoolId: scope.schoolId, ...branchScopeWhere }, orderBy: { createdAt: "desc" }, take: 50 }),
        tx.inventoryManagerRecord.findMany({
          where: {
            schoolId: scope.schoolId,
            ...branchScopeWhere,
            ...(whId ? { OR: [{ warehouseId: whId }, { warehouseId: null }] } : {}),
            ...(filters?.kind ? { kind: filters.kind } : {}),
          },
          include: { events: { orderBy: { createdAt: "desc" }, take: 4 } },
          orderBy: { createdAt: "desc" },
          take: 120,
        }),
        tx.employeeAccountLink.findFirst({
          where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE" },
          include: { employee: { select: { id: true, employeeCode: true, displayName: true, status: true } } },
        }),
      ]);

      const activeWarehouseId = filters?.warehouseId ?? warehouses[0]?.id ?? null;

      // Aggregate per-item stock availability
      const reservedByItem = new Map<string, bigint>();
      for (const r of reservations) {
        reservedByItem.set(r.itemId, (reservedByItem.get(r.itemId) ?? 0n) + r.quantityMilli);
      }
      const onHandByItem = new Map<string, bigint>();
      for (const b of balances) {
        onHandByItem.set(b.itemId, (onHandByItem.get(b.itemId) ?? 0n) + b.quantityMilli);
      }

      let totalAvailableMilli = 0n;
      let totalReservedMilli = 0n;
      let lowStockCount = 0;
      let outOfStockCount = 0;

      const lowStockAlerts: Array<{ itemId: string; itemName: string; sku: string; available: string; reorderLevel: string; status: "LOW_STOCK" | "OUT_OF_STOCK" }> = [];
      for (const it of items) {
        const physical = onHandByItem.get(it.id) ?? 0n;
        const reserved = reservedByItem.get(it.id) ?? 0n;
        const avail = calculateAvailableStockMilli({ physicalOnHandMilli: physical, reservedMilli: reserved });
        totalAvailableMilli += avail.availableMilli;
        totalReservedMilli += reserved;

        if (avail.availableMilli <= 0n) {
          outOfStockCount += 1;
          lowStockAlerts.push({
            itemId: it.id,
            itemName: it.name,
            sku: it.sku,
            available: avail.availableFormatted,
            reorderLevel: formatQuantityMilli(it.reorderLevelMilli),
            status: "OUT_OF_STOCK",
          });
        } else if (avail.availableMilli <= it.reorderLevelMilli && it.reorderLevelMilli > 0n) {
          lowStockCount += 1;
          lowStockAlerts.push({
            itemId: it.id,
            itemName: it.name,
            sku: it.sku,
            available: avail.availableFormatted,
            reorderLevel: formatQuantityMilli(it.reorderLevelMilli),
            status: "LOW_STOCK",
          });
        }
      }

      const expiringBatches = batches.filter((b) => b.expiresAt && b.expiresAt <= thirtyDaysLater);
      const expiredBatches = batches.filter((b) => b.expiresAt && b.expiresAt < todayDate);

      const alerts: Array<{ id: string; category: string; severity: "INFO" | "WARNING" | "URGENT"; title: string; detail: string; targetRoute: string }> = [];
      if (outOfStockCount > 0) {
        alerts.push({
          id: "alert-oos",
          category: "OUT_OF_STOCK",
          severity: "URGENT",
          title: `${outOfStockCount} item(s) out of stock`,
          detail: "Immediate replenishment or requisition required.",
          targetRoute: "/(roles)/inventory-low-stock",
        });
      }
      if (lowStockCount > 0) {
        alerts.push({
          id: "alert-low",
          category: "LOW_STOCK",
          severity: "WARNING",
          title: `${lowStockCount} item(s) below reorder threshold`,
          detail: "Review suggested reorder quantities.",
          targetRoute: "/(roles)/inventory-low-stock",
        });
      }
      if (expiredBatches.length > 0 || expiringBatches.length > 0) {
        alerts.push({
          id: "alert-expiry",
          category: "EXPIRY",
          severity: expiredBatches.length > 0 ? "URGENT" : "WARNING",
          title: `${expiredBatches.length} expired + ${expiringBatches.length} expiring batch(es)`,
          detail: "Quarantine expired stock before issue.",
          targetRoute: "/(roles)/inventory-expiry",
        });
      }
      const pendingIssuesCount = issueRequests.filter((r) => r.status === "REQUESTED").length;
      const pendingTransfersCount = transfers.filter((t) => ["REQUESTED", "APPROVED", "DISPATCHED"].includes(t.status)).length;
      const pendingPOsCount = orders.filter((o) => ["ISSUED", "PARTIALLY_RECEIVED"].includes(o.status)).length;
      if (pendingIssuesCount > 0) {
        alerts.push({
          id: "alert-issues",
          category: "PENDING_REQUESTS",
          severity: "INFO",
          title: `${pendingIssuesCount} pending department issue request(s)`,
          detail: "Review department availability and reserve stock.",
          targetRoute: "/(roles)/inventory-requests",
        });
      }

      const todayMovements = movements.filter((m) => m.occurredAt.toISOString().slice(0, 10) === todayStr);
      const assetValuationMinor = assets.reduce((sum, a) => sum + (a.acquisitionCostMinor ?? 0n), 0n);
      const [issueRequestLines, stocktakeItems, requisitionLines, orderLines] = await Promise.all([
        issueRequests.length
          ? tx.inventoryIssueRequestLine.findMany({
              where: { schoolId: scope.schoolId, requestId: { in: issueRequests.map((r) => r.id) } },
            })
          : Promise.resolve([]),
        stocktakes.length
          ? tx.inventoryStocktakeItem.findMany({
              where: { schoolId: scope.schoolId, stocktakeId: { in: stocktakes.map((s) => s.id) } },
            })
          : Promise.resolve([]),
        requisitions.length
          ? tx.purchaseRequisitionLine.findMany({
              where: { schoolId: scope.schoolId, requisitionId: { in: requisitions.map((r) => r.id) } },
            })
          : Promise.resolve([]),
        orders.length
          ? tx.purchaseOrderLine.findMany({
              where: { schoolId: scope.schoolId, orderId: { in: orders.map((order) => order.id) } },
              select: {
                id: true,
                orderId: true,
                itemId: true,
                quantityMilli: true,
                receivedQuantityMilli: true,
                unitCostMinor: true,
              },
            })
          : Promise.resolve([]),
      ]);
      const orderTotals = new Map<string, bigint>();
      for (const line of orderLines) {
        const lineMinor = (line.quantityMilli * line.unitCostMinor + 500n) / 1000n;
        orderTotals.set(line.orderId, (orderTotals.get(line.orderId) ?? 0n) + lineMinor);
      }

      return {
        activeWarehouseId,
        overview: {
          totalItems: items.length,
          activeCategories: categories.length,
          totalStores: warehouses.length,
          totalSuppliers: vendors.length,
          totalAvailableFormatted: formatQuantityMilli(totalAvailableMilli),
          totalReservedFormatted: formatQuantityMilli(totalReservedMilli),
          assetValuationMinor: assetValuationMinor.toString(),
          totalAssets: assets.length,
          assignedAssets: assets.filter((a) => a.status === "ASSIGNED").length,
          availableAssets: assets.filter((a) => a.status === "AVAILABLE").length,
          maintenanceAssets: assets.filter((a) => a.status === "UNDER_MAINTENANCE").length,
          todayReceivedCount: todayMovements.filter((m) => ["PURCHASE_RECEIPT", "OPENING_STOCK", "STOCK_RETURN", "TRANSFER_IN"].includes(m.movementType)).length,
          todayIssuedCount: todayMovements.filter((m) => ["STOCK_ISSUE", "TRANSFER_OUT"].includes(m.movementType)).length,
          pendingPurchaseOrders: pendingPOsCount,
          pendingRequisitions: requisitions.filter((r) => r.status === "SUBMITTED").length,
          pendingIssueRequests: pendingIssuesCount,
          pendingTransfers: pendingTransfersCount,
          openWorkOrders: workOrders.filter((w) => ["OPEN", "SCHEDULED", "IN_PROGRESS"].includes(w.status)).length,
        },
        lowStockAlerts,
        alerts,
        categories,
        items: items.map((it) => ({
          ...it,
          reorderLevel: formatQuantityMilli(it.reorderLevelMilli),
          reorderLevelMilli: it.reorderLevelMilli.toString(),
          available: formatQuantityMilli(
            calculateAvailableStockMilli({
              physicalOnHandMilli: onHandByItem.get(it.id) ?? 0n,
              reservedMilli: reservedByItem.get(it.id) ?? 0n,
            }).availableMilli,
          ),
        })),
        warehouses,
        storageLocations,
        vendors,
        balances: balances.map((b) => ({
          ...b,
          quantity: formatQuantityMilli(b.quantityMilli),
          quantityMilli: b.quantityMilli.toString(),
        })),
        movements: movements.map((m) => ({
          ...m,
          quantity: formatQuantityMilli(m.quantityMilli),
          quantityMilli: m.quantityMilli.toString(),
          occurredAt: m.occurredAt.toISOString(),
        })),
        transfers: transfers.map((t) => ({
          ...t,
          quantity: formatQuantityMilli(t.quantityMilli),
          quantityMilli: t.quantityMilli.toString(),
        })),
        issueRequests: issueRequests.map((req) => ({
          ...req,
          lines: issueRequestLines
            .filter((line) => line.requestId === req.id)
            .map((line) => ({
              id: line.id,
              itemId: line.itemId,
              batchId: line.batchId,
              requestedQuantity: formatQuantityMilli(line.requestedQuantityMilli),
              approvedQuantity: line.approvedQuantityMilli !== null ? formatQuantityMilli(line.approvedQuantityMilli) : null,
              issuedQuantity: formatQuantityMilli(line.issuedQuantityMilli),
            })),
        })),
        stocktakes: stocktakes.map((st) => ({
          ...st,
          items: stocktakeItems
            .filter((it) => it.stocktakeId === st.id)
            .map((it) => ({
              id: it.id,
              itemId: it.itemId,
              batchKey: it.batchKey,
              systemQuantity: formatQuantityMilli(it.systemQuantityMilli),
              countedQuantity: it.countedQuantityMilli !== null ? formatQuantityMilli(it.countedQuantityMilli) : null,
            })),
        })),
        reorderRules: reorderRules.map((rr) => {
          const itemAvail = calculateAvailableStockMilli({
            physicalOnHandMilli: onHandByItem.get(rr.itemId) ?? 0n,
            reservedMilli: reservedByItem.get(rr.itemId) ?? 0n,
          }).availableMilli;
          const suggestion = calculateSuggestedReplenishmentMilli({
            availableMilli: itemAvail,
            pendingIncomingPoMilli: 0n,
            reorderPointMilli: rr.reorderPointMilli,
            preferredOrderMilli: rr.preferredOrderMilli,
            maximumQuantityMilli: rr.maximumQuantityMilli,
          });
          return {
            ...rr,
            minimumQuantity: formatQuantityMilli(rr.minimumQuantityMilli),
            reorderPoint: formatQuantityMilli(rr.reorderPointMilli),
            preferredOrder: formatQuantityMilli(rr.preferredOrderMilli),
            maximumQuantity: rr.maximumQuantityMilli !== null ? formatQuantityMilli(rr.maximumQuantityMilli) : null,
            reorderRequired: suggestion.reorderRequired,
            suggestedOrder: formatQuantityMilli(suggestion.suggestedOrderMilli),
          };
        }),
        batches,
        requisitions: requisitions.map((r) => ({
          ...r,
          lines: requisitionLines
            .filter((line) => line.requisitionId === r.id)
            .map((line) => ({
              id: line.id,
              itemId: line.itemId,
              description: line.description,
              quantity: formatQuantityMilli(line.quantityMilli),
            })),
        })),
        orders: orders.map((o) => ({
          ...o,
          totalMinor: (orderTotals.get(o.id) ?? 0n).toString(),
          lines: orderLines
            .filter((line) => line.orderId === o.id)
            .map((line) => ({
              id: line.id,
              itemId: line.itemId,
              quantity: formatQuantityMilli(line.quantityMilli),
              receivedQuantity: formatQuantityMilli(line.receivedQuantityMilli),
            })),
        })),
        receipts,
        returns,
        assets: assets.map((a) => ({
          ...a,
          acquisitionCostMinor: a.acquisitionCostMinor?.toString() ?? null,
        })),
        assignments,
        workOrders,
        records: records.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        })),
        employeeSelfSummary: employee?.employee ?? null,
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function mutateInventoryManagerWorkspace(rawInput: unknown) {
  const input = workspaceMutationSchema.parse(rawInput);

  if (input.operation === "CREATE_RECORD") {
    const rec = input.record;
    const perm = inventoryManagerRecordPermissions[rec.kind] ?? "inventory.view";
    return runOperationsTransaction(perm, async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, rec.idempotencyKey);
      const existing = await tx.inventoryManagerRecord.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: rec.idempotencyKey } },
      });
      if (existing) return { record: existing, idempotentHit: true };

      const created = await tx.inventoryManagerRecord.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: rec.branchId ?? scope.branchId,
          warehouseId: rec.warehouseId ?? null,
          itemId: rec.itemId ?? null,
          assetId: rec.assetId ?? null,
          kind: rec.kind,
          title: rec.title,
          status: "SUBMITTED",
          priority: rec.priority,
          confidential: rec.confidential,
          payload: { description: rec.description, ...rec.data } as object,
          version: 1,
          idempotencyKey: rec.idempotencyKey,
          actorUserId: scope.actor.userId,
        },
      });
      await tx.inventoryManagerEvent.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          recordId: created.id,
          actorUserId: scope.actor.userId,
          action: "CREATE",
          payload: { kind: rec.kind, title: rec.title } as object,
          idempotencyKey: `${rec.idempotencyKey}:create`,
        },
      });

      await writeAuditEvent(
        tx,
        { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
        { action: `INVENTORY_${rec.kind}_CREATED`, entityType: "InventoryManagerRecord", entityId: created.id },
      );
      return { record: created, idempotentHit: false };
    });
  }

  if (input.operation === "TRANSITION_RECORD") {
    const tr = input.transition;
    return runOperationsTransaction("inventory.update", async (tx, scope) => {
      const existing = await tx.inventoryManagerRecord.findFirst({ where: { id: tr.id, schoolId: scope.schoolId } });
      if (!existing) throw new OperationsServiceError("Record not found.", 404, "RECORD_NOT_FOUND");
      if (existing.version !== tr.expectedVersion) {
        throw new OperationsServiceError("Version conflict; refresh before retrying.", 409, "VERSION_CONFLICT");
      }
      if ((tr.action === "APPROVE" || tr.action === "WRITE_OFF") && existing.actorUserId === scope.actor.userId) {
        throw new OperationsServiceError("Self-approval of stock write-offs or adjustments is blocked.", 403, "SEPARATION_OF_DUTIES");
      }
      const nextStatusMap: Record<string, string> = {
        SUBMIT: "SUBMITTED",
        APPROVE: "APPROVED",
        REJECT: "REJECTED",
        RESOLVE: "RESOLVED",
        COMPLETE: "COMPLETED",
        WRITE_OFF: "APPROVED",
        CLOSE: "CLOSED",
      };
      const updated = await tx.inventoryManagerRecord.update({
        where: { id: existing.id },
        data: {
          status: nextStatusMap[tr.action] ?? "APPROVED",
          version: { increment: 1 },
          payload: {
            ...(typeof existing.payload === "object" && existing.payload ? existing.payload : {}),
            lastRemarks: tr.remarks,
          } as object,
        },
      });
      await tx.inventoryManagerEvent.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          recordId: existing.id,
          actorUserId: scope.actor.userId,
          action: tr.action,
          payload: { remarks: tr.remarks } as object,
          idempotencyKey: tr.idempotencyKey,
        },
      });
      return { record: updated };
    });
  }

  if (input.operation === "CREATE_CATEGORY") {
    return runOperationsTransaction("inventory.create", async (tx, scope) => {
      const category = await tx.inventoryCategory.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          parentId: input.parentId ?? null,
          code: input.code.toUpperCase(),
          name: input.name,
        },
      });
      return { category };
    });
  }

  if (input.operation === "CREATE_STORAGE_LOCATION") {
    const loc = input.location;
    return runOperationsTransaction("inventory.create", async (tx, scope) => {
      const warehouse = await tx.inventoryWarehouse.findFirst({
        where: { id: loc.warehouseId, schoolId: scope.schoolId, isActive: true },
        select: { id: true, branchId: true },
      });
      if (!warehouse) throw new OperationsServiceError("Warehouse not found.", 404, "WAREHOUSE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "inventory.create", warehouse.branchId);
      const created = await tx.inventoryStorageLocation.create({
        data: {
          schoolId: scope.schoolId,
          branchId: warehouse.branchId,
          warehouseId: warehouse.id,
          code: loc.code.toUpperCase(),
          name: loc.name,
        },
      });
      return { storageLocation: created };
    });
  }

  if (input.operation === "CREATE_VENDOR") {
    const v = input.vendor;
    return runOperationsTransaction("procurement.create", async (tx, scope) => {
      const created = await tx.vendor.create({
        data: {
          schoolId: scope.schoolId,
          vendorCode: v.vendorCode.toUpperCase(),
          name: v.name,
          email: v.email ?? null,
          phone: v.phone ?? null,
          address: v.address ?? null,
          taxRegistration: v.taxRegistration ?? null,
          paymentTermsDays: v.paymentTermsDays,
          status: "ACTIVE",
        },
        select: { id: true, vendorCode: true, name: true, status: true, paymentTermsDays: true },
      });
      return { vendor: created };
    });
  }

  // RECORD_ITEM_RETURN: enforces <= outstanding issued qty and keeps damaged returns out of available stock!
  const ret = input.itemReturn;
  return runOperationsTransaction("inventory.receive", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, ret.idempotencyKey);
    const calc = calculateReturnQuantities({
      issuedMilli: parseQuantityMilli(ret.issuedQuantity),
      previouslyReturnedMilli: parseQuantityMilli(ret.previouslyReturnedQuantity),
      goodReturnMilli: parseQuantityMilli(ret.goodReturnQuantity),
      damagedReturnMilli: parseQuantityMilli(ret.damagedReturnQuantity),
      lostMilli: parseQuantityMilli(ret.lostQuantity),
    });

    const item = await tx.inventoryItem.findFirst({ where: { id: ret.itemId, schoolId: scope.schoolId } });
    if (!item) throw new OperationsServiceError("Inventory item not found.", 404, "ITEM_NOT_FOUND");

    let goodMovement = null;
    if (calc.restorableToAvailableMilli > 0n) {
      goodMovement = await postMovementInTransaction(tx, scope, {
        itemId: item.id,
        warehouseId: ret.warehouseId,
        movementType: "STOCK_RETURN",
        quantityMilli: calc.restorableToAvailableMilli,
        unitCode: item.unitCode,
        sourceType: "ISSUE_RETURN",
        sourceId: ret.issueReference,
        reason: ret.remarks ?? "Good item returned to store",
        idempotencyKey: `${ret.idempotencyKey}:good`,
      });
    }

    if (calc.nonRestorableMilli > 0n) {
      await tx.inventoryManagerRecord.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          warehouseId: ret.warehouseId,
          itemId: item.id,
          kind: "DAMAGED_LOST",
          title: `Damaged/Lost return on ${ret.issueReference}`,
          status: "SUBMITTED",
          priority: "HIGH",
          confidential: false,
          payload: {
            damagedQuantity: formatQuantityMilli(parseQuantityMilli(ret.damagedReturnQuantity)),
            lostQuantity: formatQuantityMilli(parseQuantityMilli(ret.lostQuantity)),
            remarks: ret.remarks ?? "Damaged or lost return excluded from available stock",
          } as object,
          version: 1,
          idempotencyKey: `${ret.idempotencyKey}:nonrestorable`,
          actorUserId: scope.actor.userId,
        },
      });
    }

    return {
      goodMovement,
      outstandingAfterReturn: formatQuantityMilli(calc.outstandingAfterReturnMilli),
      restoredToAvailable: formatQuantityMilli(calc.restorableToAvailableMilli),
      nonRestorableQuarantined: formatQuantityMilli(calc.nonRestorableMilli),
    };
  });
}
