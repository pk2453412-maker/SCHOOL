import "server-only";
import { z } from "zod";
import { writeAuditEvent } from "@arclivo/database/audit";
import { runLinkedGuardianPortalTx } from "@/server/workspace/parent-portal.service";
import { queueHostelInAppNotice } from "./hostel-notifications";
import { assertHostelAccess } from "./hostel-access";
import {
  runOperationsTransaction,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
} from "./operations-auth";
const requestSchema = z
  .object({
    allocationId: z.string().uuid(),
    guardianRelationshipId: z.string().uuid(),
    reason: z.string().min(3).max(400),
    destination: z.string().min(2).max(240),
    departureAt: z.string().datetime(),
    returnBy: z.string().datetime(),
    idempotencyKey: z.string().min(8).max(128),
  })
  .strict()
  .refine((r) => new Date(r.returnBy) > new Date(r.departureAt), "Return must follow departure.");
export async function requestHostelParentConsent(raw: unknown) {
  const input = requestSchema.parse(raw);
  return runOperationsTransaction("hostel.manage_residents", async (tx, s) => {
    await lockOperationsIdempotencyKey(tx, s, input.idempotencyKey);
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${input.allocationId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const a = await tx.hostelAllocation.findFirst({
      where: { id: input.allocationId, schoolId: s.schoolId, status: "ACTIVE" },
    });
    if (!a)
      throw new OperationsServiceError("Active allocation required.", 404, "ALLOCATION_NOT_FOUND");
    await assertHostelAccess(tx, s, "hostel.manage_residents", a.hostelId, a.roomId);
    const departureAt = new Date(input.departureAt);
    const returnBy = new Date(input.returnBy);
    if (
      departureAt < new Date() ||
      departureAt < a.effectiveFrom ||
      (a.effectiveUntil && returnBy >= new Date(a.effectiveUntil.getTime() + 86400000))
    )
      throw new OperationsServiceError(
        "Leave must be within the active allocation dates.",
        409,
        "LEAVE_OUTSIDE_ALLOCATION",
      );
    const guardian = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: input.guardianRelationshipId,
        schoolId: s.schoolId,
        studentId: a.studentId,
        status: "ACTIVE",
        isAuthorizedPickup: true,
        verifiedAt: { not: null },
      },
    });
    if (!guardian)
      throw new OperationsServiceError(
        "Verified pickup guardian required.",
        403,
        "GUARDIAN_REQUIRED",
      );
    const prior = await tx.hostelLeaveRequest.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      if (
        prior.createdByUserId !== s.actor.userId ||
        prior.allocationId !== a.id ||
        prior.guardianRelationshipId !== guardian.id ||
        prior.departureAt.toISOString() !== departureAt.toISOString() ||
        prior.returnBy.toISOString() !== returnBy.toISOString() ||
        prior.reason !== input.reason ||
        prior.destination !== input.destination
      )
        throw new OperationsServiceError("Request key conflict.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    if (
      await tx.hostelLeaveRequest.findFirst({
        where: {
          schoolId: s.schoolId,
          allocationId: a.id,
          status: { in: ["PENDING", "APPROVED"] },
          departureAt: { lt: returnBy },
          returnBy: { gt: departureAt },
        },
      })
    )
      throw new OperationsServiceError(
        "An overlapping leave or outpass request already exists.",
        409,
        "OVERLAPPING_LEAVE",
      );
    const request = await tx.hostelLeaveRequest.create({
      data: {
        ...input,
        schoolId: s.schoolId,
        branchId: a.branchId,
        studentId: a.studentId,
        departureAt,
        returnBy,
        guardianAuthorizedAt: null,
        createdByUserId: s.actor.userId,
      },
    });
    const linked = await tx.guardianAccountLink.findFirst({
      where: { schoolId: s.schoolId, guardianId: guardian.guardianId, status: "ACTIVE" },
      select: { userId: true },
    });
    if (linked)
      await queueHostelInAppNotice(tx, {
        schoolId: s.schoolId,
        branchId: a.branchId,
        entityId: request.id,
        event: "guardian-consent-request",
        audience: "guardian",
        userIds: [linked.userId],
      });
    await writeAuditEvent(
      tx,
      { schoolId: s.schoolId, actorId: s.actor.userId, actorMembershipId: s.actor.membershipId! },
      {
        action: "HOSTEL_PARENT_CONSENT_REQUESTED",
        entityType: "HostelLeaveRequest",
        entityId: request.id,
        metadata: {},
      },
    );
    return request;
  });
}
export async function getGuardianHostelRequests(studentId: string) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const requests = await tx.hostelLeaveRequest.findMany({
      where: {
        schoolId: ctx.schoolId,
        studentId: ctx.student.id,
        guardianRelationshipId: ctx.relationship.id,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const allocation = await tx.hostelAllocation.findFirst({
      where: { schoolId: ctx.schoolId, studentId: ctx.student.id, status: "ACTIVE" },
    });
    const notices = allocation
      ? await tx.hostelWorkspaceRecord.findMany({
          where: {
            schoolId: ctx.schoolId,
            hostelId: allocation.hostelId,
            kind: { in: ["MENU", "NOTICE", "ACTIVITY"] },
            status: "PUBLISHED",
            confidential: false,
            OR: [{ roomId: null }, { roomId: allocation.roomId }],
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: { id: true, kind: true, title: true, payload: true, dueAt: true },
        })
      : [];
    const attendanceRows =
      allocation && ctx.relationship.canAccessAttendance
        ? await tx.hostelSessionObservation.findMany({
            where: { schoolId: ctx.schoolId, allocationId: allocation.id },
            orderBy: [{ attendanceDate: "desc" }],
            take: 14,
            select: { attendanceDate: true, session: true, status: true, remarks: true },
          })
        : [];
    return {
      requests: requests.map(
        ({ id, destination, reason, departureAt, returnBy, status, guardianAuthorizedAt }) => ({
          id,
          destination,
          reason,
          departureAt,
          returnBy,
          status,
          guardianAuthorizedAt,
        }),
      ),
      attendanceSummary: attendanceRows.map((row) => ({
        date: row.attendanceDate.toISOString().slice(0, 10),
        session: row.session,
        status: row.status,
        remarks: row.remarks,
      })),
      notices: notices.flatMap((notice) => {
        const payload = notice.payload as {
          request?: {
            description?: string;
            data?: {
              audience?: string;
              date?: string;
              meal?: string;
              servingTime?: string;
              allergens?: string;
            };
          };
        };
        const details = payload.request?.data;
        if (
          details?.audience === "STAFF" ||
          (notice.kind !== "MENU" && !ctx.relationship.canReceiveNotifications)
        )
          return [];
        return [
          {
            id: notice.id,
            kind: notice.kind,
            title: notice.title,
            payload: {
              request: {
                description: payload.request?.description,
                data: {
                  date: details?.date,
                  meal: details?.meal,
                  servingTime: details?.servingTime,
                  allergens: details?.allergens,
                },
              },
            },
          },
        ];
      }),
    };
  });
}
export async function decideGuardianHostelConsent(studentId: string, raw: unknown) {
  const input = z
    .object({
      id: z.string().uuid(),
      decision: z.enum(["APPROVE", "DECLINE"]),
      expectedDepartureAt: z.string().datetime(),
      expectedReturnBy: z.string().datetime(),
      remarks: z.string().min(3).max(400),
    })
    .strict()
    .parse(raw);
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    await tx.$queryRaw`SELECT id FROM hostel_leave_requests WHERE id = ${input.id}::uuid AND school_id = ${ctx.schoolId}::uuid FOR UPDATE`;
    const request = await tx.hostelLeaveRequest.findFirst({
      where: {
        id: input.id,
        schoolId: ctx.schoolId,
        studentId: ctx.student.id,
        guardianRelationshipId: ctx.relationship.id,
      },
    });
    const relationship = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: ctx.relationship.id,
        schoolId: ctx.schoolId,
        status: "ACTIVE",
        isAuthorizedPickup: true,
        verifiedAt: { not: null },
      },
    });
    if (!relationship || !request)
      throw new OperationsServiceError(
        "Verified linked guardian required.",
        403,
        "GUARDIAN_REQUIRED",
      );
    if (
      request.status !== "PENDING" ||
      request.guardianAuthorizedAt ||
      request.returnBy <= new Date()
    )
      throw new OperationsServiceError(
        "This request has already been decided or expired.",
        409,
        "CONSENT_NOT_PENDING",
      );
    if (
      request.departureAt.toISOString() !== new Date(input.expectedDepartureAt).toISOString() ||
      request.returnBy.toISOString() !== new Date(input.expectedReturnBy).toISOString()
    )
      throw new OperationsServiceError(
        "Request changed. Review the current details.",
        409,
        "STALE_CONSENT",
      );
    const updated = await tx.hostelLeaveRequest.update({
      where: { id: request.id },
      data: {
        guardianAuthorizedAt: input.decision === "APPROVE" ? new Date() : null,
        status: input.decision === "DECLINE" ? "REJECTED" : "PENDING",
        decisionReason: input.remarks,
      },
    });
    const allocation = await tx.hostelAllocation.findFirst({
      where: { id: request.allocationId, schoolId: ctx.schoolId },
    });
    if (allocation) {
      const room = await tx.hostelRoom.findFirst({
        where: { id: allocation.roomId, schoolId: ctx.schoolId },
      });
      if (room) {
        const assigned = await tx.hostelStaffAssignment.findMany({
          where: {
            schoolId: ctx.schoolId,
            hostelId: allocation.hostelId,
            active: true,
            OR: [
              { buildingId: null, floorId: null },
              { buildingId: room.buildingId, floorId: null },
              ...(room.floorId ? [{ floorId: room.floorId }] : []),
            ],
          },
          select: { userId: true },
        });
        await queueHostelInAppNotice(tx, {
          schoolId: ctx.schoolId,
          branchId: allocation.branchId,
          entityId: request.id,
          event: "guardian-consent-decision",
          audience: "staff",
          userIds: assigned.map((member) => member.userId),
        });
      }
    }
    await writeAuditEvent(
      tx,
      { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
      {
        action: "HOSTEL_PARENT_" + input.decision,
        entityType: "HostelLeaveRequest",
        entityId: request.id,
        metadata: { remarks: input.remarks },
      },
    );
    return updated;
  });
}
