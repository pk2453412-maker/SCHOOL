import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    count: vi.fn().mockResolvedValue(0),
  });
  return {
    tx: {
      $queryRaw: vi.fn(),
      $executeRaw: vi.fn(),
      inventoryCategory: model(),
      inventoryItem: model(),
      inventoryWarehouse: model(),
      inventoryStorageLocation: model(),
      inventoryBalance: model(),
      inventoryReservation: model(),
      inventoryMovement: model(),
      inventoryTransfer: model(),
      inventoryIssueRequest: model(),
      inventoryIssueRequestLine: model(),
      inventoryStocktake: model(),
      inventoryStocktakeItem: model(),
      inventoryReorderRule: model(),
      inventoryBatch: model(),
      vendor: model(),
      purchaseRequisition: model(),
      purchaseRequisitionLine: model(),
      purchaseOrder: model(),
      purchaseOrderLine: model(),
      goodsReceipt: model(),
      purchaseReturn: model(),
      schoolAsset: model(),
      assetAssignment: model(),
      assetWorkOrder: model(),
      inventoryManagerRecord: model(),
      inventoryManagerEvent: model(),
      employeeAccountLink: model(),
    },
    postMovement: vi.fn(),
    scope: {
      schoolId: "11111111-1111-4111-8111-111111111111",
      branchId: "22222222-2222-4222-8222-222222222222",
      actor: {
        userId: "33333333-3333-4333-8333-333333333333",
        membershipId: "44444444-4444-4444-8444-444444444444",
      },
    },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../apps/web/src/server/operations/inventory.service", () => ({
  postMovementInTransaction: mocks.postMovement,
}));
vi.mock("../../apps/web/src/server/operations/operations-auth", () => ({
  OperationsServiceError: class extends Error {
    constructor(
      message: string,
      public status: number,
      public code: string,
    ) {
      super(message);
    }
  },
  assertOperationsBranchAccess: vi.fn(),
  lockOperationsIdempotencyKey: vi.fn(),
  runOperationsTransaction: vi.fn((_perm, fn) => fn(mocks.tx, mocks.scope)),
}));

import {
  getInventoryManagerWorkspace,
  mutateInventoryManagerWorkspace,
} from "../../apps/web/src/server/operations/inventory-manager-workspace.service";

const WH_1 = "55555555-5555-4555-8555-555555555555";
const ITEM_1 = "66666666-6666-4666-8666-666666666666";
const REC_1 = "77777777-7777-4777-8777-777777777777";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Phase 16 Inventory Manager Backend & Data Integrity", () => {
  it("applies branch scoping and reserved stock subtraction accurately in getInventoryManagerWorkspace", async () => {
    mocks.tx.inventoryItem.findMany.mockResolvedValue([
      { id: ITEM_1, sku: "STN-01", name: "Chalk Box", unitCode: "BOX", trackingType: "CONSUMABLE", reorderLevelMilli: 20_000n, batchTracked: false, status: "ACTIVE" },
    ]);
    mocks.tx.inventoryWarehouse.findMany.mockResolvedValue([
      { id: WH_1, code: "MAIN", name: "Main Store", branchId: mocks.scope.branchId, isActive: true },
    ]);
    mocks.tx.inventoryBalance.findMany.mockResolvedValue([
      { id: "b1", itemId: ITEM_1, warehouseId: WH_1, batchId: null, quantityMilli: 30_000n },
    ]);
    mocks.tx.inventoryReservation.findMany.mockResolvedValue([
      { id: "res1", itemId: ITEM_1, warehouseId: WH_1, quantityMilli: 30_000n, status: "ACTIVE" },
    ]);
    mocks.tx.inventoryReorderRule.findMany.mockResolvedValue([
      { id: "rr1", itemId: ITEM_1, warehouseId: WH_1, minimumQuantityMilli: 5_000n, reorderPointMilli: 20_000n, preferredOrderMilli: 40_000n, maximumQuantityMilli: null, isActive: true },
    ]);
    mocks.tx.inventoryIssueRequest.findMany.mockResolvedValue([
      { id: "ir1", departmentName: "Science", reason: "Practical", status: "REQUESTED", warehouseId: WH_1 },
    ]);
    mocks.tx.inventoryIssueRequestLine.findMany.mockResolvedValue([
      { id: "irl1", requestId: "ir1", itemId: ITEM_1, batchId: null, requestedQuantityMilli: 5_000n, approvedQuantityMilli: null, issuedQuantityMilli: 0n },
    ]);
    mocks.tx.inventoryStocktake.findMany.mockResolvedValue([
      { id: "st1", reference: "AUD-1", warehouseId: WH_1, status: "IN_PROGRESS" },
    ]);
    mocks.tx.inventoryStocktakeItem.findMany.mockResolvedValue([
      { id: "stl1", stocktakeId: "st1", itemId: ITEM_1, batchKey: "UNTRACKED", systemQuantityMilli: 30_000n, countedQuantityMilli: null },
    ]);

    const res = await getInventoryManagerWorkspace({ warehouseId: WH_1 });

    // Branch isolation checked on queries
    expect(mocks.tx.inventoryWarehouse.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: mocks.scope.schoolId,
          OR: [{ branchId: mocks.scope.branchId }, { branchId: null }],
        }),
      }),
    );
    // Warehouse filter propagated to issueRequests & stocktakes
    expect(mocks.tx.inventoryIssueRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ warehouseId: WH_1 }),
      }),
    );
    expect(mocks.tx.inventoryStocktake.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ warehouseId: WH_1 }),
      }),
    );
    // 30 physical - 30 reserved = 0 available -> OUT_OF_STOCK & reorderRequired true!
    expect(res.overview.totalAvailableFormatted).toBe("0");
    expect(res.overview.totalReservedFormatted).toBe("30");
    expect(res.lowStockAlerts[0]?.status).toBe("OUT_OF_STOCK");
    expect(res.reorderRules[0]?.reorderRequired).toBe(true);
    expect(res.issueRequests[0]?.lines[0]?.requestedQuantity).toBe("5");
    expect(res.stocktakes[0]?.items[0]?.systemQuantity).toBe("30");
  });

  it("restores only good returns to stock and quarantines damaged items in DAMAGED_LOST", async () => {
    mocks.tx.inventoryItem.findFirst.mockResolvedValue({ id: ITEM_1, unitCode: "PCS" });
    mocks.postMovement.mockResolvedValue({ id: "mv-1", movementType: "STOCK_RETURN" });

    const out = await mutateInventoryManagerWorkspace({
      operation: "RECORD_ITEM_RETURN",
      itemReturn: {
        issueReference: "ISS-901",
        itemId: ITEM_1,
        warehouseId: WH_1,
        issuedQuantity: "10",
        previouslyReturnedQuantity: "0",
        goodReturnQuantity: "7",
        damagedReturnQuantity: "2",
        lostQuantity: "1",
        remarks: "Checked on return",
        idempotencyKey: "return-key-1001",
      },
    });

    expect(mocks.postMovement).toHaveBeenCalledWith(
      mocks.tx,
      mocks.scope,
      expect.objectContaining({
        movementType: "STOCK_RETURN",
        quantityMilli: 7_000n,
      }),
    );
    expect(mocks.tx.inventoryManagerRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ kind: "DAMAGED_LOST" }),
      }),
    );
    expect(out).toMatchObject({
      restoredToAvailable: "7",
      nonRestorableQuarantined: "3",
      outstandingAfterReturn: "0",
    });
  });

  it("blocks self-approval write-offs and optimistic-lock version conflicts on TRANSITION_RECORD", async () => {
    mocks.tx.inventoryManagerRecord.findFirst.mockResolvedValueOnce({
      id: REC_1,
      schoolId: mocks.scope.schoolId,
      version: 1,
      actorUserId: mocks.scope.actor.userId,
      payload: {},
    });
    await expect(
      mutateInventoryManagerWorkspace({
        operation: "TRANSITION_RECORD",
        transition: {
          id: REC_1,
          expectedVersion: 1,
          action: "WRITE_OFF",
          remarks: "Self write-off attempt",
          idempotencyKey: "tr-self-writeoff-1",
        },
      }),
    ).rejects.toThrow(/Self-approval/);

    mocks.tx.inventoryManagerRecord.findFirst.mockResolvedValueOnce({
      id: REC_1,
      schoolId: mocks.scope.schoolId,
      version: 2,
      actorUserId: "99999999-9999-4999-8999-999999999999",
      payload: {},
    });
    await expect(
      mutateInventoryManagerWorkspace({
        operation: "TRANSITION_RECORD",
        transition: {
          id: REC_1,
          expectedVersion: 1,
          action: "APPROVE",
          remarks: "Stale version attempt",
          idempotencyKey: "tr-stale-1",
        },
      }),
    ).rejects.toThrow(/Version conflict/);
  });
});
