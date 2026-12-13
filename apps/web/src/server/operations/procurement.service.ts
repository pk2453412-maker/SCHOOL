import "server-only";
import { nextTenantNumber } from "@arclivo/database/numbering";
import type { Prisma } from "@arclivo/database/client";
import { formatQuantityMilli, parseQuantityMilli } from "@arclivo/operations/inventory";
import { goodsReceiptSchema, procurementApprovalSchema, purchaseOrderSchema, purchaseRequisitionSchema, purchaseReturnDecisionSchema, purchaseReturnSchema, supplierQuotationSchema } from "@arclivo/operations/procurement";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { assertOperationsBranchAccess, lockOperationsIdempotencyKey, OperationsServiceError, runOperationsTransaction, type OperationsTransactionScope } from "./operations-auth";
import { postMovementInTransaction } from "./inventory.service";

async function audit(tx: Prisma.TransactionClient, scope: OperationsTransactionScope, action: string, entityId: string, metadata: Record<string, string | number | boolean | null> = {}) {
  const { writeAuditEvent } = await import("@arclivo/database/audit");
  const entityType = action.startsWith("GOODS_RECEIPT") ? "GoodsReceipt" : action.startsWith("PROCUREMENT_RETURN") ? "PurchaseReturn" : "ProcurementRecord";
  await writeAuditEvent(tx, { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! }, { action, entityType, entityId, metadata });
}

function numberContext(scope: OperationsTransactionScope) {
  return { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! };
}

function qty(value: bigint) { return { quantityMilli: value.toString(), quantity: formatQuantityMilli(value) }; }

export async function createPurchaseRequisition(rawInput: unknown) {
  const input = purchaseRequisitionSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction("procurement.create", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.purchaseRequisition.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "procurement.view", prior.branchId);
      const lines = await tx.purchaseRequisitionLine.findMany({ where: { schoolId: scope.schoolId, requisitionId: prior.id } });
      const expectedBranchId = input.branchId === undefined ? scope.branchId : input.branchId;
      const supplied = [...input.lines].sort((a, b) => a.itemId.localeCompare(b.itemId));
      const saved = [...lines].sort((a, b) => a.itemId.localeCompare(b.itemId));
      const sameLines = saved.length === supplied.length && saved.every((line, index) => line.itemId === supplied[index]?.itemId && line.description === supplied[index]?.description && line.quantityMilli === parseQuantityMilli(supplied[index]!.quantity) && line.estimatedUnitCostMinor === (supplied[index]!.estimatedUnitCostMinor === undefined ? null : BigInt(supplied[index]!.estimatedUnitCostMinor)));
      if (prior.branchId !== expectedBranchId || prior.departmentName !== input.departmentName || prior.reason !== input.reason || prior.priority !== input.priority || prior.currency !== input.currency || prior.requiredAt?.toISOString().slice(0, 10) !== (input.requiredAt ?? undefined) || !sameLines) throw new OperationsServiceError("Idempotency key was used for a different purchase requisition.", 409, "IDEMPOTENCY_CONFLICT");
      return { ...prior, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
    }
    const branchId = input.branchId === undefined ? scope.branchId : input.branchId;
    const requisitionNo = await nextTenantNumber(tx, numberContext({ ...scope, branchId }), { seriesKey: "OPS_REQUISITION", prefix: "REQ-", padding: 6 });
    const items = [] as Array<{ itemId: string; quantityMilli: bigint; description: string; estimatedUnitCostMinor: bigint | null }>;
    for (const line of input.lines) {
      const item = await tx.inventoryItem.findFirst({ where: { id: line.itemId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { id: true, branchId: true } });
      if (!item) throw new OperationsServiceError("A requested inventory item is unavailable.", 404, "ITEM_NOT_FOUND");
      if (branchId && item.branchId && item.branchId !== branchId) throw new OperationsServiceError("Requested item belongs to a different branch.", 409, "BRANCH_MISMATCH");
      items.push({ itemId: item.id, quantityMilli: parseQuantityMilli(line.quantity), description: line.description, estimatedUnitCostMinor: line.estimatedUnitCostMinor === undefined ? null : BigInt(line.estimatedUnitCostMinor) });
    }
    const request = await tx.purchaseRequisition.create({ data: { schoolId: scope.schoolId, branchId, requisitionNo, departmentName: input.departmentName, reason: input.reason, priority: input.priority, requiredAt: input.requiredAt ? new Date(`${input.requiredAt}T00:00:00.000Z`) : null, currency: input.currency, status: "SUBMITTED", requestedByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    const lines = await Promise.all(items.map((line) => tx.purchaseRequisitionLine.create({ data: { schoolId: scope.schoolId, branchId, requisitionId: request.id, itemId: line.itemId, description: line.description, quantityMilli: line.quantityMilli, estimatedUnitCostMinor: line.estimatedUnitCostMinor } })));
    await audit(tx, scope, "PROCUREMENT_REQUISITION_SUBMITTED", request.id, { lineCount: lines.length, requisitionNo });
    return { ...request, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
  }, { requestedBranchId });
}

export async function listProcurementRecords(input: { limit?: number; status?: string } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("procurement.view", async (tx, scope) => {
    const requests = await tx.purchaseRequisition.findMany({ where: { schoolId: scope.schoolId, ...(scope.branchId ? { branchId: scope.branchId } : {}), ...(input.status ? { status: input.status as never } : {}) }, orderBy: [{ createdAt: "desc" }], take: limit });
    const ids = requests.map((request) => request.id);
    const [reqLines, quotes, orders] = await Promise.all([
      ids.length ? tx.purchaseRequisitionLine.findMany({ where: { schoolId: scope.schoolId, requisitionId: { in: ids } } }) : Promise.resolve([]),
      ids.length ? tx.supplierQuotation.findMany({ where: { schoolId: scope.schoolId, requisitionId: { in: ids } }, orderBy: [{ createdAt: "desc" }] }) : Promise.resolve([]),
      ids.length ? tx.purchaseOrder.findMany({ where: { schoolId: scope.schoolId, requisitionId: { in: ids } }, orderBy: [{ createdAt: "desc" }] }) : Promise.resolve([]),
    ]);
    const receipts = orders.length ? await tx.goodsReceipt.findMany({ where: { schoolId: scope.schoolId, orderId: { in: orders.map((order) => order.id) } }, orderBy: [{ receivedAt: "desc" }] }) : [];
    const quoteLines = quotes.length ? await tx.supplierQuotationLine.findMany({ where: { schoolId: scope.schoolId, quotationId: { in: quotes.map((quote) => quote.id) } } }) : [];
    const orderLines = orders.length ? await tx.purchaseOrderLine.findMany({ where: { schoolId: scope.schoolId, orderId: { in: orders.map((order) => order.id) } } }) : [];
    const receiptLines = receipts.length ? await tx.goodsReceiptLine.findMany({ where: { schoolId: scope.schoolId, receiptId: { in: receipts.map((receipt) => receipt.id) } } }) : [];
    return {
      requisitions: requests.map((request) => ({ ...request, lines: reqLines.filter((line) => line.requisitionId === request.id).map((line) => ({ ...line, ...qty(line.quantityMilli), estimatedUnitCostMinor: line.estimatedUnitCostMinor?.toString() ?? null })) })),
      quotations: quotes.map((quote) => ({ ...quote, lines: quoteLines.filter((line) => line.quotationId === quote.id).map((line) => ({ ...line, ...qty(line.quantityMilli), unitCostMinor: line.unitCostMinor.toString() })) })),
      purchaseOrders: orders.map((order) => ({ ...order, lines: orderLines.filter((line) => line.orderId === order.id).map((line) => ({ ...line, ...qty(line.quantityMilli), receivedQuantity: formatQuantityMilli(line.receivedQuantityMilli) })) })),
      goodsReceipts: receipts.map((receipt) => ({ ...receipt, lines: receiptLines.filter((line) => line.receiptId === receipt.id).map((line) => ({ ...line, acceptedQuantityMilli: line.acceptedQuantityMilli.toString(), damagedQuantityMilli: line.damagedQuantityMilli.toString() })) })),
    };
  });
}

export async function decidePurchaseRequisition(requisitionId: string, rawInput: unknown) {
  const input = procurementApprovalSchema.parse(rawInput);
  return runOperationsTransaction("procurement.approve", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "purchase_requisitions" WHERE "id" = ${requisitionId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const request = await tx.purchaseRequisition.findFirst({ where: { id: requisitionId, schoolId: scope.schoolId } });
    if (!request) throw new OperationsServiceError("Purchase requisition was not found.", 404, "REQUISITION_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "procurement.approve", request.branchId);
    if (request.status !== "SUBMITTED") throw new OperationsServiceError("Only submitted requisitions can be decided.", 409, "REQUISITION_NOT_PENDING");
    if (request.requestedByUserId === scope.actor.userId) throw new OperationsServiceError("A requisition requester cannot approve their own request.", 403, "SEPARATION_OF_DUTIES");
    const status = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    const updated = await tx.purchaseRequisition.update({ where: { id: request.id }, data: { status, approvedByUserId: scope.actor.userId, approvedAt: new Date(), approvalReason: input.reason } });
    await audit(tx, scope, `PROCUREMENT_REQUISITION_${input.decision}D`, request.id, { reason: input.reason });
    return updated;
  });
}

export async function recordSupplierQuotation(rawInput: unknown) {
  const input = supplierQuotationSchema.parse(rawInput);
  return runOperationsTransaction("procurement.manage_quotes", async (tx, scope) => {
    const request = await tx.purchaseRequisition.findFirst({ where: { id: input.requisitionId, schoolId: scope.schoolId, status: "APPROVED" } });
    const vendor = await tx.vendor.findFirst({ where: { id: input.vendorId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { id: true } });
    if (!request || !vendor) throw new OperationsServiceError("An approved requisition and active school vendor are required.", 404, "QUOTE_RESOURCE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "procurement.manage_quotes", request.branchId);
    if (input.currency !== request.currency) throw new OperationsServiceError("Quotation currency must match the approved requisition.", 409, "CURRENCY_MISMATCH");
    const requestLines = await tx.purchaseRequisitionLine.findMany({ where: { schoolId: scope.schoolId, requisitionId: request.id } });
    if (input.lines.length !== requestLines.length || requestLines.some((line) => !input.lines.some((quote) => quote.itemId === line.itemId && parseQuantityMilli(quote.quantity) === line.quantityMilli))) throw new OperationsServiceError("Quotation must price every approved item at its requested quantity.", 400, "QUOTE_LINES_MISMATCH");
    const quote = await tx.supplierQuotation.create({ data: { schoolId: scope.schoolId, branchId: request.branchId, requisitionId: request.id, vendorId: vendor.id, quotationReference: input.quotationReference, currency: input.currency, deliveryMinor: BigInt(input.deliveryMinor), taxMinor: BigInt(input.taxMinor), validUntil: input.validUntil ? new Date(`${input.validUntil}T00:00:00.000Z`) : null, terms: input.terms, recordedByUserId: scope.actor.userId } });
    const lines = await Promise.all(input.lines.map((line) => tx.supplierQuotationLine.create({ data: { schoolId: scope.schoolId, branchId: request.branchId, quotationId: quote.id, itemId: line.itemId, quantityMilli: parseQuantityMilli(line.quantity), unitCostMinor: BigInt(line.unitCostMinor) } })));
    await audit(tx, scope, "PROCUREMENT_QUOTATION_RECORDED", quote.id, { vendorId: vendor.id, lineCount: lines.length });
    return { ...quote, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
  });
}

export async function issuePurchaseOrder(rawInput: unknown) {
  const input = purchaseOrderSchema.parse(rawInput);
  return runOperationsTransaction("procurement.issue_order", async (tx, scope) => {
    const quote = await tx.supplierQuotation.findFirst({ where: { id: input.quotationId, schoolId: scope.schoolId, status: { in: ["RECORDED", "SELECTED"] } } });
    if (!quote) throw new OperationsServiceError("A recorded, valid supplier quotation must be explicitly selected.", 404, "QUOTE_NOT_AVAILABLE");
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    if (quote.status === "RECORDED" && quote.validUntil && quote.validUntil < today) throw new OperationsServiceError("The selected supplier quotation has expired.", 409, "QUOTE_EXPIRED");
    let request = await tx.purchaseRequisition.findFirst({ where: { id: quote.requisitionId, schoolId: scope.schoolId } });
    if (!request) throw new OperationsServiceError("Approved requisition is unavailable.", 409, "REQUISITION_NOT_APPROVED");
    await assertOperationsBranchAccess(tx, scope, "procurement.issue_order", request.branchId);
    if (request.requestedByUserId === scope.actor.userId) throw new OperationsServiceError("The requisition requester cannot issue its purchase order.", 403, "SEPARATION_OF_DUTIES");
    await tx.$queryRaw`SELECT "id" FROM "purchase_requisitions" WHERE "id" = ${request.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    request = await tx.purchaseRequisition.findFirstOrThrow({ where: { id: request.id, schoolId: scope.schoolId } });
    const existingOrder = await tx.purchaseOrder.findFirst({ where: { schoolId: scope.schoolId, requisitionId: request.id } });
    if (existingOrder) {
      const expectedAt = input.expectedAt ? new Date(`${input.expectedAt}T00:00:00.000Z`) : null;
      if (existingOrder.quotationId !== quote.id || existingOrder.deliveryAddress !== input.deliveryAddress || existingOrder.expectedAt?.getTime() !== expectedAt?.getTime() || existingOrder.terms !== (input.terms ?? quote.terms)) throw new OperationsServiceError("This requisition already has a purchase order with different terms.", 409, "PURCHASE_ORDER_EXISTS");
      const lines = await tx.purchaseOrderLine.findMany({ where: { schoolId: scope.schoolId, orderId: existingOrder.id } });
      return { ...existingOrder, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
    }
    if (request.status !== "APPROVED" || quote.status !== "RECORDED") throw new OperationsServiceError("A purchase order can only be issued from an approved requisition and a recorded quote.", 409, "REQUISITION_NOT_APPROVED");
    const orderNo = await nextTenantNumber(tx, numberContext(scope), { seriesKey: "OPS_PURCHASE_ORDER", prefix: "PO-", padding: 6 });
    const order = await tx.purchaseOrder.create({ data: { schoolId: scope.schoolId, branchId: request.branchId, orderNo, requisitionId: request.id, quotationId: quote.id, vendorId: quote.vendorId, currency: quote.currency, deliveryAddress: input.deliveryAddress, expectedAt: input.expectedAt ? new Date(`${input.expectedAt}T00:00:00.000Z`) : null, terms: input.terms ?? quote.terms, approvedByUserId: scope.actor.userId, approvedAt: new Date() } });
    const quoteLines = await tx.supplierQuotationLine.findMany({ where: { schoolId: scope.schoolId, quotationId: quote.id } });
    const lines = await Promise.all(quoteLines.map((line) => tx.purchaseOrderLine.create({ data: { schoolId: scope.schoolId, branchId: request.branchId, orderId: order.id, itemId: line.itemId, quantityMilli: line.quantityMilli, unitCostMinor: line.unitCostMinor } })));
    await tx.supplierQuotation.update({ where: { id: quote.id }, data: { status: "SELECTED" } });
    await tx.purchaseRequisition.update({ where: { id: request.id }, data: { status: "ORDERED" } });
    await audit(tx, scope, "PROCUREMENT_PURCHASE_ORDER_ISSUED", order.id, { orderNo, quoteId: quote.id, vendorId: quote.vendorId });
    return { ...order, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
  });
}

export async function receivePurchaseOrder(rawInput: unknown) {
  const input = goodsReceiptSchema.parse(rawInput);
  return runOperationsTransaction("procurement.receive", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.goodsReceipt.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "procurement.receive", prior.branchId);
      await assertOperationsBranchAccess(tx, scope, "inventory.receive", prior.branchId);
      if (prior.orderId !== input.orderId || prior.warehouseId !== input.warehouseId) throw new OperationsServiceError("Idempotency key was used for a different goods receipt.", 409, "IDEMPOTENCY_CONFLICT");
      const savedLines = await tx.goodsReceiptLine.findMany({ where: { schoolId: scope.schoolId, receiptId: prior.id }, orderBy: [{ orderLineId: "asc" }] });
      const supplied = [...input.lines].sort((a, b) => a.purchaseOrderLineId.localeCompare(b.purchaseOrderLineId));
      const batchIds = savedLines.flatMap((line) => line.batchId ? [line.batchId] : []);
      const batches = batchIds.length ? await tx.inventoryBatch.findMany({ where: { schoolId: scope.schoolId, id: { in: batchIds } }, select: { id: true, batchNumber: true, expiresAt: true } }) : [];
      const batchesById = new Map(batches.map((batch) => [batch.id, batch]));
      const matches = savedLines.length === supplied.length && savedLines.every((line, index) => {
        const entry = supplied[index];
        const batch = line.batchId ? batchesById.get(line.batchId) : null;
        return line.orderLineId === entry?.purchaseOrderLineId && line.acceptedQuantityMilli === parseQuantityMilli(entry!.acceptedQuantity) && line.damagedQuantityMilli === parseQuantityMilli(entry!.damagedQuantity) && (batch?.batchNumber ?? undefined) === entry?.batchNumber && batch?.expiresAt?.toISOString().slice(0, 10) === entry?.expiresAt;
      });
      if (!matches) throw new OperationsServiceError("Idempotency key was used for different receipt quantities.", 409, "IDEMPOTENCY_CONFLICT");
      return { ...prior, lines: savedLines };
    }
    const warehouse = await tx.inventoryWarehouse.findFirst({ where: { id: input.warehouseId, schoolId: scope.schoolId, isActive: true }, select: { id: true, branchId: true } });
    const order = await tx.purchaseOrder.findFirst({ where: { id: input.orderId, schoolId: scope.schoolId } });
    if (!warehouse || !order) throw new OperationsServiceError("Purchase order and active receiving warehouse are required.", 404, "RECEIPT_RESOURCE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "procurement.receive", order.branchId);
    await assertOperationsBranchAccess(tx, scope, "inventory.receive", warehouse.branchId);
    if (!["ISSUED", "PARTIALLY_RECEIVED"].includes(order.status)) throw new OperationsServiceError("This purchase order cannot receive additional goods.", 409, "ORDER_NOT_RECEIVABLE");
    await tx.$queryRaw`SELECT "id" FROM "purchase_orders" WHERE "id" = ${order.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const orderLines = await tx.purchaseOrderLine.findMany({ where: { schoolId: scope.schoolId, orderId: order.id } });
    const receiptInputs = [] as Array<{ line: (typeof orderLines)[number]; accepted: bigint; damaged: bigint; batchId: string | null }>;
    for (const supplied of input.lines) {
      const line = orderLines.find((candidate) => candidate.id === supplied.purchaseOrderLineId);
      if (!line) throw new OperationsServiceError("Receipt line does not belong to this purchase order.", 409, "ORDER_LINE_MISMATCH");
      const accepted = parseQuantityMilli(supplied.acceptedQuantity);
      const damaged = parseQuantityMilli(supplied.damagedQuantity);
      if (accepted + damaged <= 0n || accepted + damaged > line.quantityMilli - line.receivedQuantityMilli) throw new OperationsServiceError("Received quantity exceeds the outstanding purchase order quantity.", 409, "RECEIPT_EXCEEDS_ORDER");
      const item = await tx.inventoryItem.findFirstOrThrow({ where: { id: line.itemId, schoolId: scope.schoolId }, select: { batchTracked: true } });
      let batchId: string | null = null;
      if (item.batchTracked) {
        if (!supplied.batchNumber) throw new OperationsServiceError("Batch-tracked goods require the received batch number.", 400, "BATCH_REQUIRED");
        const batch = await tx.inventoryBatch.upsert({ where: { schoolId_itemId_warehouseId_batchNumber: { schoolId: scope.schoolId, itemId: line.itemId, warehouseId: warehouse.id, batchNumber: supplied.batchNumber } }, create: { schoolId: scope.schoolId, branchId: warehouse.branchId, itemId: line.itemId, warehouseId: warehouse.id, batchNumber: supplied.batchNumber, expiresAt: supplied.expiresAt ? new Date(`${supplied.expiresAt}T00:00:00.000Z`) : null }, update: {}, select: { id: true } });
        batchId = batch.id;
      } else if (supplied.batchNumber) throw new OperationsServiceError("A batch number was supplied for an untracked inventory item.", 400, "BATCH_NOT_ALLOWED");
      receiptInputs.push({ line, accepted, damaged, batchId });
    }
    const receiptNo = await nextTenantNumber(tx, numberContext(scope), { seriesKey: "OPS_GOODS_RECEIPT", prefix: "GR-", padding: 6 });
    const receipt = await tx.goodsReceipt.create({ data: { schoolId: scope.schoolId, branchId: warehouse.branchId, receiptNo, orderId: order.id, warehouseId: warehouse.id, receivedByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    const receiptLines = [];
    for (const received of receiptInputs) {
      const record = await tx.goodsReceiptLine.create({ data: { schoolId: scope.schoolId, branchId: warehouse.branchId, receiptId: receipt.id, orderLineId: received.line.id, acceptedQuantityMilli: received.accepted, damagedQuantityMilli: received.damaged, batchId: received.batchId } });
      if (received.accepted > 0n) {
        const item = await tx.inventoryItem.findFirstOrThrow({ where: { id: received.line.itemId, schoolId: scope.schoolId }, select: { unitCode: true } });
        await postMovementInTransaction(tx, scope, { itemId: received.line.itemId, warehouseId: warehouse.id, batchId: received.batchId ?? undefined, movementType: "PURCHASE_RECEIPT", quantityMilli: received.accepted, unitCode: item.unitCode, sourceType: "GOODS_RECEIPT", sourceId: receipt.id, idempotencyKey: `GR:${receipt.id}:${received.line.id}`, reason: `Received against ${order.orderNo}` });
      }
      const totalReceived = received.accepted + received.damaged;
      await tx.purchaseOrderLine.update({ where: { id: received.line.id }, data: { receivedQuantityMilli: received.line.receivedQuantityMilli + totalReceived } });
      receiptLines.push(record);
    }
    const afterLines = await tx.purchaseOrderLine.findMany({ where: { schoolId: scope.schoolId, orderId: order.id } });
    const orderStatus = afterLines.every((line) => line.receivedQuantityMilli >= line.quantityMilli) ? "RECEIVED" : "PARTIALLY_RECEIVED";
    await tx.purchaseOrder.update({ where: { id: order.id }, data: { status: orderStatus } });
    await tx.purchaseRequisition.update({ where: { id: order.requisitionId }, data: { status: orderStatus } });
    await audit(tx, scope, "GOODS_RECEIPT_POSTED", receipt.id, { receiptNo, lineCount: receiptLines.length, inventoryPosted: receiptInputs.filter((line) => line.accepted > 0n).length });
    return { ...receipt, lines: receiptLines };
  });
}

export async function createPurchaseReturnRequest(rawInput: unknown) {
  const input = purchaseReturnSchema.parse(rawInput);
  return runOperationsTransaction("procurement.return", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.purchaseReturn.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "procurement.return", prior.branchId);
      const saved = await tx.purchaseReturnLine.findMany({ where: { schoolId: scope.schoolId, returnId: prior.id }, orderBy: { receiptLineId: "asc" } });
      const supplied = [...input.lines].sort((a, b) => a.receiptLineId.localeCompare(b.receiptLineId));
      const same = saved.length === supplied.length && saved.every((line, index) => line.receiptLineId === supplied[index]?.receiptLineId && line.quantityMilli === parseQuantityMilli(supplied[index]!.quantity));
      if (prior.orderId !== input.orderId || prior.receiptId !== input.receiptId || prior.reason !== input.reason || prior.vendorConfirmation !== (input.vendorConfirmation ?? null) || prior.replacementExpected !== input.replacementExpected || prior.creditNoteReference !== (input.creditNoteReference ?? null) || !same) throw new OperationsServiceError("Idempotency key was used for a different purchase return.", 409, "IDEMPOTENCY_CONFLICT");
      return { ...prior, lines: saved.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
    }
    const receipt = await tx.goodsReceipt.findFirst({ where: { id: input.receiptId, schoolId: scope.schoolId, orderId: input.orderId, status: "POSTED" } });
    const order = await tx.purchaseOrder.findFirst({ where: { id: input.orderId, schoolId: scope.schoolId } });
    if (!receipt || !order) throw new OperationsServiceError("A posted receipt linked to the specified purchase order is required.", 404, "RETURN_RECEIPT_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "procurement.return", order.branchId);
    await assertOperationsBranchAccess(tx, scope, "procurement.return", receipt.branchId);
    const returnInputs = [] as Array<{ receiptLineId: string; quantityMilli: bigint }>;
    const sortedIds = input.lines.map((line) => line.receiptLineId).sort();
    await tx.$queryRaw`SELECT "id" FROM "goods_receipt_lines" WHERE "school_id" = ${scope.schoolId}::uuid AND "receipt_id" = ${receipt.id}::uuid AND "id" = ANY(${sortedIds}::uuid[]) ORDER BY "id" FOR UPDATE`;
    for (const supplied of input.lines) {
      const line = await tx.goodsReceiptLine.findFirst({ where: { id: supplied.receiptLineId, schoolId: scope.schoolId, receiptId: receipt.id } });
      if (!line || line.acceptedQuantityMilli <= 0n) throw new OperationsServiceError("Each return line must refer to accepted goods on this receipt.", 409, "RETURN_LINE_NOT_ACCEPTED");
      const active = await tx.$queryRaw<Array<{ quantity: bigint }>>`SELECT COALESCE(SUM(prl."quantity_milli"),0)::bigint AS "quantity" FROM "purchase_return_lines" prl JOIN "purchase_returns" pr ON pr."id" = prl."return_id" AND pr."school_id" = prl."school_id" WHERE prl."school_id" = ${scope.schoolId}::uuid AND prl."receipt_line_id" = ${line.id}::uuid AND pr."status" IN ('REQUESTED'::"PurchaseReturnStatus", 'POSTED'::"PurchaseReturnStatus")`;
      const quantityMilli = parseQuantityMilli(supplied.quantity);
      if ((active[0]?.quantity ?? 0n) + quantityMilli > line.acceptedQuantityMilli) throw new OperationsServiceError("Return quantity exceeds accepted quantity remaining on this receipt line.", 409, "RETURN_EXCEEDS_ACCEPTED");
      returnInputs.push({ receiptLineId: line.id, quantityMilli });
    }
    const returnNo = await nextTenantNumber(tx, numberContext({ ...scope, branchId: receipt.branchId }), { seriesKey: "OPS_PURCHASE_RETURN", prefix: "PR-", padding: 6 });
    const record = await tx.purchaseReturn.create({ data: { schoolId: scope.schoolId, branchId: receipt.branchId, returnNo, orderId: order.id, receiptId: receipt.id, reason: input.reason, vendorConfirmation: input.vendorConfirmation, replacementExpected: input.replacementExpected, creditNoteReference: input.creditNoteReference, requestedByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    const lines = await Promise.all(returnInputs.map((line) => tx.purchaseReturnLine.create({ data: { schoolId: scope.schoolId, branchId: receipt.branchId, returnId: record.id, receiptLineId: line.receiptLineId, quantityMilli: line.quantityMilli } })));
    await audit(tx, scope, "PROCUREMENT_RETURN_REQUESTED", record.id, { returnNo, lineCount: lines.length, replacementExpected: input.replacementExpected });
    return { ...record, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
  });
}

export async function listPurchaseReturns(input: { limit?: number; status?: string } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("procurement.view", async (tx, scope) => {
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
    const hasSchoolScope = summary.grants.some((grant) => grant.permissionKey === "procurement.view" && grant.scopes.includes("SCHOOL"));
    let branchFilter: Prisma.PurchaseReturnWhereInput = {};
    if (scope.branchId) branchFilter = hasSchoolScope ? { OR: [{ branchId: scope.branchId }, { branchId: null }] } : { branchId: scope.branchId };
    else if (!hasSchoolScope) {
      const memberships = await tx.branchMembership.findMany({ where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true }, select: { branchId: true } });
      branchFilter = { branchId: { in: memberships.map((entry) => entry.branchId) } };
    }
    const rows = await tx.purchaseReturn.findMany({ where: { schoolId: scope.schoolId, ...branchFilter, ...(input.status ? { status: input.status as never } : {}) }, orderBy: [{ createdAt: "desc" }], take: limit });
    const ids = rows.map((row) => row.id);
    const lines = ids.length ? await tx.purchaseReturnLine.findMany({ where: { schoolId: scope.schoolId, returnId: { in: ids } }, orderBy: { receiptLineId: "asc" } }) : [];
    return rows.map((row) => ({ ...row, lines: lines.filter((line) => line.returnId === row.id).map((line) => ({ ...line, ...qty(line.quantityMilli) })) }));
  });
}

export async function decidePurchaseReturn(returnId: string, rawInput: unknown) {
  const input = purchaseReturnDecisionSchema.parse(rawInput);
  return runOperationsTransaction("procurement.return", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "purchase_returns" WHERE "id" = ${returnId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const record = await tx.purchaseReturn.findFirst({ where: { id: returnId, schoolId: scope.schoolId } });
    if (!record) throw new OperationsServiceError("Purchase return was not found.", 404, "PURCHASE_RETURN_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "procurement.return", record.branchId);
    if (record.status !== "REQUESTED") throw new OperationsServiceError("Only requested purchase returns can be decided.", 409, "PURCHASE_RETURN_NOT_PENDING");
    if (record.requestedByUserId === scope.actor.userId) throw new OperationsServiceError("A return requester cannot approve their own request.", 403, "SEPARATION_OF_DUTIES");
    const lines = await tx.purchaseReturnLine.findMany({ where: { schoolId: scope.schoolId, returnId: record.id }, orderBy: { receiptLineId: "asc" } });
    if (input.decision === "APPROVE") {
      const receipt = await tx.goodsReceipt.findFirst({ where: { id: record.receiptId, schoolId: scope.schoolId, orderId: record.orderId, status: "POSTED" } });
      const order = await tx.purchaseOrder.findFirst({ where: { id: record.orderId, schoolId: scope.schoolId } });
      if (!receipt || !order) throw new OperationsServiceError("The linked receipt or purchase order is unavailable.", 409, "RETURN_SOURCE_UNAVAILABLE");
      await assertOperationsBranchAccess(tx, scope, "procurement.return", order.branchId);
      for (const line of lines) {
        await tx.$queryRaw`SELECT "id" FROM "goods_receipt_lines" WHERE "id" = ${line.receiptLineId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
        const receiptLine = await tx.goodsReceiptLine.findFirst({ where: { id: line.receiptLineId, schoolId: scope.schoolId, receiptId: receipt.id } });
        if (!receiptLine || receiptLine.acceptedQuantityMilli <= 0n) throw new OperationsServiceError("A return line no longer points to accepted goods.", 409, "RETURN_LINE_NOT_ACCEPTED");
        const active = await tx.$queryRaw<Array<{ quantity: bigint }>>`SELECT COALESCE(SUM(prl."quantity_milli"),0)::bigint AS "quantity" FROM "purchase_return_lines" prl JOIN "purchase_returns" pr ON pr."id" = prl."return_id" AND pr."school_id" = prl."school_id" WHERE prl."school_id" = ${scope.schoolId}::uuid AND prl."receipt_line_id" = ${receiptLine.id}::uuid AND pr."status" IN ('REQUESTED'::"PurchaseReturnStatus", 'POSTED'::"PurchaseReturnStatus")`;
        if ((active[0]?.quantity ?? 0n) > receiptLine.acceptedQuantityMilli) throw new OperationsServiceError("Accepted quantity has already been returned.", 409, "RETURN_EXCEEDS_ACCEPTED");
        const orderLine = await tx.purchaseOrderLine.findFirst({ where: { id: receiptLine.orderLineId, schoolId: scope.schoolId, orderId: order.id } });
        if (!orderLine) throw new OperationsServiceError("Purchase order line is unavailable.", 409, "RETURN_ORDER_LINE_NOT_FOUND");
        const item = await tx.inventoryItem.findFirst({ where: { id: orderLine.itemId, schoolId: scope.schoolId }, select: { unitCode: true } });
        if (!item) throw new OperationsServiceError("Returned inventory item is unavailable.", 409, "RETURN_ITEM_NOT_FOUND");
        await postMovementInTransaction(tx, scope, { itemId: orderLine.itemId, warehouseId: receipt.warehouseId, batchId: receiptLine.batchId ?? undefined, movementType: "PURCHASE_RETURN", quantityMilli: line.quantityMilli, unitCode: item.unitCode, sourceType: "PURCHASE_RETURN", sourceId: record.id, idempotencyKey: `PR:${record.id}:${line.id}`, reason: `Vendor return ${record.returnNo}: ${record.reason}` });
      }
    }
    const status = input.decision === "APPROVE" ? "POSTED" : "REJECTED";
    const updated = await tx.purchaseReturn.update({ where: { id: record.id }, data: { status, decidedByUserId: scope.actor.userId, decidedAt: new Date() } });
    await audit(tx, scope, `PROCUREMENT_RETURN_${input.decision}D`, record.id, { returnNo: record.returnNo, reason: input.reason, lineCount: lines.length, inventoryPosted: input.decision === "APPROVE" });
    return { ...updated, lines: lines.map((line) => ({ ...line, ...qty(line.quantityMilli) })) };
  });
}
