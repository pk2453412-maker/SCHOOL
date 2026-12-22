import "server-only";
import { z } from "zod";
import { writeAuditEvent } from "@arclivo/database/audit";
import { assertHostelAccess } from "./hostel-access";
import {
  runOperationsTransaction,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
} from "./operations-auth";

export async function getHostelIntegrations(hostelId: string, section: "fees" | "inventory") {
  z.string().uuid().parse(hostelId);
  const permission = section === "fees" ? "hostel.view_fees" : "hostel.manage_inventory";
  return runOperationsTransaction(permission, async (tx, s) => {
    const access = await assertHostelAccess(tx, s, permission, hostelId);
    if (section === "fees") {
      const allocations = await tx.hostelAllocation.findMany({
        where: { schoolId: s.schoolId, hostelId, roomId: { in: access.roomIds }, status: "ACTIVE" },
        select: { studentId: true, academicSessionId: true },
      });
      const items = await tx.studentFeeInvoiceItem.findMany({
        where: {
          schoolId: s.schoolId,
          invoice: {
            studentId: { in: allocations.map((a) => a.studentId) },
            academicSessionId: { in: allocations.map((a) => a.academicSessionId) },
          },
          feeCategory: {
            OR: [
              { code: { startsWith: "HOSTEL", mode: "insensitive" } },
              { code: { startsWith: "MESS", mode: "insensitive" } },
            ],
          },
        },
        include: {
          feeCategory: { select: { name: true } },
          invoice: {
            select: {
              id: true,
              studentId: true,
              academicSessionId: true,
              invoiceNumber: true,
              currency: true,
              dueDate: true,
              status: true,
            },
          },
        },
        take: 200,
      });
      return {
        fees: items
          .filter((item) =>
            allocations.some(
              (allocation) =>
                allocation.studentId === item.invoice.studentId &&
                allocation.academicSessionId === item.invoice.academicSessionId,
            ),
          )
          .map((i) => ({
            id: i.id,
            studentId: i.invoice.studentId,
            category: i.feeCategory.name,
            description: i.description,
            amountMinor: i.amountMinor.toString(),
            invoiceNumber: i.invoice.invoiceNumber,
            invoiceStatus: i.invoice.status,
            dueDate: i.invoice.dueDate,
            currency: i.invoice.currency,
          })),
        items: [],
        warehouses: [],
        requests: [],
        note: "Existing HOSTEL/MESS fee categories only. Invoice status is for the whole invoice; payments are not apportioned or collected here.",
      };
    }
    const hostel = access.hostels.find((h) => h.id === hostelId)!;
    const where = {
      schoolId: s.schoolId,
      ...(hostel.branchId ? { OR: [{ branchId: hostel.branchId }, { branchId: null }] } : {}),
    };
    const [items, warehouses, requests] = await Promise.all([
      tx.inventoryItem.findMany({
        where: { ...where, status: "ACTIVE", batchTracked: false },
        select: { id: true, name: true, unitCode: true },
        take: 200,
      }),
      tx.inventoryWarehouse.findMany({
        where: { ...where, isActive: true },
        select: { id: true, name: true },
        take: 100,
      }),
      tx.inventoryIssueRequest.findMany({
        where: {
          ...where,
          departmentName: `HOSTEL:${hostelId}`,
          ...(access.restricted ? { requestedByUserId: s.actor.userId } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, reason: true, status: true, createdAt: true },
      }),
    ]);
    return {
      fees: [],
      items,
      warehouses,
      requests,
      note: "Requests use the central inventory approval and stock ledger. No stock is issued until inventory approval.",
    };
  });
}
export async function requestHostelStock(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid(),
      roomId: z.string().uuid().optional(),
      itemId: z.string().uuid(),
      warehouseId: z.string().uuid(),
      quantity: z.number().int().min(1).max(500),
      reason: z.string().min(3).max(400),
      idempotencyKey: z.string().min(8).max(128),
    })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.manage_inventory", async (tx, s) => {
    const access = await assertHostelAccess(
      tx,
      s,
      "hostel.manage_inventory",
      input.hostelId,
      input.roomId,
      !input.roomId,
    );
    await lockOperationsIdempotencyKey(tx, s, input.idempotencyKey);
    const prior = await tx.inventoryIssueRequest.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      const lines = await tx.inventoryIssueRequestLine.findMany({
        where: { schoolId: s.schoolId, requestId: prior.id },
      });
      if (
        prior.requestedByUserId !== s.actor.userId ||
        prior.departmentName !== `HOSTEL:${input.hostelId}` ||
        prior.warehouseId !== input.warehouseId ||
        prior.reason !== input.reason ||
        lines.length !== 1 ||
        lines[0]!.itemId !== input.itemId ||
        lines[0]!.requestedQuantityMilli !== BigInt(input.quantity) * 1000n
      )
        throw new OperationsServiceError(
          "Stock request key conflict.",
          409,
          "IDEMPOTENCY_CONFLICT",
        );
      return prior;
    }
    const hostel = access.hostels.find((h) => h.id === input.hostelId)!;
    const warehouse = await tx.inventoryWarehouse.findFirst({
      where: { id: input.warehouseId, schoolId: s.schoolId, isActive: true },
    });
    const item = await tx.inventoryItem.findFirst({
      where: { id: input.itemId, schoolId: s.schoolId, status: "ACTIVE", batchTracked: false },
    });
    if (
      !warehouse ||
      !item ||
      (warehouse.branchId && warehouse.branchId !== hostel.branchId) ||
      (item.branchId && item.branchId !== hostel.branchId)
    )
      throw new OperationsServiceError(
        "Select an authorized item and warehouse. Batch-tracked items require the central inventory workflow.",
        403,
        "STOCK_SCOPE_INVALID",
      );
    const request = await tx.inventoryIssueRequest.create({
      data: {
        schoolId: s.schoolId,
        branchId: warehouse.branchId,
        warehouseId: warehouse.id,
        departmentName: `HOSTEL:${input.hostelId}`,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        requestedByUserId: s.actor.userId,
      },
    });
    await tx.inventoryIssueRequestLine.create({
      data: {
        schoolId: s.schoolId,
        branchId: warehouse.branchId,
        requestId: request.id,
        itemId: item.id,
        batchKey: "UNTRACKED",
        requestedQuantityMilli: BigInt(input.quantity) * 1000n,
      },
    });
    await writeAuditEvent(
      tx,
      { schoolId: s.schoolId, actorId: s.actor.userId, actorMembershipId: s.actor.membershipId! },
      {
        action: "HOSTEL_STOCK_REQUESTED",
        entityType: "InventoryIssueRequest",
        entityId: request.id,
        metadata: { hostelId: input.hostelId, roomId: input.roomId ?? null },
      },
    );
    return request;
  });
}
