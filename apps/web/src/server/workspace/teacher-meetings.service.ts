import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import type { Prisma } from "@arclivo/database/client";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { WorkspaceError, resolveSchoolWorkspaceContext } from "./workspace.service";

async function resolveTeacherMeetingScope() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access your meeting inbox.", 401, "UNAUTHENTICATED");
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") throw new WorkspaceError(workspace.message, 403, workspace.status);
  return {
    actor,
    tenant: { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
  };
}

async function hasTeacherMeetingPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: "school.parent_teacher_meetings.view" | "school.parent_teacher_meetings.manage",
) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (decision.allowed) return true;
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
  return (summary.scopedGrants ?? []).some(
    (g) =>
      g.permissionKey === permission &&
      g.scopes.some((s) => s === "ASSIGNED" || s === "CLASS" || s === "SUBJECT"),
  );
}

async function authorizeTeacher(tx: Prisma.TransactionClient, actor: VerifiedSchoolActor) {
  const allowed = await hasTeacherMeetingPermission(tx, actor, "school.parent_teacher_meetings.view");
  if (!allowed) throw new WorkspaceError("You are not authorized for this meeting inbox.", 403, "FORBIDDEN");
  const link = await tx.employeeAccountLink.findFirst({
    where: { schoolId: actor.schoolId!, userId: actor.userId, membershipId: actor.membershipId!, status: "ACTIVE", employee: { status: "ACTIVE" } },
    select: { employeeId: true },
  });
  if (!link) throw new WorkspaceError("No active employee profile is linked to this account.", 403, "EMPLOYEE_LINK_REQUIRED");
  return link.employeeId;
}

export async function getTeacherMeetingInbox() {
  const { actor, tenant } = await resolveTeacherMeetingScope();
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    const teacherId = await authorizeTeacher(tx, actor);
    const rows = await tx.parentTeacherMeetingBooking.findMany({
      where: { schoolId: tenant.schoolId, slot: { teacherId } },
      orderBy: [{ slot: { startTime: "asc" } }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        studentId: true,
        guardianUserId: true,
        status: true,
        teacherNotes: true,
        guardianNotes: true,
        createdAt: true,
        meeting: { select: { title: true, description: true, meetingDate: true, location: true } },
        slot: { select: { startTime: true, endTime: true } },
      },
    });
    const [students, guardians] = await Promise.all([
      tx.student.findMany({
        where: { schoolId: tenant.schoolId, id: { in: [...new Set(rows.map((row) => row.studentId))] } },
        select: { id: true, preferredDisplayName: true, admissionNumber: true },
      }),
      tx.user.findMany({
        where: { id: { in: [...new Set(rows.map((row) => row.guardianUserId))] } },
        select: { id: true, displayName: true },
      }),
    ]);
    const studentMap = new Map(students.map((student) => [student.id, student]));
    const guardianMap = new Map(guardians.map((guardian) => [guardian.id, guardian.displayName]));
    return {
      bookings: rows.map((row) => ({
        id: row.id,
        status: row.status,
        title: row.meeting.title,
        description: row.meeting.description,
        meetingDate: row.meeting.meetingDate.toISOString().slice(0, 10),
        location: row.meeting.location,
        startTime: row.slot.startTime.toISOString(),
        endTime: row.slot.endTime.toISOString(),
        createdAt: row.createdAt.toISOString(),
        studentName: studentMap.get(row.studentId)?.preferredDisplayName ?? "Student",
        admissionNumber: studentMap.get(row.studentId)?.admissionNumber ?? "",
        guardianName: guardianMap.get(row.guardianUserId) ?? "Parent or guardian",
        teacherNotes: row.teacherNotes,
        guardianNotes: row.guardianNotes,
      })),
    };
  });
}

export async function updateTeacherMeetingBooking(
  bookingId: string,
  input: { status: "CONFIRMED" | "CANCELLED_BY_TEACHER" | "COMPLETED" | "NO_SHOW"; notes?: string },
) {
  const { actor, tenant } = await resolveTeacherMeetingScope();
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    const managementAllowed = await hasTeacherMeetingPermission(
      tx,
      actor,
      "school.parent_teacher_meetings.manage",
    );
    if (!managementAllowed) throw new WorkspaceError("You are not authorized to update this meeting.", 403, "FORBIDDEN");
    const teacherId = await authorizeTeacher(tx, actor);
    const booking = await tx.parentTeacherMeetingBooking.findFirst({
      where: { id: bookingId, schoolId: tenant.schoolId, slot: { teacherId } },
      select: { id: true, status: true, slotId: true, guardianUserId: true, teacherNotes: true, slot: { select: { startTime: true, endTime: true, meeting: { select: { title: true, bookingClosesAt: true } } } } },
    });
    if (!booking) throw new WorkspaceError("Meeting booking not found.", 404, "BOOKING_NOT_FOUND");
    const now = new Date();
    const allowed =
      (input.status === "CONFIRMED" && booking.status === "PENDING" && booking.slot.startTime > now) ||
      (input.status === "CANCELLED_BY_TEACHER" && ["PENDING", "CONFIRMED"].includes(booking.status) && booking.slot.startTime > now) ||
      (["COMPLETED", "NO_SHOW"].includes(input.status) && booking.status === "CONFIRMED" && booking.slot.endTime <= now);
    if (!allowed) throw new WorkspaceError("This meeting booking can no longer be changed to that status.", 409, "BOOKING_TRANSITION_INVALID");
    const changed = await tx.parentTeacherMeetingBooking.updateMany({
      where: { id: booking.id, schoolId: tenant.schoolId, status: booking.status },
      data: {
        status: input.status,
        teacherNotes: input.notes?.trim() ? input.notes.trim() : booking.teacherNotes,
        ...(input.status === "CANCELLED_BY_TEACHER" ? { cancelledBy: "TEACHER", cancelledAt: now } : {}),
        ...(["COMPLETED", "NO_SHOW"].includes(input.status) ? { completedAt: now } : {}),
      },
    });
    if (changed.count !== 1) throw new WorkspaceError("This booking changed in another session. Reload and retry.", 409, "BOOKING_CHANGED");
    if (input.status === "CANCELLED_BY_TEACHER") {
      await tx.parentTeacherMeetingSlot.updateMany({ where: { id: booking.slotId, schoolId: tenant.schoolId }, data: { status: "CANCELLED" } });
    }
    await writeAuditEvent(tx, tenant, {
      action: "TEACHER_MEETING_BOOKING_UPDATED",
      entityType: "ParentTeacherMeetingBooking",
      entityId: booking.id,
      metadata: { status: input.status, notesProvided: Boolean(input.notes?.trim()) },
    });
    const dedupeKey = `teacher-meeting-updated:${booking.id}:${input.status}`;
    await tx.schoolNotification.upsert({
      where: { schoolId_recipientUserId_dedupeKey: { schoolId: tenant.schoolId, recipientUserId: booking.guardianUserId, dedupeKey } },
      create: {
        schoolId: tenant.schoolId,
        recipientUserId: booking.guardianUserId,
        category: "academics",
        severity: input.status === "COMPLETED" ? "SUCCESS" : input.status === "CANCELLED_BY_TEACHER" || input.status === "NO_SHOW" ? "WARNING" : "INFO",
        title: "Parent-teacher meeting updated",
        body: `${booking.slot.meeting.title} is now ${input.status.replaceAll("_", " ").toLowerCase()}.`,
        actionHref: "/portal/parent/meetings",
        entityType: "ParentTeacherMeetingBooking",
        entityId: booking.id,
        dedupeKey,
      },
      update: {},
    });
    return { id: booking.id, status: input.status };
  });
}
