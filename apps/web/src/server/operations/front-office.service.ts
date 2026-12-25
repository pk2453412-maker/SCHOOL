import "server-only";
import { randomUUID } from "node:crypto";
import { nextTenantNumber } from "@arclivo/database/numbering";
import type { Prisma } from "@arclivo/database/client";
import { assertOperationsBranchAccess, lockOperationsIdempotencyKey, OperationsServiceError, runOperationsTransaction, type OperationsTransactionScope } from "./operations-auth";
import { appointmentTransitionSchema, assertAppointmentTransition, findAppointmentConflict, guardianPickupRequestSchema, lostFoundClaimSchema, lostFoundDecisionSchema, lostFoundSchema, pickupDecisionSchema, pickupReleaseSchema, visitorAppointmentSchema, visitorCheckInSchema, visitorCheckoutSchema } from "@arclivo/operations/front-office";

async function audit(tx: Prisma.TransactionClient, scope: OperationsTransactionScope, action: string, entityType: string, entityId: string, metadata: Record<string, string | number | boolean | null> = {}) {
  const { writeAuditEvent } = await import("@arclivo/database/audit");
  await writeAuditEvent(tx, { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! }, { action, entityType, entityId, metadata });
}

export async function listFrontOfficeRecords(input: { limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("visitors.view", async (tx, scope) => {
    const branch = scope.branchId ? { branchId: scope.branchId } : {};
    const [visitors, appointments, pickups, lostFound, hostelPasses] = await Promise.all([
      tx.frontOfficeVisitor.findMany({ where: { schoolId: scope.schoolId, ...branch }, orderBy: [{ checkedInAt: "desc" }], take: limit, select: { id: true, visitorName: true, organization: true, hostEmployeeId: true, purpose: true, visitorCount: true, status: true, checkedInAt: true, passExpiresAt: true, checkedOutAt: true, branchId: true } }),
      tx.frontOfficeAppointment.findMany({ where: { schoolId: scope.schoolId, ...branch }, orderBy: [{ scheduledAt: "asc" }], take: limit }),
      tx.studentPickupRelease.findMany({ where: { schoolId: scope.schoolId, ...branch }, orderBy: [{ createdAt: "desc" }], take: limit, select: { id: true, studentId: true, pickupPersonName: true, reason: true, status: true, guardianConsentAt: true, identityVerifiedAt: true, releasedAt: true, createdAt: true, branchId: true, guardianId: true } }),
      tx.lostFoundItem.findMany({ where: { schoolId: scope.schoolId, ...branch }, orderBy: [{ foundAt: "desc" }], take: limit, select: { id: true, reference: true, description: true, foundAt: true, storageLocation: true, status: true, claimNotes: true, returnedAt: true, branchId: true } }),
      tx.hostelGatePass.findMany({ where: { schoolId: scope.schoolId, ...branch, status: { in: ["APPROVED", "RELEASED"] } }, orderBy: [{ createdAt: "desc" }], take: Math.min(limit, 50), select: { id: true, leaveRequestId: true, passNumber: true, pickupPersonName: true, purpose: true, status: true, validUntil: true, releasedAt: true, returnedAt: true, branchId: true } }),
    ]);

    const hostIds = [...new Set([...visitors.map((v) => v.hostEmployeeId), ...appointments.map((a) => a.hostEmployeeId)].filter((id): id is string => Boolean(id)))];
    const leaveIds = [...new Set(hostelPasses.map((p) => p.leaveRequestId))];
    const leaves = leaveIds.length > 0
      ? await tx.hostelLeaveRequest.findMany({ where: { schoolId: scope.schoolId, id: { in: leaveIds } }, select: { id: true, studentId: true } })
      : [];
    const studentIds = [...new Set([...pickups.map((p) => p.studentId), ...leaves.map((l) => l.studentId)])];
    const relIds = [...new Set(pickups.map((p) => p.guardianId))];

    const [hosts, students, guardianRels] = await Promise.all([
      hostIds.length > 0 ? tx.employee.findMany({ where: { schoolId: scope.schoolId, id: { in: hostIds } }, select: { id: true, displayName: true } }) : Promise.resolve([]),
      studentIds.length > 0 ? tx.student.findMany({ where: { schoolId: scope.schoolId, id: { in: studentIds } }, select: { id: true, preferredDisplayName: true, admissionNumber: true } }) : Promise.resolve([]),
      relIds.length > 0 ? tx.studentGuardianRelationship.findMany({ where: { schoolId: scope.schoolId, id: { in: relIds } }, select: { id: true, relationshipType: true, isAuthorizedPickup: true, status: true, revokedAt: true, verifiedAt: true, guardian: { select: { fullName: true } } } }) : Promise.resolve([]),
    ]);

    const hostMap = new Map(hosts.map((h) => [h.id, h.displayName]));
    const studentMap = new Map(students.map((s) => [s.id, s]));
    const relMap = new Map(guardianRels.map((r) => [r.id, r]));
    const leaveMap = new Map(leaves.map((l) => [l.id, l]));
    const now = new Date();

    return {
      visitors: visitors.map((v) => ({
        ...v,
        hostName: v.hostEmployeeId ? (hostMap.get(v.hostEmployeeId) ?? null) : null,
        passExpired: v.status === "CHECKED_IN" && v.passExpiresAt < now,
      })),
      appointments: appointments.map((a) => ({
        ...a,
        hostName: a.hostEmployeeId ? (hostMap.get(a.hostEmployeeId) ?? null) : null,
      })),
      pickupReleases: pickups.map((p) => {
        const stu = studentMap.get(p.studentId);
        const rel = relMap.get(p.guardianId);
        const authorizationValid = Boolean(
          rel && rel.status === "ACTIVE" && rel.isAuthorizedPickup && !rel.revokedAt && rel.verifiedAt,
        );
        return {
          ...p,
          studentName: stu?.preferredDisplayName ?? null,
          admissionNumber: stu?.admissionNumber ?? null,
          guardianName: rel?.guardian?.fullName ?? null,
          relationshipType: rel?.relationshipType ?? null,
          authorizationValid,
        };
      }),
      lostFound,
      hostelGatePasses: hostelPasses.map((gp) => {
        const lv = leaveMap.get(gp.leaveRequestId);
        const stu = lv ? studentMap.get(lv.studentId) : undefined;
        return {
          ...gp,
          studentName: stu?.preferredDisplayName ?? null,
          admissionNumber: stu?.admissionNumber ?? null,
          passExpired: gp.status === "APPROVED" && gp.validUntil <= now,
        };
      }),
    };
  });
}

export async function verifyFrontOfficeVisitorPass(rawToken: string) {
  const token = rawToken.trim().replace(/^VISITOR:/i, "").trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(token)) {
    throw new OperationsServiceError("Enter a valid visitor pass token UUID.", 400, "INVALID_PASS_TOKEN");
  }
  return runOperationsTransaction("visitors.view", async (tx, scope) => {
    const visitor = await tx.frontOfficeVisitor.findFirst({
      where: {
        schoolId: scope.schoolId,
        passToken: token,
        ...(scope.branchId ? { branchId: scope.branchId } : {}),
      },
      select: {
        id: true,
        visitorName: true,
        organization: true,
        purpose: true,
        status: true,
        checkedInAt: true,
        passExpiresAt: true,
        checkedOutAt: true,
        branchId: true,
      },
    });
    if (!visitor) {
      return { verified: false, state: "NOT_FOUND" as const, visitor: null };
    }
    await assertOperationsBranchAccess(tx, scope, "visitors.view", visitor.branchId);
    const now = new Date();
    const state =
      visitor.status === "CHECKED_OUT"
        ? ("CHECKED_OUT" as const)
        : visitor.passExpiresAt <= now
          ? ("EXPIRED" as const)
          : ("ACTIVE" as const);
    return {
      verified: state === "ACTIVE",
      state,
      visitor,
    };
  });
}

export async function checkInVisitor(rawInput: unknown) {
  const input = visitorCheckInSchema.parse(rawInput);
  return runOperationsTransaction("visitors.create", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.frontOfficeVisitor.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "visitors.view", prior.branchId);
      if (prior.visitorName !== input.visitorName || prior.organization !== (input.organization ?? null) || prior.contactPhone !== (input.contactPhone ?? null) || prior.purpose !== input.purpose || prior.visitorCount !== input.visitorCount || prior.hostEmployeeId !== (input.hostEmployeeId ?? null)) throw new OperationsServiceError("Idempotency key was used for a different visitor record.", 409, "IDEMPOTENCY_CONFLICT");
      return { ...prior, passToken: prior.passToken };
    }
    if (input.hostEmployeeId) {
      const employee = await tx.employee.findFirst({ where: { id: input.hostEmployeeId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { currentBranchId: true } });
      if (!employee) throw new OperationsServiceError("Active visitor host was not found.", 404, "HOST_NOT_FOUND");
      if (scope.branchId && employee.currentBranchId !== scope.branchId) throw new OperationsServiceError("Visitor host belongs to another branch.", 409, "BRANCH_MISMATCH");
    }
    const checkedInAt = new Date();
    const visitor = await tx.frontOfficeVisitor.create({ data: { schoolId: scope.schoolId, branchId: scope.branchId, visitorName: input.visitorName, organization: input.organization, contactPhone: input.contactPhone, hostEmployeeId: input.hostEmployeeId, purpose: input.purpose, visitorCount: input.visitorCount, status: "CHECKED_IN", passToken: randomUUID(), checkedInAt, passExpiresAt: new Date(checkedInAt.getTime() + 12 * 60 * 60 * 1000), checkedInByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    await audit(tx, scope, "VISITOR_CHECKED_IN", "FrontOfficeVisitor", visitor.id, {
      visitorCount: visitor.visitorCount,
      ...(visitor.hostEmployeeId ? { hostEmployeeId: visitor.hostEmployeeId } : {}),
    });
    return visitor;
  });
}

export async function checkOutVisitor(visitorId: string, rawInput: unknown) {
  const input = visitorCheckoutSchema.parse(rawInput);
  return runOperationsTransaction("visitors.update", async (tx, scope) => {
    const prior = await tx.frontOfficeVisitor.findFirst({ where: { schoolId: scope.schoolId, status: "CHECKED_OUT", checkedOutAt: { not: null }, id: visitorId } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "visitors.update", prior.branchId);
      return prior;
    }
    await tx.$queryRaw`SELECT "id" FROM "front_office_visitors" WHERE "id" = ${visitorId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const visitor = await tx.frontOfficeVisitor.findFirst({ where: { id: visitorId, schoolId: scope.schoolId } });
    if (!visitor || visitor.status !== "CHECKED_IN") throw new OperationsServiceError("Only a checked-in visitor can be checked out.", 409, "VISITOR_NOT_CHECKED_IN");
    await assertOperationsBranchAccess(tx, scope, "visitors.update", visitor.branchId);
    const updated = await tx.frontOfficeVisitor.update({ where: { id: visitor.id }, data: { status: "CHECKED_OUT", checkedOutAt: new Date(), checkedOutByUserId: scope.actor.userId } });
    await audit(tx, scope, "VISITOR_CHECKED_OUT", "FrontOfficeVisitor", visitor.id, { idempotencyKey: input.idempotencyKey });
    return updated;
  });
}

export async function createVisitorAppointment(rawInput: unknown) {
  const input = visitorAppointmentSchema.parse(rawInput);
  return runOperationsTransaction("visitors.create", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.frontOfficeAppointment.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "visitors.view", prior.branchId);
      if (prior.visitorName !== input.visitorName || prior.contactPhone !== (input.contactPhone ?? null) || prior.hostEmployeeId !== (input.hostEmployeeId ?? null) || prior.purpose !== input.purpose || prior.scheduledAt.toISOString() !== new Date(input.scheduledAt).toISOString()) throw new OperationsServiceError("Idempotency key was used for a different appointment.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    if (input.hostEmployeeId) {
      const employee = await tx.employee.findFirst({ where: { id: input.hostEmployeeId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { currentBranchId: true } });
      if (!employee) throw new OperationsServiceError("Active appointment host was not found.", 404, "HOST_NOT_FOUND");
      if (scope.branchId && employee.currentBranchId !== scope.branchId) throw new OperationsServiceError("Appointment host belongs to another branch.", 409, "BRANCH_MISMATCH");
      const lockKey = `${scope.schoolId}:front-office-appointment:${input.hostEmployeeId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      const scheduledAt = new Date(input.scheduledAt);
      const windowMs = 30 * 60 * 1000;
      const nearbyAppointments = await tx.frontOfficeAppointment.findMany({
        where: {
          schoolId: scope.schoolId,
          hostEmployeeId: input.hostEmployeeId,
          status: { notIn: ["CANCELLED", "NO_SHOW", "COMPLETED"] },
          scheduledAt: { gt: new Date(scheduledAt.getTime() - windowMs), lt: new Date(scheduledAt.getTime() + windowMs) },
        },
        select: { id: true, visitorName: true, hostEmployeeId: true, scheduledAt: true, status: true },
      });
      const conflict = findAppointmentConflict(nearbyAppointments, input.hostEmployeeId, scheduledAt);
      if (conflict) {
        throw new OperationsServiceError("Host already has an appointment within 30 minutes of the requested time.", 409, "HOST_APPOINTMENT_CONFLICT");
      }
    }
    return tx.frontOfficeAppointment.create({ data: { schoolId: scope.schoolId, branchId: scope.branchId, visitorName: input.visitorName, contactPhone: input.contactPhone, hostEmployeeId: input.hostEmployeeId, purpose: input.purpose, scheduledAt: new Date(input.scheduledAt), createdByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
  });
}

export async function transitionVisitorAppointment(appointmentId: string, rawInput: unknown) {
  const input = appointmentTransitionSchema.parse(rawInput);
  return runOperationsTransaction("visitors.update", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "front_office_appointments" WHERE "id" = ${appointmentId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const appointment = await tx.frontOfficeAppointment.findFirst({ where: { id: appointmentId, schoolId: scope.schoolId } });
    if (!appointment) throw new OperationsServiceError("Visitor appointment was not found.", 404, "APPOINTMENT_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "visitors.update", appointment.branchId);
    try { assertAppointmentTransition(appointment.status, input.status); }
    catch { throw new OperationsServiceError(`Appointment cannot transition from ${appointment.status} to ${input.status}.`, 409, "APPOINTMENT_TRANSITION_INVALID"); }
    if (["COMPLETED", "NO_SHOW"].includes(input.status) && appointment.scheduledAt > new Date()) throw new OperationsServiceError("An appointment cannot be completed or marked no-show before its scheduled time.", 409, "APPOINTMENT_NOT_DUE");
    const updated = await tx.frontOfficeAppointment.update({ where: { id: appointment.id }, data: { status: input.status } });
    await audit(tx, scope, `VISITOR_APPOINTMENT_${input.status}`, "FrontOfficeAppointment", appointment.id, { reason: input.reason ?? null, scheduledAt: appointment.scheduledAt.toISOString() });
    return updated;
  });
}

export async function createGuardianPickupRequest(rawInput: unknown) {
  const input = guardianPickupRequestSchema.parse(rawInput);
  return runOperationsTransaction("visitors.request_pickup", async (tx, scope) => {
    const link = await tx.guardianAccountLink.findFirst({ where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE" }, select: { guardianId: true } });
    if (!link) throw new OperationsServiceError("A verified guardian portal link is required for an early pickup request.", 403, "GUARDIAN_LINK_REQUIRED");
    const relationship = await tx.studentGuardianRelationship.findFirst({ where: { schoolId: scope.schoolId, studentId: input.studentId, guardianId: link.guardianId, status: "ACTIVE", isAuthorizedPickup: true, verifiedAt: { not: null } }, select: { id: true, studentId: true } });
    if (!relationship) throw new OperationsServiceError("This guardian is not verified as an authorized pickup contact for the student.", 403, "PICKUP_AUTHORIZATION_REQUIRED");
    const student = await tx.student.findFirst({ where: { id: relationship.studentId, schoolId: scope.schoolId, status: "ACTIVE" }, select: { currentBranchId: true } });
    if (!student) throw new OperationsServiceError("Active student was not found.", 404, "STUDENT_NOT_FOUND");
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.studentPickupRelease.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "visitors.view", prior.branchId);
      if (prior.studentId !== input.studentId || prior.guardianId !== relationship.id || prior.pickupPersonName !== input.pickupPersonName || prior.reason !== input.reason || prior.branchId !== student.currentBranchId) throw new OperationsServiceError("Idempotency key was used for a different pickup request.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    const pickup = await tx.studentPickupRelease.create({ data: { schoolId: scope.schoolId, branchId: student.currentBranchId, studentId: input.studentId, guardianId: relationship.id, pickupPersonName: input.pickupPersonName, reason: input.reason, guardianConsentAt: new Date(), guardianUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    await audit(tx, scope, "STUDENT_PICKUP_REQUESTED", "StudentPickupRelease", pickup.id, { studentId: pickup.studentId, guardianRelationshipId: relationship.id });
    return pickup;
  });
}

export async function rejectStudentPickup(pickupId: string, rawInput: unknown) {
  const input = pickupDecisionSchema.parse(rawInput);
  return runOperationsTransaction("visitors.update", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "student_pickup_releases" WHERE "id" = ${pickupId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const pickup = await tx.studentPickupRelease.findFirst({ where: { id: pickupId, schoolId: scope.schoolId } });
    if (!pickup || pickup.status !== "REQUESTED") throw new OperationsServiceError("Pending pickup request was not found.", 404, "PICKUP_NOT_PENDING");
    await assertOperationsBranchAccess(tx, scope, "visitors.update", pickup.branchId);
    const updated = await tx.studentPickupRelease.update({ where: { id: pickup.id }, data: { status: "REJECTED", verifiedByUserId: scope.actor.userId, identityVerifiedAt: new Date() } });
    await audit(tx, scope, "STUDENT_PICKUP_REJECTED", "StudentPickupRelease", pickup.id, { reason: input.reason });
    return updated;
  });
}

export async function releaseStudentPickup(pickupId: string, rawInput: unknown) {
  const input = pickupReleaseSchema.parse(rawInput);
  return runOperationsTransaction("visitors.update", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "student_pickup_releases" WHERE "id" = ${pickupId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const pickup = await tx.studentPickupRelease.findFirst({ where: { id: pickupId, schoolId: scope.schoolId } });
    if (!pickup || pickup.status !== "REQUESTED") throw new OperationsServiceError("Pending pickup request was not found.", 404, "PICKUP_NOT_PENDING");
    await assertOperationsBranchAccess(tx, scope, "visitors.update", pickup.branchId);
    if (!pickup.guardianConsentAt) throw new OperationsServiceError("Guardian consent timestamp is missing for this pickup request.", 409, "GUARDIAN_CONSENT_REQUIRED");
    if (pickup.guardianUserId === scope.actor.userId) throw new OperationsServiceError("Guardian consent and release verification must be completed by different people.", 403, "SEPARATION_OF_DUTIES");
    const relationship = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: pickup.guardianId,
        schoolId: scope.schoolId,
        studentId: pickup.studentId,
        status: "ACTIVE",
        isAuthorizedPickup: true,
        revokedAt: null,
        verifiedAt: { not: null },
      },
      select: { id: true },
    });
    if (!relationship) {
      throw new OperationsServiceError(
        "Guardian pickup authorization is no longer active or has been revoked.",
        403,
        "GUARDIAN_NOT_AUTHORIZED",
      );
    }
    const student = await tx.student.findFirst({
      where: { id: pickup.studentId, schoolId: scope.schoolId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!student) {
      throw new OperationsServiceError("Active student record is required before release.", 409, "STUDENT_NOT_ACTIVE");
    }
    const updated = await tx.studentPickupRelease.update({ where: { id: pickup.id }, data: { status: "RELEASED", identityVerifiedAt: new Date(), verifiedByUserId: scope.actor.userId, releasedAt: new Date(), releasedByUserId: scope.actor.userId } });
    await audit(tx, scope, "STUDENT_PICKUP_RELEASED", "StudentPickupRelease", pickup.id, { idempotencyKey: input.idempotencyKey, studentId: pickup.studentId });
    return updated;
  });
}

export async function createLostFoundItem(rawInput: unknown) {
  const input = lostFoundSchema.parse(rawInput);
  const requestedBranchId = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction("visitors.create", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.lostFoundItem.findUnique({ where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } } });
    if (prior) {
      await assertOperationsBranchAccess(tx, scope, "visitors.view", prior.branchId);
      if (prior.description !== input.description || prior.storageLocation !== input.storageLocation || prior.foundAt.toISOString() !== new Date(input.foundAt).toISOString() || prior.branchId !== (input.branchId === undefined ? scope.branchId : input.branchId)) throw new OperationsServiceError("Idempotency key was used for a different lost-and-found record.", 409, "IDEMPOTENCY_CONFLICT");
      return prior;
    }
    const reference = await nextTenantNumber(tx, { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! }, { seriesKey: "OPS_LOST_FOUND", prefix: "LF-", padding: 6 });
    const item = await tx.lostFoundItem.create({ data: { schoolId: scope.schoolId, branchId: input.branchId === undefined ? scope.branchId : input.branchId, reference, description: input.description, foundAt: new Date(input.foundAt), storageLocation: input.storageLocation, createdByUserId: scope.actor.userId, idempotencyKey: input.idempotencyKey } });
    await audit(tx, scope, "LOST_FOUND_RECORDED", "LostFoundItem", item.id, { reference });
    return item;
  }, { requestedBranchId });
}

export async function claimLostFoundItem(itemId: string, rawInput: unknown) {
  const input = lostFoundClaimSchema.parse(rawInput);
  return runOperationsTransaction("visitors.create", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "lost_found_items" WHERE "id" = ${itemId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const item = await tx.lostFoundItem.findFirst({ where: { id: itemId, schoolId: scope.schoolId, status: "FOUND" } });
    if (!item) throw new OperationsServiceError("Available lost-and-found record was not found.", 404, "ITEM_NOT_CLAIMABLE");
    await assertOperationsBranchAccess(tx, scope, "visitors.create", item.branchId);
    const updated = await tx.lostFoundItem.update({ where: { id: item.id }, data: { status: "CLAIM_REQUESTED", claimedByUserId: scope.actor.userId, claimNotes: input.claimNotes } });
    await audit(tx, scope, "LOST_FOUND_CLAIM_REQUESTED", "LostFoundItem", item.id);
    return updated;
  });
}

export async function decideLostFoundClaim(itemId: string, rawInput: unknown) {
  const input = lostFoundDecisionSchema.parse(rawInput);
  return runOperationsTransaction("visitors.update", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "lost_found_items" WHERE "id" = ${itemId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const item = await tx.lostFoundItem.findFirst({ where: { id: itemId, schoolId: scope.schoolId, status: "CLAIM_REQUESTED" } });
    if (!item) throw new OperationsServiceError("Lost-and-found claim request was not found.", 404, "CLAIM_NOT_PENDING");
    await assertOperationsBranchAccess(tx, scope, "visitors.update", item.branchId);
    if (input.decision === "RETURN" && item.claimedByUserId === scope.actor.userId) throw new OperationsServiceError("The staff reviewer cannot approve their own claim.", 403, "SEPARATION_OF_DUTIES");
    const updated = await tx.lostFoundItem.update({ where: { id: item.id }, data: input.decision === "RETURN" ? { status: "RETURNED", verifiedByUserId: scope.actor.userId, returnedAt: new Date() } : { status: "FOUND", claimedByUserId: null, claimNotes: null } });
    await audit(tx, scope, `LOST_FOUND_CLAIM_${input.decision}`, "LostFoundItem", item.id, { reason: input.reason });
    return updated;
  });
}
