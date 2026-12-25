import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  assertTransportCapacity,
  assertVehicleCanBeScheduled,
  createRouteSchema,
  sortAndValidateStops,
  verifyTrackingEvent,
  vehicleDocumentSchema,
} from "../src/transport/index";
import {
  assertBedAllocationAvailable,
  assertStudentReleaseAuthorized,
  createHostelRoomSchema,
  intervalsOverlap,
} from "../src/hostel/index";
import {
  formatQuantityMilli,
  parseQuantityMilli,
  assertStockIssueAvailable,
  createBalancedTransfer,
  stockBalance,
  inventoryReorderRuleSchema,
  stockMovementSchema,
  inventoryExpiryReportQuerySchema,
} from "../src/inventory/index";
import {
  assertProcurementSeparationOfDuties,
  assertReceiptWithinOutstandingQuantity,
  goodsReceiptSchema,
  purchaseReturnSchema,
  purchaseRequisitionSchema,
} from "../src/procurement/index";
import { assertAssetNotAlreadyAssigned, assetWorkOrderCompletionSchema } from "../src/assets/index";
import {
  appointmentTransitionSchema,
  assertAppointmentTransition,
  assertStudentRelease,
  assertVisitorCanCheckOut,
  findAppointmentConflict,
  formatSchoolDateTime,
  getSchoolDateIso,
  guardianPickupRequestSchema,
  toSchoolDateTimeIso,
  visitorCheckInSchema,
} from "../src/front-office/index";

describe("Phase 24 operational integrity rules", () => {
  it("converts and formats school-local dates and appointment times without using the device timezone", () => {
    expect(toSchoolDateTimeIso("2026-12-23 11:30", "Asia/Kolkata")).toBe("2026-12-23T06:00:00.000Z");
    expect(toSchoolDateTimeIso("2026-12-23T11:30:45", "Asia/Kolkata")).toBe("2026-12-23T06:00:45.000Z");
    expect(getSchoolDateIso(new Date("2026-12-24T19:00:00.000Z"), "Asia/Kolkata")).toBe("2026-12-25");
    expect(formatSchoolDateTime("2026-12-23T06:00:00.000Z", "Asia/Kolkata", "en-GB")).toContain("23 Dec 2026");
    expect(toSchoolDateTimeIso("2026-02-30 11:30", "Asia/Kolkata")).toBeNull();
    expect(toSchoolDateTimeIso("2026-03-29 02:30", "Europe/Berlin")).toBeNull();
    expect(toSchoolDateTimeIso("2026-12-23 11:30", "Not/A-Timezone")).toBeNull();
  });

  it("blocks only same-host appointments within the conflict window and ignores terminal appointments", () => {
    const target = "2026-12-23T06:00:00.000Z";
    const appointment = { hostEmployeeId: "host-a", scheduledAt: "2026-12-23T06:15:00.000Z", status: "REQUESTED" };
    expect(findAppointmentConflict([appointment], "host-a", target)).toBe(appointment);
    expect(findAppointmentConflict([appointment], "host-b", target)).toBeNull();
    expect(findAppointmentConflict([{ ...appointment, status: "CANCELLED" }], "host-a", target)).toBeNull();
    expect(findAppointmentConflict([{ ...appointment, status: "NO_SHOW" }], "host-a", target)).toBeNull();
    expect(findAppointmentConflict([{ ...appointment, status: "COMPLETED" }], "host-a", target)).toBeNull();
    expect(findAppointmentConflict([{ ...appointment, scheduledAt: "2026-12-23T06:30:00.000Z" }], "host-a", target)).toBeNull();
  });

  it("orders route stops and enforces vehicle availability and capacity", () => {
    expect(
      sortAndValidateStops([
        { stopOrder: 2, name: "B" },
        { stopOrder: 1, name: "A" },
      ]).map((x) => x.name),
    ).toEqual(["A", "B"]);
    expect(() => sortAndValidateStops([{ stopOrder: 1 }, { stopOrder: 3 }])).toThrow(/contiguous/);
    expect(() => assertVehicleCanBeScheduled("OUT_OF_SERVICE")).toThrow(/cannot be scheduled/);
    expect(() =>
      assertTransportCapacity({ capacity: 40, activePassengers: 39, requestedSeats: 2 }),
    ).toThrow(/exceeded/);
  });

  it("rejects duplicate route order and duplicate service days at validation", () => {
    const uuid = "00000000-0000-4000-8000-000000000001";
    const parsed = createRouteSchema.safeParse({
      vehicleId: uuid,
      code: "R-01",
      name: "North Campus",
      serviceDays: [1, 1],
      effectiveFrom: "2026-01-01",
      stops: [
        { code: "A", name: "Stop A", stopOrder: 1 },
        { code: "B", name: "Stop B", stopOrder: 1 },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("verifies authenticated fresh tracking events with constant-time signature comparison", () => {
    const now = new Date("2026-05-01T10:00:00.000Z");
    const event = {
      deviceId: "device-1",
      vehicleId: "vehicle-1",
      recordedAt: now,
      latitude: 28.6,
      longitude: 77.2,
      nonce: "nonce-value-0001",
    };
    const canonical = [
      event.deviceId,
      event.vehicleId,
      event.recordedAt.toISOString(),
      String(event.latitude),
      String(event.longitude),
      event.nonce,
    ].join("\n");
    const signature = createHmac("sha256", "secret").update(canonical).digest("hex");
    expect(verifyTrackingEvent({ event, signature, secret: "secret", now })).toBe(true);
    expect(verifyTrackingEvent({ event, signature, secret: "wrong", now })).toBe(false);
    expect(
      verifyTrackingEvent({
        event: { ...event, recordedAt: new Date(now.getTime() - 6 * 60_000) },
        signature,
        secret: "secret",
        now,
      }),
    ).toBe(false);
  });

  it("validates vehicle document dates and supported categories", () => {
    const input = {
      vehicleId: "00000000-0000-4000-8000-000000000021",
      documentType: "INSURANCE",
      issuedAt: "2026-01-01",
      expiresAt: "2027-01-01",
    };
    expect(vehicleDocumentSchema.safeParse(input).success).toBe(true);
    expect(vehicleDocumentSchema.safeParse({ ...input, expiresAt: "2025-12-31" }).success).toBe(
      false,
    );
    expect(vehicleDocumentSchema.safeParse({ ...input, documentType: "UNKNOWN" }).success).toBe(
      false,
    );
  });

  it("detects overlapping bed allocations and requires every child-release safeguard", () => {
    const a = { start: new Date("2026-01-01"), end: new Date("2026-05-01") };
    const b = { start: new Date("2026-04-30"), end: null };
    expect(intervalsOverlap(a, b)).toBe(true);
    expect(() => assertBedAllocationAvailable({ requested: b, existing: [a] })).toThrow(
      /overlapping/,
    );
    expect(
      intervalsOverlap(
        { start: new Date("2026-05-01"), end: new Date("2026-05-02") },
        { start: new Date("2026-05-02"), end: null },
      ),
    ).toBe(true);
    expect(
      createHostelRoomSchema.safeParse({
        hostelId: "00000000-0000-4000-8000-000000000001",
        code: "101",
        capacity: 2,
        bedCodes: ["A"],
      }).success,
    ).toBe(false);
    expect(() =>
      assertStudentReleaseAuthorized({
        guardianAuthorizationVerified: true,
        pickupPersonVerified: false,
        approvedByStaff: true,
        passApproved: true,
      }),
    ).toThrow(/requires/);
    expect(() =>
      assertStudentRelease({
        guardianLinkVerified: false,
        consentVerified: true,
        pickupIdentityVerified: true,
        staffApprovalVerified: true,
      }),
    ).toThrow(/denied/);
  });

  it("calculates inventory from a movement ledger and prevents negative stock or unbalanced transfers", () => {
    const balance = stockBalance([
      { movementType: "RECEIPT", quantity: 100 },
      { movementType: "ISSUE", quantity: 35 },
      { movementType: "RETURN", quantity: 5 },
    ]);
    expect(balance).toBe(70);
    expect(() => assertStockIssueAvailable({ onHand: balance, requested: 71 })).toThrow(
      /Insufficient stock/,
    );
    expect(
      createBalancedTransfer({
        sourceWarehouseId: "a",
        destinationWarehouseId: "b",
        productId: "p",
        quantity: 7,
      }).map((x) => x.quantity),
    ).toEqual([7, 7]);
    expect(() =>
      createBalancedTransfer({
        sourceWarehouseId: "a",
        destinationWarehouseId: "a",
        productId: "p",
        quantity: 7,
      }),
    ).toThrow(/differ/);
    expect(parseQuantityMilli("12.375")).toBe(12375n);
    expect(formatQuantityMilli(12375n)).toBe("12.375");
    expect(formatQuantityMilli(-1000n)).toBe("-1");
  });

  it("requires procurement separation and keeps partial receipts within the order", () => {
    expect(() =>
      assertProcurementSeparationOfDuties({ requesterId: "same", approverId: "same" }),
    ).toThrow(/cannot approve/);
    expect(() =>
      assertReceiptWithinOutstandingQuantity({
        orderedQuantity: 20,
        previouslyReceived: 18,
        thisReceipt: 3,
      }),
    ).toThrow(/exceeds/);
    expect(() =>
      assertReceiptWithinOutstandingQuantity({
        orderedQuantity: 20,
        previouslyReceived: 18,
        thisReceipt: 2,
      }),
    ).not.toThrow();
  });

  it("blocks conflicting asset assignments and invalid visitor checkout", () => {
    expect(() => assertAssetNotAlreadyAssigned({ activeAssignmentCount: 1 })).toThrow(
      /already has/,
    );
    expect(() => assertVisitorCanCheckOut({ status: "CHECKED_OUT" })).toThrow(
      /currently checked-in/,
    );
  });

  it("validates purchase quantities and requires a complete order receipt", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const request = {
      departmentName: "Science",
      reason: "Lab replenishment",
      currency: "INR",
      idempotencyKey: "req-key-0001",
      lines: [{ itemId: id, description: "Glass beakers", quantity: "12.5" }],
    };
    expect(purchaseRequisitionSchema.safeParse(request).success).toBe(true);
    expect(
      purchaseRequisitionSchema.safeParse({
        ...request,
        lines: [{ ...request.lines[0], quantity: "0" }],
      }).success,
    ).toBe(false);
    const receipt = {
      orderId: id,
      warehouseId: "00000000-0000-4000-8000-000000000002",
      idempotencyKey: "receipt-key-001",
      lines: [
        {
          purchaseOrderLineId: "00000000-0000-4000-8000-000000000003",
          acceptedQuantity: "2",
          damagedQuantity: "1",
          batchNumber: "B-24",
          expiresAt: "2027-01-01",
        },
      ],
    };
    expect(goodsReceiptSchema.safeParse(receipt).success).toBe(true);
    expect(
      goodsReceiptSchema.safeParse({
        ...receipt,
        lines: [{ ...receipt.lines[0], expiresAt: undefined }],
      }).success,
    ).toBe(false);
  });

  it("requires unique accepted receipt lines and positive purchase return quantities", () => {
    const receiptLineId = "00000000-0000-4000-8000-000000000011";
    const valid = {
      orderId: "00000000-0000-4000-8000-000000000012",
      receiptId: "00000000-0000-4000-8000-000000000013",
      reason: "Damaged packaging confirmed by vendor",
      idempotencyKey: "return-key-0001",
      lines: [{ receiptLineId, quantity: "1.25" }],
    };
    expect(purchaseReturnSchema.safeParse(valid).success).toBe(true);
    expect(
      purchaseReturnSchema.safeParse({ ...valid, lines: [{ receiptLineId, quantity: "0" }] })
        .success,
    ).toBe(false);
    expect(
      purchaseReturnSchema.safeParse({ ...valid, lines: [...valid.lines, ...valid.lines] }).success,
    ).toBe(false);
  });

  it("enforces a one-way appointment lifecycle and reasoned cancellation", () => {
    expect(appointmentTransitionSchema.safeParse({ status: "CANCELLED" }).success).toBe(false);
    expect(
      appointmentTransitionSchema.safeParse({ status: "CANCELLED", reason: "Host unavailable" })
        .success,
    ).toBe(true);
    expect(() => assertAppointmentTransition("REQUESTED", "COMPLETED")).toThrow(
      /cannot transition/,
    );
    expect(() => assertAppointmentTransition("CONFIRMED", "COMPLETED")).not.toThrow();
    expect(() => assertAppointmentTransition("COMPLETED", "CONFIRMED")).toThrow(
      /cannot transition/,
    );
  });

  it("requires inventory issue approvals and sane reorder thresholds", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const movement = {
      warehouseId: id,
      itemId: "00000000-0000-4000-8000-000000000002",
      movementType: "STOCK_ISSUE",
      quantity: "1",
      unitCode: "EA",
      sourceType: "MANUAL",
      sourceId: "request-1",
      idempotencyKey: "movement-key-1",
    };
    expect(stockMovementSchema.safeParse(movement).success).toBe(false);
    const rule = {
      itemId: movement.itemId,
      warehouseId: id,
      minimumQuantity: "2",
      reorderPoint: "1",
      preferredOrder: "5",
      maximumQuantity: "10",
    };
    expect(inventoryReorderRuleSchema.safeParse(rule).success).toBe(false);
    expect(inventoryReorderRuleSchema.safeParse({ ...rule, reorderPoint: "3" }).success).toBe(true);
  });

  it("bounds expiry report horizon and row limits", () => {
    expect(inventoryExpiryReportQuerySchema.parse({ days: "90", limit: "25" })).toEqual({
      days: 90,
      limit: 25,
    });
    expect(inventoryExpiryReportQuerySchema.parse({})).toEqual({ days: 30, limit: 50 });
    expect(inventoryExpiryReportQuerySchema.safeParse({ days: "181" }).success).toBe(false);
    expect(inventoryExpiryReportQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });

  it("requires completion notes and permits pickup only through the guardian request contract", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    expect(assetWorkOrderCompletionSchema.safeParse({ status: "COMPLETED" }).success).toBe(false);
    expect(
      assetWorkOrderCompletionSchema.safeParse({
        status: "COMPLETED",
        completionNotes: "Replaced damaged cable.",
      }).success,
    ).toBe(true);
    const pickup = {
      studentId: id,
      pickupPersonName: "Asha Mehta",
      reason: "Medical appointment",
      idempotencyKey: "pickup-key-0001",
    };
    expect(guardianPickupRequestSchema.safeParse(pickup).success).toBe(true);
    expect(
      guardianPickupRequestSchema.safeParse({ ...pickup, staffApprovalConfirmed: true }).success,
    ).toBe(false);
    expect(
      visitorCheckInSchema.safeParse({
        visitorName: "Asha Mehta",
        purpose: "Collect documents",
        idempotencyKey: "visitor-key-0001",
      }).success,
    ).toBe(true);
  });
});
