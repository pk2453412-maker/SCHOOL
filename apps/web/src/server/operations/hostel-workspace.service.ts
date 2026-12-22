import "server-only";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction } from "@arclivo/permissions/server";
import {
  hostelRecordSchema,
  hostelRecordDecisionSchema,
  hostelRecordPermissions,
  sensitiveHostelKinds,
  nextHostelRecordStatus,
  hostelSessionSchema,
  hostelOccupancy,
  createHostelBuildingSchema,
  createHostelFloorSchema,
  updateHostelBedStatusSchema,
  hostelCheckInSchema,
  hostelCheckoutClearanceSchema,
  hostelTransferSchema,
  type HostelRecordKind,
} from "@arclivo/operations/hostel";
import { queueHostelInAppNotice } from "./hostel-notifications";
import { assertHostelAccess, hostelAccess, hostelPermissionApplies } from "./hostel-access";
import {
  runOperationsTransaction,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  type OperationsTransactionScope,
} from "./operations-auth";

type Tx = Prisma.TransactionClient;
const fail = (message: string, code = "HOSTEL_CONFLICT", status = 409): never => {
  throw new OperationsServiceError(message, status, code);
};
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const day = (value: string) => new Date(value + "T00:00:00.000Z");
async function audit(tx: Tx, s: OperationsTransactionScope, action: string, id: string) {
  await writeAuditEvent(
    tx,
    { schoolId: s.schoolId, actorId: s.actor.userId, actorMembershipId: s.actor.membershipId! },
    { action, entityType: "HostelWorkspace", entityId: id, metadata: {} },
  );
}
async function permission(tx: Tx, s: OperationsTransactionScope, key: string) {
  const result = await authorizeSchoolPermissionInTransaction(tx, {
    actor: s.actor,
    permission: key,
    branchId: s.branchId ?? undefined,
  });
  if (!result.allowed) fail("Permission required for this hostel operation.", "FORBIDDEN", 403);
}
async function resident(tx: Tx, s: OperationsTransactionScope, id: string, key: string) {
  const a = await tx.hostelAllocation.findFirst({
    where: { id, schoolId: s.schoolId, status: "ACTIVE" },
  });
  if (!a) return fail("Active resident allocation not found.", "ALLOCATION_NOT_FOUND", 404);
  await assertHostelAccess(tx, s, key, a.hostelId, a.roomId);
  return a;
}
async function receipt(tx: Tx, s: OperationsTransactionScope, key: string, body: unknown) {
  await lockOperationsIdempotencyKey(tx, s, key);
  const existing = await tx.hostelWorkspaceRecord.findUnique({
    where: { schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: key } },
  });
  if (
    existing &&
    (existing.actorUserId !== s.actor.userId ||
      !isDeepStrictEqual((existing.payload as Record<string, unknown>).request, json(body)))
  )
    fail("This request key was used for different data.", "IDEMPOTENCY_CONFLICT");
  if (existing) await assertHostelAccess(tx, s, "hostel.view", existing.hostelId, existing.roomId);
  return existing;
}
async function saveReceipt(
  tx: Tx,
  s: OperationsTransactionScope,
  input: {
    hostelId: string;
    roomId?: string;
    allocationId?: string;
    studentId?: string;
    kind: string;
    title: string;
    idempotencyKey: string;
  },
  request: unknown,
  result: unknown,
) {
  const record = await tx.hostelWorkspaceRecord.create({
    data: {
      ...input,
      schoolId: s.schoolId,
      actorUserId: s.actor.userId,
      status: "COMPLETED",
      payload: json({ request, result }),
    },
  });
  await audit(tx, s, "HOSTEL_" + input.kind, record.id);
  return record;
}

export async function getHostelWorkspace(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid().optional(),
      date: z.string().date().optional(),
      session: z.string().max(24).optional(),
      cursor: z.string().uuid().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      search: z.string().max(100).optional(),
      kind: z
        .enum([...Object.keys(hostelRecordPermissions)] as [
          HostelRecordKind,
          ...HostelRecordKind[],
        ])
        .optional(),
      status: z.string().max(32).optional(),
    })
    .parse(raw);
  return runOperationsTransaction("hostel.view", async (tx, s) => {
    const access = await hostelAccess(tx, s);
    const selectedHostel = access.hostels.find(
      (hostel) => hostel.id === (input.hostelId ?? access.hostels[0]?.id),
    );
    const hostelIds = selectedHostel ? [selectedHostel.id] : [];
    const rooms = access.rooms.filter((r) => hostelIds.includes(r.hostelId));
    const roomIds = rooms.map((r) => r.id);
    const date = day(input.date ?? new Date().toISOString().slice(0, 10));
    const permissions = selectedHostel
      ? [...new Set(access.summary.grants.map((grant) => grant.permissionKey))].filter((key) =>
          hostelPermissionApplies(access.summary, s.schoolId, selectedHostel.branchId, key),
        )
      : [];
    const allocations = await tx.hostelAllocation.findMany({
      where: {
        schoolId: s.schoolId,
        roomId: { in: roomIds },
        status: "ACTIVE",
        effectiveFrom: { lte: date },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: date } }],
      },
    });
    const students = await tx.student.findMany({
      where: { schoolId: s.schoolId, id: { in: allocations.map((a) => a.studentId) } },
      select: { id: true, firstName: true, lastName: true, admissionNumber: true },
    });
    const beds = await tx.hostelBed.findMany({
      where: { schoolId: s.schoolId, roomId: { in: roomIds } },
      orderBy: { code: "asc" },
    });
    const buildings = await tx.hostelBuilding.findMany({
      where: {
        schoolId: s.schoolId,
        hostelId: { in: hostelIds },
        ...(access.restricted
          ? {
              OR: access.assignments.map((a) => ({
                hostelId: a.hostelId,
                ...(a.buildingId ? { id: a.buildingId } : {}),
              })),
            }
          : {}),
      },
    });
    const floors = await tx.hostelFloor.findMany({
      where: {
        schoolId: s.schoolId,
        hostelId: { in: hostelIds },
        ...(access.restricted
          ? {
              OR: access.assignments.map((a) => ({
                hostelId: a.hostelId,
                ...(a.buildingId ? { buildingId: a.buildingId } : {}),
                ...(a.floorId ? { id: a.floorId } : {}),
              })),
            }
          : {}),
      },
      orderBy: { sortOrder: "asc" },
    });
    const leaves = permissions.includes("hostel.manage_residents")
      ? await tx.hostelLeaveRequest.findMany({
          where: { schoolId: s.schoolId, allocationId: { in: allocations.map((a) => a.id) } },
          orderBy: { departureAt: "desc" },
          take: 200,
        })
      : [];
    const passes = leaves.length
      ? await tx.hostelGatePass.findMany({
          where: { schoolId: s.schoolId, leaveRequestId: { in: leaves.map((l) => l.id) } },
          orderBy: { createdAt: "desc" },
          take: 200,
        })
      : [];
    const observations = permissions.includes("hostel.mark_attendance")
      ? await tx.hostelSessionObservation.findMany({
          where: {
            schoolId: s.schoolId,
            allocationId: { in: allocations.map((a) => a.id) },
            attendanceDate: date,
            ...(input.session ? { session: input.session } : {}),
          },
        })
      : [];
    const staffAssignments = await tx.hostelStaffAssignment.findMany({
      where: { schoolId: s.schoolId, hostelId: { in: hostelIds }, active: true },
    });
    const guardianRelationships = permissions.includes("hostel.manage_residents")
      ? await tx.studentGuardianRelationship.findMany({
          where: {
            schoolId: s.schoolId,
            studentId: { in: allocations.map((a) => a.studentId) },
            status: "ACTIVE",
            isAuthorizedPickup: true,
            verifiedAt: { not: null },
          },
          select: { id: true, studentId: true, guardian: { select: { fullName: true } } },
        })
      : [];
    const wholeHostels = access.restricted
      ? access.assignments.filter((a) => !a.buildingId && !a.floorId).map((a) => a.hostelId)
      : hostelIds;
    const allowedKinds = Object.entries(hostelRecordPermissions)
      .filter(([, p]) => permissions.includes(p))
      .map(([k]) => k);
    const recordWhere: Prisma.HostelWorkspaceRecordWhereInput = {
      schoolId: s.schoolId,
      hostelId: { in: hostelIds },
      kind: { in: input.kind ? allowedKinds.filter((k) => k === input.kind) : allowedKinds },
      AND: [
        { OR: [{ roomId: { in: roomIds } }, { roomId: null, hostelId: { in: wholeHostels } }] },
        ...(access.restricted ? [{ independentReview: false }] : []),
        ...(permissions.includes("hostel.manage_sensitive")
          ? []
          : [{ OR: [{ confidential: false }, { kind: "COMPLAINT" }] }]),
      ],
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { title: { contains: input.search, mode: "insensitive" } } : {}),
    };
    const records = await tx.hostelWorkspaceRecord.findMany({
      where: recordWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: input.limit + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    });
    const totalRecords = await tx.hostelWorkspaceRecord.count({ where: recordWhere });
    const page = records.slice(0, input.limit);
    const events = page.length
      ? await tx.hostelWorkspaceEvent.findMany({
          where: { schoolId: s.schoolId, recordId: { in: page.map((r) => r.id) } },
          orderBy: { createdAt: "asc" },
          take: 1000,
        })
      : [];
    const checkedIn = await tx.hostelWorkspaceRecord.findMany({
      where: {
        schoolId: s.schoolId,
        allocationId: { in: allocations.map((a) => a.id) },
        kind: "CHECK_IN",
        status: "COMPLETED",
      },
      select: { allocationId: true },
    });
    return {
      hostels: access.hostels,
      rooms,
      buildings,
      floors,
      beds,
      allocations: allocations.map((a) => ({
        ...a,
        student: students.find((st) => st.id === a.studentId),
        checkedIn: checkedIn.some((c) => c.allocationId === a.id),
      })),
      leaves,
      passes,
      observations,
      records: page,
      events,
      permissions,
      occupancy: hostelOccupancy(beds),
      totalRecords,
      nextCursor: records.length > input.limit ? page.at(-1)!.id : null,
      asOf: new Date().toISOString(),
      assignments: staffAssignments,
      guardians: guardianRelationships.map((g) => ({
        id: g.id,
        studentId: g.studentId,
        name: g.guardian.fullName,
      })),
    };
  });
}

export async function createHostelWorkspaceRecord(raw: unknown) {
  const input = hostelRecordSchema.parse(raw);
  const key = hostelRecordPermissions[input.kind];
  if (["CHECK_IN", "CHECKOUT", "TRANSFER"].includes(input.kind))
    fail("Use the dedicated resident workflow.", "WORKFLOW_REQUIRED", 400);
  return runOperationsTransaction(key, async (tx, s) => {
    const access = await assertHostelAccess(
      tx,
      s,
      key,
      input.hostelId,
      input.roomId,
      !input.roomId,
    );
    if (input.concernsAssignedWarden && input.kind !== "COMPLAINT")
      fail("Independent review applies to complaints.", "VALIDATION_ERROR", 400);
    if (input.confidential && !sensitiveHostelKinds.includes(input.kind))
      fail("Use a restricted record type for sensitive information.", "VALIDATION_ERROR", 400);
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    if (
      input.studentId &&
      !(await tx.hostelAllocation.findFirst({
        where: {
          schoolId: s.schoolId,
          hostelId: input.hostelId,
          studentId: input.studentId,
          roomId: input.roomId ?? { in: access.roomIds },
          status: "ACTIVE",
        },
      }))
    )
      fail("Student is not an assigned resident.", "STUDENT_OUTSIDE_HOSTEL", 403);
    if (input.allocationId) {
      const a = await resident(tx, s, input.allocationId, key);
      if (
        a.hostelId !== input.hostelId ||
        (input.studentId && a.studentId !== input.studentId) ||
        (input.roomId && a.roomId !== input.roomId)
      )
        fail("Resident does not match this record.");
    }
    if (input.assignedUserId) await assertAssignee(tx, s, input.hostelId, input.assignedUserId);
    if (input.attachments.length) await validateAttachments(tx, s, input.attachments);
    if (["MEAL", "MENU"].includes(input.kind) && (!input.data.date || !input.data.meal))
      fail("Meal date and meal type are required.", "VALIDATION_ERROR", 400);
    if (input.kind === "MEAL" && input.data.count === undefined)
      fail("Recorded served count is required.", "VALIDATION_ERROR", 400);
    if (
      ["DISCIPLINE", "WELFARE", "MEDICAL", "MESS_ENROLLMENT"].includes(input.kind) &&
      !input.studentId
    )
      fail("Select a resident.", "VALIDATION_ERROR", 400);
    if (input.kind === "HANDOVER" && !input.assignedUserId)
      fail("Select the receiving staff member.", "VALIDATION_ERROR", 400);
    if (input.kind === "VISITOR" && (!input.dueAt || new Date(input.dueAt) <= new Date()))
      fail("A future expected checkout time is required.", "VALIDATION_ERROR", 400);
    if (input.kind === "INVENTORY")
      fail(
        "Use central inventory requests to preserve the stock ledger.",
        "INVENTORY_WORKFLOW_REQUIRED",
        400,
      );
    const snapshot =
      input.kind === "HANDOVER"
        ? await tx.hostelWorkspaceRecord.findMany({
            where: {
              schoolId: s.schoolId,
              hostelId: input.hostelId,
              status: { notIn: ["CLOSED", "COMPLETED", "RESOLVED", "REJECTED"] },
              confidential: false,
            },
            select: { id: true, kind: true, status: true },
          })
        : undefined;
    const record = await tx.hostelWorkspaceRecord.create({
      data: {
        schoolId: s.schoolId,
        hostelId: input.hostelId,
        roomId: input.roomId,
        studentId: input.studentId,
        allocationId: input.allocationId,
        kind: input.kind,
        title: input.title,
        priority: input.priority,
        confidential: input.confidential || sensitiveHostelKinds.includes(input.kind),
        independentReview: input.concernsAssignedWarden,
        assignedUserId: input.assignedUserId,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        payload: json({ request: input, snapshot, notificationStatus: "NOT_SENT" }),
        idempotencyKey: input.idempotencyKey,
        actorUserId: s.actor.userId,
      },
    });
    await audit(tx, s, "HOSTEL_" + input.kind + "_CREATED", record.id);
    const immediateEscalation =
      input.kind === "EMERGENCY" || (input.kind === "COMPLAINT" && input.concernsAssignedWarden);
    const assignedDuty =
      (input.kind === "DUTY" || input.kind === "HANDOVER") && input.assignedUserId;
    if (immediateEscalation || assignedDuty) {
      const queued = await queueHostelInAppNotice(tx, {
        schoolId: s.schoolId,
        branchId: access.hostels.find((hostel) => hostel.id === input.hostelId)!.branchId,
        entityId: record.id,
        event: input.kind.toLowerCase(),
        audience: immediateEscalation ? "administrators" : "staff",
        userIds: assignedDuty ? [assignedDuty] : [],
        urgent: input.kind === "EMERGENCY",
      });
      if (queued > 0)
        return tx.hostelWorkspaceRecord.update({
          where: { id: record.id },
          data: {
            payload: json({ request: input, snapshot, notificationStatus: "IN_APP_QUEUED" }),
          },
        });
    }
    return record;
  });
}

async function assertAssignee(
  tx: Tx,
  s: OperationsTransactionScope,
  hostelId: string,
  userId: string,
) {
  const staff = await tx.hostelStaffAssignment.findFirst({
    where: { schoolId: s.schoolId, hostelId, userId, active: true },
  });
  if (!staff) fail("Select a currently assigned hostel employee.", "ASSIGNEE_INVALID", 400);
}
async function validateAttachments(tx: Tx, s: OperationsTransactionScope, ids: string[]) {
  // Document access is checked through the authenticated document service; raw object URLs are never accepted.
  const docs = await tx.studentDocument.findMany({
    where: { schoolId: s.schoolId, id: { in: ids }, uploadedByUserId: s.actor.userId },
    select: { id: true },
  });
  if (docs.length !== new Set(ids).size)
    fail("An attachment is not an authorized uploaded document.", "DOCUMENT_FORBIDDEN", 403);
}

export async function updateHostelWorkspaceRecord(raw: unknown) {
  const input = hostelRecordDecisionSchema.parse(raw);
  return runOperationsTransaction("hostel.view", async (tx, s) => {
    await lockOperationsIdempotencyKey(tx, s, input.idempotencyKey);
    await tx.$queryRaw`SELECT id FROM hostel_workspace_records WHERE id = ${input.id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const record = await tx.hostelWorkspaceRecord.findFirst({
      where: { id: input.id, schoolId: s.schoolId },
    });
    if (!record) return fail("Hostel record not found.", "NOT_FOUND", 404);
    const key = hostelRecordPermissions[record.kind as HostelRecordKind];
    if (!key || ["CHECK_IN", "CHECKOUT", "TRANSFER"].includes(record.kind))
      fail("Use the dedicated workflow.", "WORKFLOW_REQUIRED", 400);
    await permission(tx, s, key);
    const access = await assertHostelAccess(
      tx,
      s,
      key,
      record.hostelId,
      record.roomId,
      !record.roomId,
    );
    if (record.confidential && record.kind !== "COMPLAINT")
      await permission(tx, s, "hostel.manage_sensitive");
    if (record.independentReview && access.restricted)
      fail("Independent management review is required.", "INDEPENDENT_REVIEW_REQUIRED", 403);
    const prior = await tx.hostelWorkspaceEvent.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      if (prior.actorUserId !== s.actor.userId || !isDeepStrictEqual(prior.payload, json(input)))
        fail("Request key conflict.", "IDEMPOTENCY_CONFLICT");
      return record;
    }
    if (record.version !== input.expectedVersion)
      fail("Record changed. Refresh before saving.", "VERSION_CONFLICT");
    if (
      record.kind === "HANDOVER" &&
      input.action === "ACKNOWLEDGE" &&
      record.assignedUserId !== s.actor.userId
    )
      fail("Only the receiving employee can acknowledge handover.", "RECEIVER_REQUIRED", 403);
    if (record.kind === "VISITOR" && input.action === "CHECK_IN") {
      if (input.identityVerified !== true)
        fail("Visitor identity verification is required.", "IDENTITY_REQUIRED");
      if (record.dueAt && record.dueAt <= new Date())
        fail("The visitor authorization has expired.", "VISITOR_EXPIRED");
    }
    if (input.action === "ASSIGN" && !input.assignedUserId)
      fail("Select the assigned employee.", "VALIDATION_ERROR", 400);
    if (input.assignedUserId) await assertAssignee(tx, s, record.hostelId, input.assignedUserId);
    let status: string;
    try {
      status = nextHostelRecordStatus(record.kind as HostelRecordKind, record.status, input.action);
    } catch (e) {
      return fail((e as Error).message);
    }
    if (input.action === "CLEAR_ROOM") {
      await permission(tx, s, "hostel.manage_rooms");
      if (!record.roomId) fail("Select a room before clearance.");
      await tx.hostelRoom.update({ where: { id: record.roomId! }, data: { status: "ACTIVE" } });
    }
    await tx.hostelWorkspaceEvent.create({
      data: {
        schoolId: s.schoolId,
        recordId: record.id,
        actorUserId: s.actor.userId,
        action: input.action,
        idempotencyKey: input.idempotencyKey,
        payload: json(input),
      },
    });
    const updated = await tx.hostelWorkspaceRecord.update({
      where: { id: record.id },
      data: {
        status,
        version: { increment: 1 },
        ...(input.assignedUserId ? { assignedUserId: input.assignedUserId } : {}),
      },
    });
    await audit(tx, s, "HOSTEL_" + input.action, record.id);
    return updated;
  });
}

export async function saveHostelSession(raw: unknown) {
  const input = hostelSessionSchema.parse(raw);
  return runOperationsTransaction("hostel.mark_attendance", async (tx, s) => {
    await assertHostelAccess(tx, s, "hostel.mark_attendance", input.hostelId);
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    const date = day(input.date);
    if (date > new Date()) fail("Attendance cannot be recorded for a future date.");
    for (const observation of [...input.observations].sort((a, b) =>
      a.allocationId.localeCompare(b.allocationId),
    )) {
      const a = await resident(tx, s, observation.allocationId, "hostel.mark_attendance");
      if (
        a.hostelId !== input.hostelId ||
        a.effectiveFrom > date ||
        (a.effectiveUntil && a.effectiveUntil < date)
      )
        fail("Attendance falls outside this allocation.");
      await lockOperationsIdempotencyKey(
        tx,
        s,
        `attendance:${a.id}:${input.date}:${input.session}`,
      );
      const where = {
        schoolId_allocationId_attendanceDate_session: {
          schoolId: s.schoolId,
          allocationId: a.id,
          attendanceDate: date,
          session: input.session,
        },
      };
      const old = await tx.hostelSessionObservation.findUnique({ where });
      if (old?.locked)
        fail("Attendance is locked. Request an authorized correction.", "ATTENDANCE_LOCKED");
      if ((old?.version ?? 0) !== observation.expectedVersion)
        fail(
          "Attendance changed. Review the latest record before synchronizing.",
          "VERSION_CONFLICT",
        );
      if (["ON_LEAVE", "OUTPASS_ACTIVE"].includes(observation.status)) {
        const leave = await tx.hostelLeaveRequest.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            status: "APPROVED",
            guardianAuthorizedAt: { not: null },
            departureAt: { lt: new Date(date.getTime() + 86400000) },
            returnBy: { gte: date },
          },
        });
        if (!leave) fail("No approved leave exists for this attendance date.");
        if (
          observation.status === "OUTPASS_ACTIVE" &&
          !(await tx.hostelGatePass.findFirst({
            where: { schoolId: s.schoolId, leaveRequestId: leave.id, status: "RELEASED" },
          }))
        )
          fail("No physically released outpass exists.");
      }
      await tx.hostelSessionObservation.upsert({
        where,
        create: {
          schoolId: s.schoolId,
          hostelId: a.hostelId,
          allocationId: a.id,
          attendanceDate: date,
          session: input.session,
          status: observation.status,
          remarks: observation.remarks,
          actorUserId: s.actor.userId,
        },
        update: {
          status: observation.status,
          remarks: observation.remarks,
          actorUserId: s.actor.userId,
          version: { increment: 1 },
        },
      });
    }
    return saveReceipt(
      tx,
      s,
      {
        hostelId: input.hostelId,
        kind: "ATTENDANCE_BATCH",
        title: input.session + " attendance",
        idempotencyKey: input.idempotencyKey,
      },
      input,
      { count: input.observations.length },
    );
  });
}

export async function hostelResidentAction(action: string, raw: unknown) {
  const schema =
    action === "check-in"
      ? hostelCheckInSchema
      : action === "checkout"
        ? hostelCheckoutClearanceSchema
        : hostelTransferSchema;
  const input = schema.parse(raw);
  const key = action === "transfer" ? "hostel.assign_beds" : "hostel.manage_residents";
  return runOperationsTransaction(key, async (tx, s) => {
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${input.allocationId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const a = await resident(tx, s, input.allocationId, key);
    const today = day(new Date().toISOString().slice(0, 10));
    if (a.effectiveFrom > today || (a.effectiveUntil && a.effectiveUntil < today))
      fail("Resident action must fall inside the active allocation dates.");
    const base = {
      hostelId: a.hostelId,
      roomId: a.roomId,
      allocationId: a.id,
      studentId: a.studentId,
      idempotencyKey: input.idempotencyKey,
    };
    if (action === "check-in") {
      const check = hostelCheckInSchema.parse(input);
      if (!check.documentsVerified || !check.roomConditionOk)
        fail("Complete document verification and room inspection before physical check-in.");
      if (
        await tx.hostelWorkspaceRecord.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            kind: "CHECK_IN",
            status: "COMPLETED",
          },
        })
      )
        fail("Physical check-in is already recorded.");
      return saveReceipt(
        tx,
        s,
        { ...base, kind: "CHECK_IN", title: "Physical arrival confirmed" },
        input,
        { arrivedAt: new Date().toISOString() },
      );
    }
    if (action === "checkout") {
      const check = hostelCheckoutClearanceSchema.parse(input);
      if (
        !check.bedConditionOk ||
        !check.keysReturned ||
        !check.itemsReturned ||
        !check.messCleared
      )
        fail("Resolve room, key, inventory and mess clearances before closing occupancy.");
      const leaves = await tx.hostelLeaveRequest.findMany({
        where: { schoolId: s.schoolId, allocationId: a.id },
        select: { id: true },
      });
      if (
        await tx.hostelGatePass.findFirst({
          where: {
            schoolId: s.schoolId,
            leaveRequestId: { in: leaves.map((l) => l.id) },
            status: "RELEASED",
          },
        })
      )
        fail("Confirm the student's physical return and safeguarding handover first.");
      if (
        await tx.hostelWorkspaceRecord.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            kind: "TRANSFER",
            status: "COMPLETED",
            payload: { path: ["request", "isTemporary"], equals: true },
          },
        })
      )
        fail("Return the temporary accommodation before permanent clearance.");
      await tx.hostelAllocation.update({
        where: { id: a.id },
        data: { status: "COMPLETED", effectiveUntil: today },
      });
      const future = await tx.hostelAllocation.findFirst({
        where: { schoolId: s.schoolId, bedId: a.bedId, status: "ACTIVE", effectiveFrom: { gt: today } },
        select: { id: true },
      });
      await tx.hostelBed.update({ where: { id: a.bedId }, data: { status: future ? "RESERVED" : "AVAILABLE" } });
      return saveReceipt(
        tx,
        s,
        { ...base, kind: "CHECKOUT", title: "Final hostel clearance" },
        input,
        {
          checkedOutAt: new Date().toISOString(),
          accountsCleared: check.accountsCleared,
          financialClearance: "REQUIRES_ACCOUNTS_REVIEW",
        },
      );
    }
    const transfer = hostelTransferSchema.parse(input);
    if (transfer.effectiveDate !== today.toISOString().slice(0, 10))
      fail(
        "Transfers are executed on their effective date. Submit future requests through the request register.",
      );
    if (
      transfer.isTemporary &&
      (!transfer.expectedReturnDate || transfer.expectedReturnDate <= transfer.effectiveDate)
    )
      fail("Temporary transfer requires a later return date.");
    if (a.bedId === transfer.targetBedId) fail("Select a different bed.");
    for (const id of [a.bedId, transfer.targetBedId].sort())
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const bed = await tx.hostelBed.findFirst({
      where: { id: transfer.targetBedId, schoolId: s.schoolId },
    });
    const room = bed
      ? await tx.hostelRoom.findFirst({ where: { id: bed.roomId, schoolId: s.schoolId } })
      : null;
    if (!bed || !room || bed.status !== "AVAILABLE" || room.status !== "ACTIVE")
      return fail("Target bed or room is unavailable.");
    await assertHostelAccess(tx, s, key, room.hostelId, room.id);
    if (room.hostelId !== a.hostelId)
      fail("A cross-hostel transfer requires a new authorized admission.");
    if (
      await tx.hostelAllocation.findFirst({
        where: {
          schoolId: s.schoolId,
          bedId: bed.id,
          status: "ACTIVE",
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }],
        },
      })
    )
      fail("Target bed has an overlapping allocation.");
    if (
      (await tx.hostelAllocation.count({
        where: { schoolId: s.schoolId, roomId: room.id, status: "ACTIVE", id: { not: a.id } },
      })) >= room.approvedOccupancy
    )
      fail("Target room capacity would be exceeded.");
    if (
      await tx.hostelWorkspaceRecord.findFirst({
        where: {
          schoolId: s.schoolId,
          allocationId: a.id,
          kind: "TRANSFER",
          status: "COMPLETED",
          payload: { path: ["request", "isTemporary"], equals: true },
        },
      })
    )
      fail("Return the current temporary transfer first.");
    await tx.hostelAllocation.update({
      where: { id: a.id },
      data: { roomId: room.id, bedId: bed.id },
    });
    await tx.hostelBed.update({
      where: { id: a.bedId },
      data: { status: transfer.isTemporary ? "RESERVED" : "AVAILABLE" },
    });
    await tx.hostelBed.update({ where: { id: bed.id }, data: { status: "OCCUPIED" } });
    return saveReceipt(
      tx,
      s,
      { ...base, roomId: room.id, kind: "TRANSFER", title: "Room / bed transfer" },
      input,
      {
        sourceRoomId: a.roomId,
        sourceBedId: a.bedId,
        targetRoomId: room.id,
        targetBedId: bed.id,
        transferredAt: new Date().toISOString(),
      },
    );
  });
}

export async function returnTemporaryHostelTransfer(raw: unknown) {
  const input = z
    .object({ recordId: z.string().uuid(), idempotencyKey: z.string().min(8).max(128) })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.assign_beds", async (tx, s) => {
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    await tx.$queryRaw`SELECT id FROM hostel_workspace_records WHERE id = ${input.recordId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const r = await tx.hostelWorkspaceRecord.findFirst({
      where: { id: input.recordId, schoolId: s.schoolId, kind: "TRANSFER", status: "COMPLETED" },
    });
    if (!r?.allocationId) return fail("Active temporary transfer not found.");
    const payload = r.payload as {
      request: { isTemporary: boolean };
      result: { sourceBedId: string; sourceRoomId: string; targetBedId: string };
    };
    if (!payload.request.isTemporary) fail("This transfer is permanent.");
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${r.allocationId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const a = await resident(tx, s, r.allocationId, "hostel.assign_beds");
    for (const id of [a.bedId, payload.result.sourceBedId].sort())
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const bed = await tx.hostelBed.findFirst({
      where: { id: payload.result.sourceBedId, schoolId: s.schoolId, status: "RESERVED" },
    });
    const room = await tx.hostelRoom.findFirst({
      where: { id: payload.result.sourceRoomId, schoolId: s.schoolId, status: "ACTIVE" },
    });
    if (!bed || !room || a.bedId !== payload.result.targetBedId)
      fail("Permanent bed is unavailable or allocation changed.");
    await assertHostelAccess(tx, s, "hostel.assign_beds", room!.hostelId, room!.id);
    await tx.hostelAllocation.update({
      where: { id: a.id },
      data: { roomId: room!.id, bedId: bed!.id },
    });
    await tx.hostelBed.update({ where: { id: a.bedId }, data: { status: "AVAILABLE" } });
    await tx.hostelBed.update({ where: { id: bed!.id }, data: { status: "OCCUPIED" } });
    await tx.hostelWorkspaceRecord.update({
      where: { id: r.id },
      data: { status: "RETURNED", version: { increment: 1 } },
    });
    return saveReceipt(
      tx,
      s,
      {
        hostelId: a.hostelId,
        roomId: room!.id,
        allocationId: a.id,
        studentId: a.studentId,
        kind: "TRANSFER_RETURN",
        title: "Permanent accommodation restored",
        idempotencyKey: input.idempotencyKey,
      },
      input,
      { returnedAt: new Date().toISOString() },
    );
  });
}

export async function manageHostelFacility(action: string, raw: unknown) {
  return runOperationsTransaction("hostel.manage_rooms", async (tx, s) => {
    if (action === "building") {
      const input = createHostelBuildingSchema.parse(raw);
      const access = await assertHostelAccess(
        tx,
        s,
        "hostel.manage_rooms",
        input.hostelId,
        undefined,
        true,
      );
      const result = await tx.hostelBuilding.create({
        data: {
          ...input,
          schoolId: s.schoolId,
          branchId: access.hostels.find((h) => h.id === input.hostelId)!.branchId,
        },
      });
      await audit(tx, s, "HOSTEL_BUILDING_CREATED", result.id);
      return result;
    }
    if (action === "floor") {
      const input = createHostelFloorSchema.parse(raw);
      const access = await assertHostelAccess(
        tx,
        s,
        "hostel.manage_rooms",
        input.hostelId,
        undefined,
        true,
      );
      if (
        !(await tx.hostelBuilding.findFirst({
          where: {
            id: input.buildingId,
            schoolId: s.schoolId,
            hostelId: input.hostelId,
            status: "ACTIVE",
          },
        }))
      )
        fail("Select an active building in this hostel.");
      const result = await tx.hostelFloor.create({
        data: {
          ...input,
          schoolId: s.schoolId,
          branchId: access.hostels.find((h) => h.id === input.hostelId)!.branchId,
        },
      });
      await audit(tx, s, "HOSTEL_FLOOR_CREATED", result.id);
      return result;
    }
    if (action === "add-bed") {
      const input = z.object({ roomId: z.string().uuid(), code: z.string().trim().min(1).max(32) }).strict().parse(raw);
      const room = await tx.hostelRoom.findFirst({ where: { id: input.roomId, schoolId: s.schoolId } });
      if (!room) return fail("Room not found.", "ROOM_NOT_FOUND", 404);
      await lockOperationsIdempotencyKey(tx, s, "hostel-facility:" + room.hostelId);
      const access = await assertHostelAccess(tx, s, "hostel.manage_rooms", room.hostelId, room.id);
      const hostel = access.hostels.find(candidate => candidate.id === room.hostelId)!;
      const current = await tx.hostelRoom.findFirst({ where: { id: room.id, schoolId: s.schoolId, status: "ACTIVE" } });
      if (!current || hostel.status !== "ACTIVE") fail("Choose an active room.", "ROOM_NOT_AVAILABLE");
      const beds = await tx.hostelBed.findMany({ where: { schoolId: s.schoolId, roomId: room.id } });
      if (beds.some(bed => bed.code.toLowerCase() === input.code.toLowerCase())) fail("This bed code is already in use.", "BED_CODE_EXISTS");
      if (beds.length >= current!.approvedOccupancy) {
        const totals = await tx.hostelRoom.aggregate({ where: { schoolId: s.schoolId, hostelId: room.hostelId }, _sum: { approvedOccupancy: true } });
        if ((totals._sum.approvedOccupancy ?? 0) >= hostel.approvedCapacity || current!.approvedOccupancy >= 100) fail("The approved capacity has been reached.", "HOSTEL_CAPACITY_EXCEEDED");
        await tx.hostelRoom.update({ where: { id: room.id }, data: { approvedOccupancy: { increment: 1 } } });
      }
      const bed = await tx.hostelBed.create({ data: { schoolId: s.schoolId, branchId: room.branchId, roomId: room.id, code: input.code } });
      await audit(tx, s, "HOSTEL_BED_CREATED", bed.id);
      return bed;
    }
    if (action === "bed-status") {
      const input = updateHostelBedStatusSchema.parse(raw);
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${input.bedId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
      const bed = await tx.hostelBed.findFirst({
        where: { id: input.bedId, schoolId: s.schoolId },
      });
      const room = bed
        ? await tx.hostelRoom.findFirst({ where: { id: bed.roomId, schoolId: s.schoolId } })
        : null;
      if (!bed || !room) return fail("Bed not found.", "NOT_FOUND", 404);
      await assertHostelAccess(tx, s, "hostel.manage_rooms", room.hostelId, room.id);
      if (
        bed.status === "OCCUPIED" ||
        (await tx.hostelAllocation.findFirst({
          where: { schoolId: s.schoolId, bedId: bed.id, status: "ACTIVE" },
        }))
      )
        fail("Resolve the active allocation before changing this bed.");
      const temporary = await tx.hostelWorkspaceRecord.findFirst({
        where: {
          schoolId: s.schoolId,
          hostelId: room.hostelId,
          kind: "TRANSFER",
          status: "COMPLETED",
          payload: { path: ["result", "sourceBedId"], equals: bed.id },
        },
      });
      if (
        temporary &&
        (temporary.payload as { request: { isTemporary: boolean } }).request.isTemporary
      )
        fail("This bed is reserved for a temporary transfer return.");
      const result = await tx.hostelBed.update({
        where: { id: bed.id },
        data: { status: input.status },
      });
      await audit(tx, s, "HOSTEL_BED_STATUS_CHANGED", result.id);
      return result;
    }
    const input = z
      .object({
        id: z.string().uuid(),
        status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]),
        name: z.string().min(1).max(100).optional(),
        reason: z.string().min(3).max(400),
      })
      .strict()
      .parse(raw);
    if (!["building-update", "floor-update", "room-update"].includes(action))
      fail("Unknown facility action.", "VALIDATION_ERROR", 400);
    const entity =
      action === "building-update"
        ? await tx.hostelBuilding.findFirst({ where: { id: input.id, schoolId: s.schoolId } })
        : action === "floor-update"
          ? await tx.hostelFloor.findFirst({ where: { id: input.id, schoolId: s.schoolId } })
          : await tx.hostelRoom.findFirst({ where: { id: input.id, schoolId: s.schoolId } });
    if (!entity) return fail("Facility not found.", "NOT_FOUND", 404);
    await lockOperationsIdempotencyKey(tx, s, "hostel-facility:" + entity.hostelId);
    const access = await assertHostelAccess(
      tx,
      s,
      "hostel.manage_rooms",
      entity.hostelId,
      action === "room-update" ? entity.id : undefined,
      action !== "room-update",
    );
    const rooms = access.rooms.filter((r) =>
      action === "building-update"
        ? r.buildingId === entity.id
        : action === "floor-update"
          ? r.floorId === entity.id
          : r.id === entity.id,
    );
    if (
      input.status !== "ACTIVE" &&
      (await tx.hostelAllocation.count({
        where: { schoolId: s.schoolId, roomId: { in: rooms.map((r) => r.id) }, status: "ACTIVE" },
      }))
    )
      fail("Transfer active residents before closing this facility.");
    const result =
      action === "building-update"
        ? await tx.hostelBuilding.update({
            where: { id: entity.id },
            data: { status: input.status, ...(input.name ? { name: input.name } : {}) },
          })
        : action === "floor-update"
          ? await tx.hostelFloor.update({
              where: { id: entity.id },
              data: { status: input.status, ...(input.name ? { name: input.name } : {}) },
            })
          : await tx.hostelRoom.update({
              where: { id: entity.id },
              data: { status: input.status },
            });
    await audit(tx, s, "HOSTEL_FACILITY_UPDATED", entity.id);
    return result;
  });
}

export async function resolveHostelStudentCard(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid(),
      code: z.string().regex(/^STUDENT:[A-Za-z0-9_-]{6,64}$/),
    })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.mark_attendance", async (tx, s) => {
    const access = await assertHostelAccess(tx, s, "hostel.mark_attendance", input.hostelId);
    const card = await tx.studentIdentityCard.findFirst({
      where: {
        schoolId: s.schoolId,
        qrReferenceCode: input.code.slice(8),
        status: "ACTIVE",
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
      },
      select: { studentId: true },
    });
    const a = card
      ? await tx.hostelAllocation.findFirst({
          where: {
            schoolId: s.schoolId,
            studentId: card.studentId,
            hostelId: input.hostelId,
            roomId: { in: access.roomIds },
            status: "ACTIVE",
          },
        })
      : null;
    if (!a)
      fail(
        "Card is inactive or student is outside your hostel assignment.",
        "CARD_NOT_AUTHORIZED",
        403,
      );
    return { allocationId: a!.id, studentId: a!.studentId };
  });
}

export async function manageHostelAssignment(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid(),
      userId: z.string().uuid(),
      buildingId: z.string().uuid().nullable().optional(),
      floorId: z.string().uuid().nullable().optional(),
      active: z.boolean().default(true),
    })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.manage_assignments", async (tx, s) => {
    await assertHostelAccess(tx, s, "hostel.manage_assignments", input.hostelId, undefined, true);
    if (
      !(await tx.employeeAccountLink.findFirst({
        where: { schoolId: s.schoolId, userId: input.userId, status: "ACTIVE" },
      }))
    )
      fail("Active employee account required.");
    if (
      input.buildingId &&
      !(await tx.hostelBuilding.findFirst({
        where: { schoolId: s.schoolId, hostelId: input.hostelId, id: input.buildingId },
      }))
    )
      fail("Building does not belong to this hostel.");
    if (
      input.floorId &&
      (!input.buildingId ||
        !(await tx.hostelFloor.findFirst({
          where: {
            schoolId: s.schoolId,
            hostelId: input.hostelId,
            buildingId: input.buildingId,
            id: input.floorId,
          },
        })))
    )
      fail("Floor does not belong to this building.");
    await lockOperationsIdempotencyKey(tx, s, "assignment:" + input.hostelId + ":" + input.userId);
    const prior = await tx.hostelStaffAssignment.findFirst({
      where: {
        schoolId: s.schoolId,
        hostelId: input.hostelId,
        userId: input.userId,
        buildingId: input.buildingId ?? null,
        floorId: input.floorId ?? null,
      },
    });
    const result = prior
      ? await tx.hostelStaffAssignment.update({
          where: { id: prior.id },
          data: { active: input.active },
        })
      : await tx.hostelStaffAssignment.create({ data: { ...input, schoolId: s.schoolId } });
    await audit(tx, s, "HOSTEL_ASSIGNMENT_UPDATED", result.id);
    return result;
  });
}
