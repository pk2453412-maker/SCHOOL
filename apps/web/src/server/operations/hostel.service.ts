import "server-only";
import { assertHostelAccess, hostelAccess } from "./hostel-access";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import {
  assertBedAllocationAvailable,
  createHostelSchema,
  createHostelRoomSchema,
  hostelAllocationSchema,
  hostelGatePassSchema,
  hostelLeaveDecisionSchema,
  hostelLeaveRequestSchema,
  isParentConsentStaleAfterEdit,
  markHostelAttendanceSchema,
  releaseHostelGatePassSchema,
} from "@arclivo/operations/hostel";
import { queueHostelInAppNotice } from "./hostel-notifications";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import {
  assertOperationsBranchAccess,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  runOperationsTransaction,
  type OperationsTransactionScope,
} from "./operations-auth";

function dateAtUtcStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function overlapsWhere(start: Date, end: Date | null) {
  return {
    effectiveFrom: { lte: end ?? new Date("9999-12-31T00:00:00.000Z") },
    OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: start } }],
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function recordHostelAudit(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, string | number | boolean | null>;
  },
) {
  const { writeAuditEvent } = await import("@arclivo/database/audit");
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actor.userId,
      actorMembershipId: scope.actor.membershipId!,
    },
    {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? {},
    },
  );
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
  if (scope.branchId)
    return { OR: [...(hasSchoolScope ? [{ branchId: null }] : []), { branchId: scope.branchId }] };
  if (hasSchoolScope) return {};
  const branchMemberships = await tx.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  return { branchId: { in: branchMemberships.map((item) => item.branchId) } };
}

function normalizedBuildingCode(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32)
      .toUpperCase() || "MAIN"
  );
}

export async function listHostels(input: { cursor?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("hostel.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "hostel.view");
    const assigned = await hostelAccess(tx, scope);
    return tx.hostel.findMany({
      where: {
        schoolId: scope.schoolId,
        ...visibility,
        id: { in: assigned.hostelIds },
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ name: "asc" }],
      take: limit,
      select: {
        id: true,
        branchId: true,
        code: true,
        name: true,
        accommodationCategory: true,
        genderPolicy: true,
        approvedCapacity: true,
        status: true,
      },
    });
  });
}

export async function createHostel(rawInput: unknown) {
  const input = createHostelSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction(
    "hostel.manage_rooms",
    async (tx, scope) => {
      const hostel = await tx.hostel.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId === undefined ? scope.branchId : input.branchId,
          code: input.code,
          name: input.name,
          accommodationCategory: input.accommodationCategory,
          genderPolicy: input.genderPolicy,
          approvedCapacity: input.approvedCapacity,
        },
      });
      await recordHostelAudit(tx, scope, {
        action: "HOSTEL_CREATED",
        entityType: "Hostel",
        entityId: hostel.id,
      });
      return hostel;
    },
    { requestedBranchId },
  );
}

export async function createHostelRoom(rawInput: unknown) {
  const input = createHostelRoomSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction(
    "hostel.manage_rooms",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, "hostel-facility:" + input.hostelId);
      const hostel = await tx.hostel.findFirst({
        where: { id: input.hostelId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, approvedCapacity: true, status: true },
      });
      if (!hostel)
        throw new OperationsServiceError("Hostel was not found.", 404, "HOSTEL_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "hostel.manage_rooms", hostel.branchId);
      await assertHostelAccess(tx, scope, "hostel.manage_rooms", hostel.id, undefined, true);
      if (hostel.status !== "ACTIVE")
        throw new OperationsServiceError(
          "Rooms cannot be added to a closed or unavailable hostel.",
          409,
          "HOSTEL_NOT_ACTIVE",
        );
      await tx.$queryRaw`SELECT "id" FROM "hostels" WHERE "id" = ${hostel.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const roomBedCount = await tx.hostelRoom.aggregate({
        where: { schoolId: scope.schoolId, hostelId: hostel.id },
        _sum: { approvedOccupancy: true },
      });
      const currentApprovedCapacity = roomBedCount._sum.approvedOccupancy ?? 0;
      if (currentApprovedCapacity + input.capacity > hostel.approvedCapacity)
        throw new OperationsServiceError(
          "Room beds would exceed this hostel's approved capacity.",
          409,
          "HOSTEL_CAPACITY_EXCEEDED",
        );
      const buildingCode = normalizedBuildingCode(input.buildingName);
      const building = input.buildingId
        ? await tx.hostelBuilding.findFirst({
            where: { id: input.buildingId, schoolId: scope.schoolId, hostelId: hostel.id },
          })
        : await tx.hostelBuilding.upsert({
            where: {
              schoolId_hostelId_code: {
                schoolId: scope.schoolId,
                hostelId: hostel.id,
                code: buildingCode,
              },
            },
            create: {
              schoolId: scope.schoolId,
              branchId: hostel.branchId,
              hostelId: hostel.id,
              code: buildingCode,
              name: input.buildingName,
            },
            update: {},
          });
      if (!building || building.status !== "ACTIVE")
        throw new OperationsServiceError(
          "Select an active building in this hostel.",
          409,
          "BUILDING_UNAVAILABLE",
        );
      const floor = input.floorId
        ? await tx.hostelFloor.findFirst({
            where: {
              id: input.floorId,
              schoolId: scope.schoolId,
              hostelId: hostel.id,
              buildingId: building.id,
            },
          })
        : input.floor
          ? await tx.hostelFloor.upsert({
              where: {
                schoolId_buildingId_name: {
                  schoolId: scope.schoolId,
                  buildingId: building.id,
                  name: input.floor,
                },
              },
              create: {
                schoolId: scope.schoolId,
                branchId: hostel.branchId,
                hostelId: hostel.id,
                buildingId: building.id,
                name: input.floor,
              },
              update: {},
            })
          : null;
      if ((input.floorId && !floor) || (floor && floor.status !== "ACTIVE"))
        throw new OperationsServiceError(
          "Select an active floor in this building.",
          409,
          "FLOOR_UNAVAILABLE",
        );
      const buildingName = building.name;
      const room = await tx.hostelRoom.create({
        data: {
          schoolId: scope.schoolId,
          branchId: hostel.branchId,
          hostelId: hostel.id,
          buildingId: building.id,
          floorId: floor?.id,
          buildingName,
          floorName: floor?.name.slice(0, 32),
          roomNumber: input.code,
          roomType: input.roomType,
          facilities: input.facilities,
          approvedOccupancy: input.capacity,
        },
      });
      await tx.hostelBed.createMany({
        data: input.bedCodes.map((code) => ({
          schoolId: scope.schoolId,
          branchId: hostel.branchId,
          roomId: room.id,
          code,
        })),
      });
      await recordHostelAudit(tx, scope, {
        action: "HOSTEL_ROOM_CREATED",
        entityType: "HostelRoom",
        entityId: room.id,
        metadata: { bedCount: input.bedCodes.length, building: buildingName },
      });
      return {
        ...room,
        beds: input.bedCodes.map((code) => ({ code, status: "AVAILABLE" as const })),
      };
    },
    { requestedBranchId },
  );
}

export async function listHostelRooms(input: { hostelId?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("hostel.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "hostel.view");
    const assigned = await hostelAccess(tx, scope);
    const rooms = await tx.hostelRoom.findMany({
      where: {
        schoolId: scope.schoolId,
        ...visibility,
        id: { in: assigned.roomIds },
        ...(input.hostelId ? { hostelId: input.hostelId } : {}),
      },
      orderBy: [{ buildingName: "asc" }, { roomNumber: "asc" }],
      take: limit,
    });
    const beds = rooms.length
      ? await tx.hostelBed.findMany({
          where: { schoolId: scope.schoolId, roomId: { in: rooms.map((room) => room.id) } },
          orderBy: [{ code: "asc" }],
        })
      : [];
    return rooms.map((room) => ({ ...room, beds: beds.filter((bed) => bed.roomId === room.id) }));
  });
}

export async function allocateHostelBed(rawInput: unknown) {
  const input = hostelAllocationSchema.parse(rawInput);
  const start = dateAtUtcStart(input.effectiveFrom);
  const end = input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null;
  try {
    return await runOperationsTransaction("hostel.assign_beds", async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.hostelAllocation.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, "hostel.assign_beds", prior.branchId);
        await assertHostelAccess(tx, scope, "hostel.assign_beds", prior.hostelId, prior.roomId);
        if (
          prior.studentId !== input.studentId ||
          prior.bedId !== input.bedId ||
          prior.academicSessionId !== input.academicSessionId ||
          prior.effectiveFrom.getTime() !== start.getTime() ||
          prior.effectiveUntil?.getTime() !== end?.getTime()
        )
          throw new OperationsServiceError(
            "Idempotency key was used for a different bed allocation.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return prior;
      }
      await tx.$queryRaw`SELECT "id" FROM "students" WHERE "id" = ${input.studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "hostel_beds" WHERE "id" = ${input.bedId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const bed = await tx.hostelBed.findFirst({
        where: { id: input.bedId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, roomId: true, status: true },
      });
      if (!bed) throw new OperationsServiceError("Hostel bed was not found.", 404, "BED_NOT_FOUND");
      if (
        ["MAINTENANCE", "UNDER_MAINTENANCE", "INACTIVE", "OUT_OF_SERVICE", "RESERVED"].includes(
          bed.status,
        )
      )
        throw new OperationsServiceError("Bed is unavailable or reserved.", 409, "BED_UNAVAILABLE");
      await assertOperationsBranchAccess(tx, scope, "hostel.assign_beds", bed.branchId);
      const room = await tx.hostelRoom.findFirst({
        where: { id: bed.roomId, schoolId: scope.schoolId },
        select: {
          id: true,
          branchId: true,
          hostelId: true,
          buildingId: true,
          floorId: true,
          status: true,
        },
      });
      const hostel = room
        ? await tx.hostel.findFirst({
            where: { id: room.hostelId, schoolId: scope.schoolId },
            select: { id: true, branchId: true, status: true },
          })
        : null;
      if (!room || !hostel || room.status !== "ACTIVE" || hostel.status !== "ACTIVE")
        throw new OperationsServiceError(
          "This room is not available for resident allocations.",
          409,
          "ROOM_NOT_AVAILABLE",
        );
      await assertHostelAccess(tx, scope, "hostel.assign_beds", room.hostelId, room.id);
      await lockOperationsIdempotencyKey(tx, scope, "hostel-facility:" + room.hostelId);
      const roomStillOpen = await tx.hostelRoom.findFirst({
        where: { id: room.id, schoolId: scope.schoolId, status: "ACTIVE" },
      });
      if (!roomStillOpen)
        throw new OperationsServiceError("This room is unavailable.", 409, "ROOM_NOT_AVAILABLE");
      const building = await tx.hostelBuilding.findFirst({
        where: { id: room.buildingId, schoolId: scope.schoolId, status: "ACTIVE" },
      });
      if (
        room.floorId &&
        !(await tx.hostelFloor.findFirst({
          where: { id: room.floorId, schoolId: scope.schoolId, status: "ACTIVE" },
        }))
      )
        throw new OperationsServiceError("Floor is unavailable.", 409, "FLOOR_UNAVAILABLE");
      if (!building)
        throw new OperationsServiceError("Building is unavailable.", 409, "BUILDING_UNAVAILABLE");
      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: input.studentId,
          academicSessionId: input.academicSessionId,
          status: "ACTIVE",
        },
        select: { branchId: true },
      });
      if (!enrollment)
        throw new OperationsServiceError(
          "Student does not have an active enrollment in the selected session.",
          409,
          "STUDENT_NOT_ELIGIBLE",
        );
      if (hostel.branchId && enrollment.branchId !== hostel.branchId)
        throw new OperationsServiceError(
          "Student enrollment and hostel must belong to the same branch.",
          409,
          "BRANCH_MISMATCH",
        );
      const overlap = overlapsWhere(start, end);
      const bedAllocations = await tx.hostelAllocation.findMany({
        where: { schoolId: scope.schoolId, bedId: bed.id, status: "ACTIVE", ...overlap },
        select: { effectiveFrom: true, effectiveUntil: true },
      });
      try {
        assertBedAllocationAvailable({
          requested: { start, end },
          existing: bedAllocations.map((allocation) => ({
            start: allocation.effectiveFrom,
            end: allocation.effectiveUntil,
          })),
        });
      } catch {
        throw new OperationsServiceError(
          "Bed already has a resident during part of this date range.",
          409,
          "BED_DATE_CONFLICT",
        );
      }
      const studentConflict = await tx.hostelAllocation.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: input.studentId,
          academicSessionId: input.academicSessionId,
          status: "ACTIVE",
          ...overlap,
        },
        select: { id: true },
      });
      if (studentConflict)
        throw new OperationsServiceError(
          "Student already has a hostel bed during part of this date range.",
          409,
          "STUDENT_DATE_CONFLICT",
        );
      const allocation = await tx.hostelAllocation.create({
        data: {
          schoolId: scope.schoolId,
          branchId: hostel.branchId,
          hostelId: hostel.id,
          roomId: room.id,
          bedId: bed.id,
          studentId: input.studentId,
          academicSessionId: input.academicSessionId,
          effectiveFrom: start,
          effectiveUntil: end,
          idempotencyKey: input.idempotencyKey,
          allocatedByUserId: scope.actor.userId,
        },
      });
      const today = dateAtUtcStart(new Date().toISOString().slice(0, 10));
      await tx.hostelBed.update({
        where: { id: bed.id },
        data: { status: start > today ? "RESERVED" : "OCCUPIED" },
      });
      await recordHostelAudit(tx, scope, {
        action: "HOSTEL_BED_ALLOCATED",
        entityType: "HostelAllocation",
        entityId: allocation.id,
        metadata: { bedId: bed.id },
      });
      return allocation;
    });
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "Student already has an active hostel allocation for this session.",
        409,
        "ACTIVE_HOSTEL_ALLOCATION_EXISTS",
      );
    throw error;
  }
}

export async function listHostelAllocations(input: { hostelId?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("hostel.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "hostel.view");
    const assigned = await hostelAccess(tx, scope);
    return tx.hostelAllocation.findMany({
      where: {
        schoolId: scope.schoolId,
        ...visibility,
        roomId: { in: assigned.roomIds },
        ...(input.hostelId ? { hostelId: input.hostelId } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
    });
  });
}

export async function listHostelLeaveRequests(
  input: { status?: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"; limit?: number } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "hostel.manage_residents");
    const assigned = await hostelAccess(tx, scope);
    const residentIds = (
      await tx.hostelAllocation.findMany({
        where: { schoolId: scope.schoolId, roomId: { in: assigned.roomIds } },
        select: { id: true },
      })
    ).map((a) => a.id);
    return tx.hostelLeaveRequest.findMany({
      where: {
        schoolId: scope.schoolId,
        ...visibility,
        allocationId: { in: residentIds },
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ departureAt: "asc" }],
      take: limit,
    });
  });
}

export async function listHostelGatePasses(
  input: {
    status?: "APPROVED" | "RELEASED" | "RETURNED" | "EXPIRED" | "CANCELLED";
    limit?: number;
  } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "hostel.manage_residents");
    const assigned = await hostelAccess(tx, scope);
    const residentIds = (
      await tx.hostelAllocation.findMany({
        where: { schoolId: scope.schoolId, roomId: { in: assigned.roomIds } },
        select: { id: true },
      })
    ).map((a) => a.id);
    const leaveIds = (
      await tx.hostelLeaveRequest.findMany({
        where: { schoolId: scope.schoolId, allocationId: { in: residentIds } },
        select: { id: true },
      })
    ).map((l) => l.id);
    return tx.hostelGatePass.findMany({
      where: {
        schoolId: scope.schoolId,
        ...visibility,
        leaveRequestId: { in: leaveIds },
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
    });
  });
}

export async function completeHostelAllocation(allocationId: string) {
  return runOperationsTransaction("hostel.assign_beds", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "hostel_allocations" WHERE "id" = ${allocationId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const allocation = await tx.hostelAllocation.findFirst({
      where: { id: allocationId, schoolId: scope.schoolId },
    });
    if (!allocation)
      throw new OperationsServiceError(
        "Hostel allocation was not found.",
        404,
        "ALLOCATION_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "hostel.assign_beds", allocation.branchId);
    await assertHostelAccess(
      tx,
      scope,
      "hostel.assign_beds",
      allocation.hostelId,
      allocation.roomId,
    );
    if (allocation.effectiveFrom <= new Date())
      throw new OperationsServiceError(
        "Use the final clearance workflow for current residents.",
        409,
        "CLEARANCE_REQUIRED",
      );
    if (allocation.status !== "ACTIVE")
      throw new OperationsServiceError(
        "Only an active allocation can be completed.",
        409,
        "ALLOCATION_NOT_ACTIVE",
      );
    const today = dateAtUtcStart(new Date().toISOString().slice(0, 10));
    const isFuture = allocation.effectiveFrom > today;
    const updated = await tx.hostelAllocation.update({
      where: { id: allocation.id },
      data: isFuture
        ? { status: "CANCELLED" }
        : {
            status: "COMPLETED",
            effectiveUntil:
              allocation.effectiveUntil && allocation.effectiveUntil < today
                ? allocation.effectiveUntil
                : today,
          },
    });
    const future = await tx.hostelAllocation.findFirst({
      where: {
        schoolId: scope.schoolId,
        bedId: allocation.bedId,
        status: "ACTIVE",
        effectiveFrom: { gt: today },
      },
      orderBy: { effectiveFrom: "asc" },
      select: { id: true },
    });
    await tx.hostelBed.update({
      where: { id: allocation.bedId },
      data: { status: future ? "RESERVED" : "AVAILABLE" },
    });
    await recordHostelAudit(tx, scope, {
      action: isFuture ? "HOSTEL_ALLOCATION_CANCELLED" : "HOSTEL_ALLOCATION_COMPLETED",
      entityType: "HostelAllocation",
      entityId: allocation.id,
    });
    return updated;
  });
}

export async function markHostelAttendance(rawInput: unknown) {
  const input = markHostelAttendanceSchema.parse(rawInput);
  return runOperationsTransaction("hostel.mark_attendance", async (tx, scope) => {
    const allocation = await tx.hostelAllocation.findFirst({
      where: { id: input.allocationId, schoolId: scope.schoolId },
      select: {
        id: true,
        branchId: true,
        hostelId: true,
        roomId: true,
        studentId: true,
        status: true,
        effectiveFrom: true,
        effectiveUntil: true,
      },
    });
    if (!allocation)
      throw new OperationsServiceError(
        "Hostel allocation was not found.",
        404,
        "ALLOCATION_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "hostel.mark_attendance", allocation.branchId);
    await assertHostelAccess(
      tx,
      scope,
      "hostel.mark_attendance",
      allocation.hostelId,
      allocation.roomId,
    );
    const attendanceAt = dateAtUtcStart(input.attendanceAt);
    if (
      allocation.status !== "ACTIVE" ||
      allocation.effectiveFrom > attendanceAt ||
      (allocation.effectiveUntil && allocation.effectiveUntil < attendanceAt)
    )
      throw new OperationsServiceError(
        "Attendance date is outside the active hostel allocation.",
        409,
        "ATTENDANCE_OUTSIDE_ALLOCATION",
      );
    const record = await tx.hostelAttendance.upsert({
      where: {
        schoolId_allocationId_attendanceAt: {
          schoolId: scope.schoolId,
          allocationId: allocation.id,
          attendanceAt,
        },
      },
      create: {
        schoolId: scope.schoolId,
        branchId: allocation.branchId,
        hostelId: allocation.hostelId,
        allocationId: allocation.id,
        studentId: allocation.studentId,
        attendanceAt,
        status: input.status,
        remarks: input.remarks,
        markedByUserId: scope.actor.userId,
      },
      update: { status: input.status, remarks: input.remarks, markedByUserId: scope.actor.userId },
    });
    await recordHostelAudit(tx, scope, {
      action: "HOSTEL_ATTENDANCE_MARKED",
      entityType: "HostelAttendance",
      entityId: record.id,
      metadata: { status: input.status },
    });
    return record;
  });
}

export async function createGuardianHostelLeaveRequest(rawInput: unknown) {
  const input = hostelLeaveRequestSchema.parse(rawInput);
  const start = new Date(input.departureAt);
  const returnBy = new Date(input.returnBy);
  try {
    return await runOperationsTransaction("hostel.authorize_leave", async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.hostelLeaveRequest.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      const allocation = await tx.hostelAllocation.findFirst({
        where: { id: input.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
        select: {
          id: true,
          branchId: true,
          studentId: true,
          effectiveFrom: true,
          effectiveUntil: true,
        },
      });
      if (
        !allocation ||
        allocation.effectiveFrom > dateAtUtcStart(start.toISOString().slice(0, 10)) ||
        (allocation.effectiveUntil &&
          allocation.effectiveUntil < dateAtUtcStart(returnBy.toISOString().slice(0, 10)))
      )
        throw new OperationsServiceError(
          "Leave period must fall within an active resident allocation.",
          409,
          "LEAVE_OUTSIDE_ALLOCATION",
        );
      await assertOperationsBranchAccess(tx, scope, "hostel.authorize_leave", allocation.branchId);
      const account = await tx.guardianAccountLink.findFirst({
        where: {
          schoolId: scope.schoolId,
          userId: scope.actor.userId,
          membershipId: scope.actor.membershipId!,
          status: "ACTIVE",
        },
        select: { guardianId: true },
      });
      if (!account)
        throw new OperationsServiceError(
          "An active guardian account link is required to authorize leave.",
          403,
          "GUARDIAN_LINK_REQUIRED",
        );
      const relationship = await tx.studentGuardianRelationship.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: allocation.studentId,
          guardianId: account.guardianId,
          status: "ACTIVE",
          isAuthorizedPickup: true,
          verifiedAt: { not: null },
        },
        select: { id: true },
      });
      if (!relationship)
        throw new OperationsServiceError(
          "A verified guardian relationship with pickup authorization is required.",
          403,
          "GUARDIAN_NOT_AUTHORIZED",
        );
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, "hostel.authorize_leave", prior.branchId);
        if (
          prior.createdByUserId !== scope.actor.userId ||
          prior.allocationId !== input.allocationId ||
          prior.departureAt.getTime() !== start.getTime() ||
          prior.returnBy.getTime() !== returnBy.getTime() ||
          prior.reason !== input.reason ||
          prior.destination !== input.destination ||
          prior.guardianRelationshipId !== relationship.id
        )
          throw new OperationsServiceError(
            "Idempotency key was used for a different leave request.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return prior;
      }
      const request = await tx.hostelLeaveRequest.create({
        data: {
          schoolId: scope.schoolId,
          branchId: allocation.branchId,
          allocationId: allocation.id,
          studentId: allocation.studentId,
          guardianRelationshipId: relationship.id,
          reason: input.reason,
          destination: input.destination,
          departureAt: start,
          returnBy,
          guardianAuthorizedAt: new Date(),
          idempotencyKey: input.idempotencyKey,
          createdByUserId: scope.actor.userId,
        },
      });
      await recordHostelAudit(tx, scope, {
        action: "HOSTEL_LEAVE_REQUESTED_BY_GUARDIAN",
        entityType: "HostelLeaveRequest",
        entityId: request.id,
      });
      return request;
    });
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "Leave request idempotency key is already in use.",
        409,
        "IDEMPOTENCY_CONFLICT",
      );
    throw error;
  }
}

export async function approveHostelLeaveRequest(requestId: string, rawInput: unknown) {
  const input = hostelLeaveDecisionSchema.parse(rawInput);
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "hostel_leave_requests" WHERE "id" = ${requestId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const request = await tx.hostelLeaveRequest.findFirst({
      where: { id: requestId, schoolId: scope.schoolId },
    });
    if (!request)
      throw new OperationsServiceError(
        "Hostel leave request was not found.",
        404,
        "LEAVE_REQUEST_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "hostel.manage_residents", request.branchId);
    const assignedAllocation = await tx.hostelAllocation.findFirst({
      where: { id: request.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
    });
    if (!assignedAllocation)
      throw new OperationsServiceError("Active allocation required.", 409, "ALLOCATION_NOT_ACTIVE");
    await assertHostelAccess(
      tx,
      scope,
      "hostel.manage_residents",
      assignedAllocation.hostelId,
      assignedAllocation.roomId,
    );
    if (request.status !== "PENDING")
      throw new OperationsServiceError(
        "Only a pending leave request can be decided.",
        409,
        "LEAVE_REQUEST_NOT_PENDING",
      );
    if (input.decision === "APPROVED" && !request.guardianAuthorizedAt)
      throw new OperationsServiceError(
        "Guardian authorization is required before approval.",
        409,
        "GUARDIAN_AUTHORIZATION_REQUIRED",
      );
    if (input.decision === "APPROVED") {
      if (request.returnBy <= new Date())
        throw new OperationsServiceError("This leave request has expired.", 409, "LEAVE_EXPIRED");
      const verified = await tx.studentGuardianRelationship.findFirst({
        where: {
          id: request.guardianRelationshipId,
          schoolId: scope.schoolId,
          studentId: request.studentId,
          status: "ACTIVE",
          isAuthorizedPickup: true,
          verifiedAt: { not: null },
        },
      });
      if (!verified)
        throw new OperationsServiceError(
          "The approving guardian is no longer authorized for pickup.",
          403,
          "GUARDIAN_NOT_AUTHORIZED",
        );
    }
    const updated = await tx.hostelLeaveRequest.update({
      where: { id: request.id },
      data: {
        status: input.decision,
        approvedByUserId: scope.actor.userId,
        approvedAt: new Date(),
        decisionReason: input.reason,
      },
    });
    await recordHostelAudit(tx, scope, {
      action: `HOSTEL_LEAVE_${input.decision}`,
      entityType: "HostelLeaveRequest",
      entityId: request.id,
    });
    const rel = await tx.studentGuardianRelationship.findFirst({
      where: { id: request.guardianRelationshipId, schoolId: scope.schoolId },
      select: { guardianId: true },
    });
    if (rel) {
      const link = await tx.guardianAccountLink.findFirst({
        where: { schoolId: scope.schoolId, guardianId: rel.guardianId, status: "ACTIVE" },
        select: { userId: true },
      });
      if (link) {
        await queueHostelInAppNotice(tx, {
          schoolId: scope.schoolId,
          branchId: request.branchId,
          entityId: request.id,
          event: `leave-${input.decision.toLowerCase()}`,
          audience: "guardian",
          userIds: [link.userId],
        });
      }
    }
    return updated;
  });
}

export async function reviseHostelLeaveRequest(
  requestId: string,
  rawInput: { destination: string; reason: string; departureAt: string; returnBy: string },
) {
  const departureAt = new Date(rawInput.departureAt);
  const returnBy = new Date(rawInput.returnBy);
  if (!(returnBy > departureAt)) {
    throw new OperationsServiceError("Return time must follow departure time.", 400, "INVALID_DATES");
  }
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "hostel_leave_requests" WHERE "id" = ${requestId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const request = await tx.hostelLeaveRequest.findFirst({
      where: { id: requestId, schoolId: scope.schoolId },
    });
    if (!request) {
      throw new OperationsServiceError("Hostel leave request was not found.", 404, "LEAVE_REQUEST_NOT_FOUND");
    }
    if (request.status !== "PENDING") {
      throw new OperationsServiceError("Only pending leave requests can be revised.", 409, "LEAVE_REQUEST_NOT_PENDING");
    }
    const allocation = await tx.hostelAllocation.findFirst({
      where: { id: request.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
    });
    if (!allocation) {
      throw new OperationsServiceError("Active allocation required.", 409, "ALLOCATION_NOT_ACTIVE");
    }
    await assertHostelAccess(tx, scope, "hostel.manage_residents", allocation.hostelId, allocation.roomId);

    const stale = isParentConsentStaleAfterEdit({
      originalDepartureIso: request.departureAt.toISOString(),
      originalReturnIso: request.returnBy.toISOString(),
      originalDestination: request.destination,
      updatedDepartureIso: departureAt.toISOString(),
      updatedReturnIso: returnBy.toISOString(),
      updatedDestination: rawInput.destination,
    });
    const updated = await tx.hostelLeaveRequest.update({
      where: { id: request.id },
      data: {
        destination: rawInput.destination.trim(),
        reason: rawInput.reason.trim(),
        departureAt,
        returnBy,
        ...(stale ? { guardianAuthorizedAt: null } : {}),
      },
    });
    await recordHostelAudit(tx, scope, {
      action: "HOSTEL_LEAVE_REVISED",
      entityType: "HostelLeaveRequest",
      entityId: request.id,
      metadata: { consentInvalidated: stale },
    });
    return { leaveRequest: updated, consentInvalidated: stale };
  });
}

export async function createHostelGatePass(rawInput: unknown) {
  const input = hostelGatePassSchema.parse(rawInput);
  try {
    return await runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.hostelGatePass.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, "hostel.manage_residents", prior.branchId);
        const priorRequest = await tx.hostelLeaveRequest.findFirst({
          where: { id: prior.leaveRequestId, schoolId: scope.schoolId },
          select: { studentId: true, guardianRelationshipId: true },
        });
        if (
          !priorRequest ||
          prior.leaveRequestId !== input.leaveRequestId ||
          priorRequest.studentId !== input.studentId ||
          priorRequest.guardianRelationshipId !== input.guardianAuthorizationId ||
          prior.pickupGuardianRelationshipId !==
            (input.pickupGuardianRelationshipId ?? priorRequest.guardianRelationshipId) ||
          prior.pickupPersonName.toLocaleLowerCase("en-US") !==
            input.pickupPersonName.toLocaleLowerCase("en-US") ||
          prior.purpose !== input.purpose ||
          prior.validUntil.getTime() !== new Date(input.expectedReturnAt).getTime()
        )
          throw new OperationsServiceError(
            "Idempotency key was used for a different gate pass.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return prior;
      }
      const request = await tx.hostelLeaveRequest.findFirst({
        where: { id: input.leaveRequestId, schoolId: scope.schoolId },
      });
      if (!request)
        throw new OperationsServiceError(
          "Hostel leave request was not found.",
          404,
          "LEAVE_REQUEST_NOT_FOUND",
        );
      await assertOperationsBranchAccess(tx, scope, "hostel.manage_residents", request.branchId);
      const assignedAllocation = await tx.hostelAllocation.findFirst({
        where: { id: request.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
      });
      if (!assignedAllocation)
        throw new OperationsServiceError(
          "Active allocation required.",
          409,
          "ALLOCATION_NOT_ACTIVE",
        );
      await assertHostelAccess(
        tx,
        scope,
        "hostel.manage_residents",
        assignedAllocation.hostelId,
        assignedAllocation.roomId,
      );
      if (
        request.studentId !== input.studentId ||
        request.guardianRelationshipId !== input.guardianAuthorizationId ||
        request.status !== "APPROVED" ||
        !request.guardianAuthorizedAt
      )
        throw new OperationsServiceError(
          "Gate passes require an approved, guardian-authorized leave request for this student.",
          409,
          "GATE_PASS_NOT_AUTHORIZED",
        );
      const validUntil = new Date(input.expectedReturnAt);
      if (validUntil <= request.departureAt || validUntil > request.returnBy)
        throw new OperationsServiceError(
          "Gate pass expiry must fall within the approved leave window.",
          409,
          "GATE_PASS_EXPIRY_INVALID",
        );
      const pickupRelationshipId =
        input.pickupGuardianRelationshipId ?? request.guardianRelationshipId;
      const pickupRelationship = await tx.studentGuardianRelationship.findFirst({
        where: {
          id: pickupRelationshipId,
          schoolId: scope.schoolId,
          studentId: request.studentId,
          status: "ACTIVE",
          isAuthorizedPickup: true,
          verifiedAt: { not: null },
        },
        include: { guardian: { select: { fullName: true } } },
      });
      if (
        !pickupRelationship ||
        pickupRelationship.guardian.fullName.trim().toLocaleLowerCase("en-US") !==
          input.pickupPersonName.trim().toLocaleLowerCase("en-US")
      )
        throw new OperationsServiceError(
          "Pickup person must match a verified, authorized guardian for this student.",
          403,
          "PICKUP_PERSON_NOT_AUTHORIZED",
        );
      const pass = await tx.hostelGatePass.create({
        data: {
          schoolId: scope.schoolId,
          branchId: request.branchId,
          leaveRequestId: request.id,
          pickupGuardianRelationshipId: pickupRelationship.id,
          passNumber: `HP-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`,
          pickupPersonName: input.pickupPersonName.trim(),
          purpose: input.purpose,
          validUntil,
          idempotencyKey: input.idempotencyKey,
          createdByUserId: scope.actor.userId,
        },
      });
      await recordHostelAudit(tx, scope, {
        action: "HOSTEL_GATE_PASS_CREATED",
        entityType: "HostelGatePass",
        entityId: pass.id,
      });
      return pass;
    });
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "A gate pass already exists for this leave request or idempotency key.",
        409,
        "GATE_PASS_EXISTS",
      );
    throw error;
  }
}

export async function releaseHostelGatePass(passId: string, rawInput: unknown) {
  const input = releaseHostelGatePassSchema.parse(rawInput);
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "hostel_gate_passes" WHERE "id" = ${passId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const pass = await tx.hostelGatePass.findFirst({
      where: { id: passId, schoolId: scope.schoolId },
    });
    if (!pass)
      throw new OperationsServiceError(
        "Hostel gate pass was not found.",
        404,
        "GATE_PASS_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "hostel.manage_residents", pass.branchId);
    const leave = await tx.hostelLeaveRequest.findFirst({
      where: { id: pass.leaveRequestId, schoolId: scope.schoolId },
    });
    if (leave)
      await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${leave.allocationId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const allocation = leave
      ? await tx.hostelAllocation.findFirst({
          where: { id: leave.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
        })
      : null;
    if (!leave || !allocation)
      throw new OperationsServiceError(
        "Active leave and resident allocation required.",
        409,
        "ALLOCATION_NOT_ACTIVE",
      );
    await assertHostelAccess(
      tx,
      scope,
      "hostel.manage_residents",
      allocation.hostelId,
      allocation.roomId,
    );
    if (pass.status !== "APPROVED" || pass.validUntil <= new Date())
      throw new OperationsServiceError(
        "Gate pass is expired or not approved for release.",
        409,
        "GATE_PASS_NOT_RELEASABLE",
      );
    if (
      pass.pickupPersonName.trim().toLocaleLowerCase("en-US") !==
      input.verifiedPickupPersonName.trim().toLocaleLowerCase("en-US")
    )
      throw new OperationsServiceError(
        "Verified pickup identity does not match the approved pass.",
        403,
        "PICKUP_IDENTITY_MISMATCH",
      );
    const now = new Date();
    if (
      leave.status !== "APPROVED" ||
      !leave.guardianAuthorizedAt ||
      leave.departureAt > now ||
      leave.returnBy <= now
    )
      throw new OperationsServiceError(
        "Departure is outside the approved leave window.",
        409,
        "DEPARTURE_WINDOW_INVALID",
      );
    const guardian = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: pass.pickupGuardianRelationshipId ?? leave.guardianRelationshipId,
        schoolId: scope.schoolId,
        studentId: allocation.studentId,
        status: "ACTIVE",
        isAuthorizedPickup: true,
        verifiedAt: { not: null },
      },
    });
    if (!guardian)
      throw new OperationsServiceError(
        "Pickup authorization is no longer valid.",
        403,
        "GUARDIAN_NOT_AUTHORIZED",
      );
    const allLeaves = await tx.hostelLeaveRequest.findMany({
      where: { schoolId: scope.schoolId, allocationId: allocation.id },
      select: { id: true },
    });
    if (
      await tx.hostelGatePass.findFirst({
        where: {
          schoolId: scope.schoolId,
          leaveRequestId: { in: allLeaves.map((item) => item.id) },
          status: "RELEASED",
        },
      })
    )
      throw new OperationsServiceError(
        "An active departure already exists. Confirm the prior return first.",
        409,
        "ACTIVE_DEPARTURE_EXISTS",
      );
    const updated = await tx.hostelGatePass.update({
      where: { id: pass.id },
      data: {
        status: "RELEASED",
        releasedAt: now,
        releasedByUserId: scope.actor.userId,
        pickupIdentityVerifiedAt: now,
      },
    });
    await recordHostelAudit(tx, scope, {
      action: "HOSTEL_GATE_PASS_RELEASED",
      entityType: "HostelGatePass",
      entityId: pass.id,
    });
    if (guardian) {
      const link = await tx.guardianAccountLink.findFirst({
        where: { schoolId: scope.schoolId, guardianId: guardian.guardianId, status: "ACTIVE" },
        select: { userId: true },
      });
      if (link) {
        await queueHostelInAppNotice(tx, {
          schoolId: scope.schoolId,
          branchId: allocation.branchId,
          entityId: pass.id,
          event: "gate-pass-released",
          audience: "guardian",
          userIds: [link.userId],
        });
      }
    }
    return updated;
  });
}

export async function returnHostelGatePass(passId: string) {
  return runOperationsTransaction("hostel.manage_residents", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "hostel_gate_passes" WHERE "id" = ${passId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const pass = await tx.hostelGatePass.findFirst({
      where: { id: passId, schoolId: scope.schoolId },
    });
    if (!pass)
      throw new OperationsServiceError(
        "Hostel gate pass was not found.",
        404,
        "GATE_PASS_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "hostel.manage_residents", pass.branchId);
    const leave = await tx.hostelLeaveRequest.findFirst({
      where: { id: pass.leaveRequestId, schoolId: scope.schoolId },
    });
    if (leave)
      await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${leave.allocationId}::uuid AND school_id = ${scope.schoolId}::uuid FOR UPDATE`;
    const allocation = leave
      ? await tx.hostelAllocation.findFirst({
          where: { id: leave.allocationId, schoolId: scope.schoolId, status: "ACTIVE" },
        })
      : null;
    if (!leave || !allocation)
      throw new OperationsServiceError(
        "Active leave and resident allocation required.",
        409,
        "ALLOCATION_NOT_ACTIVE",
      );
    await assertHostelAccess(
      tx,
      scope,
      "hostel.manage_residents",
      allocation.hostelId,
      allocation.roomId,
    );
    if (pass.status !== "RELEASED")
      throw new OperationsServiceError(
        "Only a released pass can be checked back in.",
        409,
        "GATE_PASS_NOT_OUT",
      );
    const employeeLink = await tx.employeeAccountLink.findFirst({
      where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE" },
      select: { employeeId: true },
    });
    if (!employeeLink)
      throw new OperationsServiceError(
        "A linked employee account is required to receive a hostel resident.",
        403,
        "EMPLOYEE_LINK_REQUIRED",
      );
    const updated = await tx.hostelGatePass.update({
      where: { id: pass.id },
      data: {
        status: "RETURNED",
        returnedAt: new Date(),
        returnedToEmployeeId: employeeLink.employeeId,
      },
    });
    await recordHostelAudit(tx, scope, {
      action: "HOSTEL_GATE_PASS_RETURNED",
      entityType: "HostelGatePass",
      entityId: pass.id,
    });
    const guardian = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: pass.pickupGuardianRelationshipId ?? leave.guardianRelationshipId,
        schoolId: scope.schoolId,
      },
      select: { guardianId: true },
    });
    if (guardian) {
      const link = await tx.guardianAccountLink.findFirst({
        where: { schoolId: scope.schoolId, guardianId: guardian.guardianId, status: "ACTIVE" },
        select: { userId: true },
      });
      if (link) {
        await queueHostelInAppNotice(tx, {
          schoolId: scope.schoolId,
          branchId: allocation.branchId,
          entityId: pass.id,
          event: "gate-pass-returned",
          audience: "guardian",
          userIds: [link.userId],
        });
      }
    }
    return updated;
  });
}
