import "server-only";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

type MeetingScope = {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
};

async function resolveGuardianContext() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access parent-teacher meetings.", 401, "UNAUTHENTICATED");
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new WorkspaceError(workspace.message, 403, workspace.status);
  }
  const scope: MeetingScope = {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };
  return { actor, workspace, scope };
}

async function findGuardianAndChildren(
  tx: Prisma.TransactionClient,
  scope: MeetingScope,
  academicSessionId: string | null,
) {
  const link = await tx.guardianAccountLink.findFirst({
    where: {
      schoolId: scope.schoolId,
      userId: scope.actorId,
      membershipId: scope.actorMembershipId,
      status: "ACTIVE",
    },
    select: { guardianId: true },
  });
  if (!link) {
    throw new WorkspaceError(
      "No active guardian identity is linked to this membership.",
      403,
      "GUARDIAN_LINK_REQUIRED",
    );
  }
  const relationships = await tx.studentGuardianRelationship.findMany({
    where: {
      schoolId: scope.schoolId,
      guardianId: link.guardianId,
      status: "ACTIVE",
      verifiedAt: { not: null }, revokedAt:null,
      canAccessAcademics: true,
      student: {
        archivedAt: null,
        enrollments: {
          some: {
            status: "ACTIVE",
            ...(academicSessionId ? { academicSessionId } : {}),
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
    select: {
      student: { select: { id: true, preferredDisplayName: true, admissionNumber: true } },
    },
  });
  return {
    children: relationships.map(({ student }) => ({
      id: student.id,
      name: student.preferredDisplayName,
      admissionNumber: student.admissionNumber,
    })),
  };
}

function meetingBranchFilter(
  workspace: Awaited<ReturnType<typeof resolveGuardianContext>>["workspace"],
) {
  const context = workspace.context;
  if (context.hasSchoolWideAccess) return {};
  const branchIds =
    context.branchScopeMode === "SINGLE_BRANCH" && context.branchId
      ? [context.branchId]
      : context.authorizedBranchIds;
  return {
    OR: [{ branchId: null }, ...(branchIds.length ? [{ branchId: { in: branchIds } }] : [])],
  };
}

export async function getParentTeacherMeetingOverview() {
  const { actor, workspace, scope } = await resolveGuardianContext();
  return withTenantTransaction(getPrismaClient(), scope, async (tx) => {
    const { children } = await findGuardianAndChildren(
      tx,
      scope,
      workspace.context.academicSessionId,
    );
    if (!children.length) return { children, slots: [], bookings: [] };
    const now = new Date();
    const branchFilter = meetingBranchFilter(workspace);
    const [slotRows, bookingRows] = await Promise.all([
      tx.parentTeacherMeetingSlot.findMany({
        where: {
          schoolId: scope.schoolId,
          status: "AVAILABLE",
          startTime: { gt: now },
          meeting: {
            is: {
              isActive: true,
              bookingOpensAt: { lte: now },
              bookingClosesAt: { gte: now },
              meetingDate: { gte: new Date(now.toISOString().slice(0, 10)) },
              ...(workspace.context.academicSessionId
                ? { academicSessionId: workspace.context.academicSessionId }
                : {}),
              ...branchFilter,
            },
          },
        },
        orderBy: { startTime: "asc" },
        take: 100,
        select: {
          id: true,
          teacherId: true,
          startTime: true,
          endTime: true,
          meeting: {
            select: {
              id: true,
              title: true,
              description: true,
              meetingDate: true,
              location: true,
            },
          },
        },
      }),
      tx.parentTeacherMeetingBooking.findMany({
        where: {
          schoolId: scope.schoolId,
          guardianUserId: actor.userId,
          studentId: { in: children.map((child) => child.id) },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          studentId: true,
          status: true,
          createdAt: true,
          meeting: { select: { id: true, title: true, meetingDate: true, location: true } },
          slot: { select: { teacherId: true, startTime: true, endTime: true } },
        },
      }),
    ]);
    const teacherIds = [
      ...new Set([
        ...slotRows.map((slot) => slot.teacherId),
        ...bookingRows.map((booking) => booking.slot.teacherId),
      ]),
    ];
    const teachers = teacherIds.length
      ? await tx.employee.findMany({
          where: { schoolId: scope.schoolId, id: { in: teacherIds }, status: "ACTIVE" },
          select: { id: true, displayName: true },
        })
      : [];
    const teacherNames = new Map(teachers.map((teacher) => [teacher.id, teacher.displayName]));
    return {
      children,
      slots: slotRows.map((slot) => ({
        id: slot.id,
        meetingId: slot.meeting.id,
        title: slot.meeting.title,
        description: slot.meeting.description,
        meetingDate: slot.meeting.meetingDate.toISOString().slice(0, 10),
        location: slot.meeting.location,
        teacherName: teacherNames.get(slot.teacherId) ?? "School teacher",
        startTime: slot.startTime.toISOString(),
        endTime: slot.endTime.toISOString(),
      })),
      bookings: bookingRows.map((booking) => ({
        id: booking.id,
        studentId: booking.studentId,
        meetingId: booking.meeting.id,
        status: booking.status,
        title: booking.meeting.title,
        meetingDate: booking.meeting.meetingDate.toISOString().slice(0, 10),
        location: booking.meeting.location,
        teacherName: teacherNames.get(booking.slot.teacherId) ?? "School teacher",
        startTime: booking.slot.startTime.toISOString(),
        endTime: booking.slot.endTime.toISOString(),
        createdAt: booking.createdAt.toISOString(),
        canCancel:
          ["PENDING", "CONFIRMED"].includes(booking.status) && booking.slot.startTime > now,
      })),
    };
  });
}

export async function bookParentTeacherMeeting(input: { studentId: string; slotId: string }) {
  const { actor, workspace, scope } = await resolveGuardianContext();
  const tenantContext = scope;
  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const { children } = await findGuardianAndChildren(
      tx,
      scope,
      workspace.context.academicSessionId,
    );
    if (!children.some((child) => child.id === input.studentId)) {
      throw new WorkspaceError(
        "The selected child is not available for this account.",
        404,
        "CHILD_NOT_FOUND",
      );
    }
    const now = new Date();
    const slot = await tx.parentTeacherMeetingSlot.findFirst({
      where: {
        id: input.slotId,
        schoolId: scope.schoolId,
        status: "AVAILABLE",
        meeting: {
          is: {
            isActive: true,
            bookingOpensAt: { lte: now },
            bookingClosesAt: { gte: now },
            meetingDate: { gte: new Date(now.toISOString().slice(0, 10)) },
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
            ...meetingBranchFilter(workspace),
          },
        },
      },
      select: { id: true, meetingId: true, teacherId: true, startTime: true, endTime: true },
    });
    if (!slot || slot.startTime <= now) {
      throw new WorkspaceError(
        "This meeting slot is no longer available.",
        409,
        "MEETING_SLOT_UNAVAILABLE",
      );
    }
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${scope.schoolId + ":" + input.studentId + ":" + slot.meetingId}, 0))`;
    const existing = await tx.parentTeacherMeetingBooking.findFirst({
      where: {
        schoolId: scope.schoolId,
        studentId: input.studentId,
        meetingId: slot.meetingId,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { id: true },
    });
    if (existing) {
      throw new WorkspaceError(
        "This child already has a booking for this meeting.",
        409,
        "MEETING_ALREADY_BOOKED",
      );
    }
    const reserved = await tx.parentTeacherMeetingSlot.updateMany({
      where: { id: slot.id, schoolId: scope.schoolId, status: "AVAILABLE" },
      data: { status: "BOOKED", bookedByUserId: actor.userId, bookedAt: now },
    });
    if (reserved.count !== 1) {
      throw new WorkspaceError(
        "This meeting slot was just booked. Refresh and choose another time.",
        409,
        "MEETING_SLOT_UNAVAILABLE",
      );
    }
    const booking = await tx.parentTeacherMeetingBooking.create({
      data: {
        schoolId: scope.schoolId,
        meetingId: slot.meetingId,
        slotId: slot.id,
        guardianUserId: actor.userId,
        studentId: input.studentId,
        status: "PENDING",
      },
      select: { id: true, status: true },
    });
    await writeAuditEvent(tx, tenantContext, {
      action: "PARENT_TEACHER_MEETING_BOOKED",
      entityType: "ParentTeacherMeetingBooking",
      entityId: booking.id,
      metadata: { studentId: input.studentId, meetingId: slot.meetingId },
    });
    const teacherLink = await tx.employeeAccountLink.findFirst({
      where: { schoolId: scope.schoolId, employeeId: slot.teacherId, status: "ACTIVE" },
      select: { userId: true },
    });
    if (teacherLink) {
      await tx.schoolNotification.upsert({
        where: {
          schoolId_recipientUserId_dedupeKey: {
            schoolId: scope.schoolId,
            recipientUserId: teacherLink.userId,
            dedupeKey: `parent-meeting-booked:${booking.id}`,
          },
        },
        create: {
          schoolId: scope.schoolId,
          recipientUserId: teacherLink.userId,
          category: "academics",
          severity: "INFO",
          title: "Parent-teacher meeting requested",
          body: `${children.find((child) => child.id === input.studentId)?.name ?? "A student"} requested ${slot.startTime.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`,
          actionHref: "/portal/teacher/meetings",
          entityType: "ParentTeacherMeetingBooking",
          entityId: booking.id,
          dedupeKey: `parent-meeting-booked:${booking.id}`,
        },
        update: {},
      });
    }
    return booking;
  });
}

export async function cancelParentTeacherMeetingBooking(bookingId: string, reason?: string) {
  const { actor, workspace, scope } = await resolveGuardianContext();
  return withTenantTransaction(getPrismaClient(), scope, async (tx) => {
    const { children } = await findGuardianAndChildren(
      tx,
      scope,
      workspace.context.academicSessionId,
    );
    const booking = await tx.parentTeacherMeetingBooking.findFirst({
      where: {
        id: bookingId,
        schoolId: scope.schoolId,
        guardianUserId: actor.userId,
        studentId: { in: children.map((child) => child.id) },
      },
      select: {
        id: true,
        slotId: true,
        status: true,
        slot: {
          select: {
            teacherId: true,
            startTime: true,
            meeting: { select: { title: true, bookingClosesAt: true } },
          },
        },
      },
    });
    if (!booking)
      throw new WorkspaceError("The meeting booking was not found.", 404, "BOOKING_NOT_FOUND");
    if (
      !["PENDING", "CONFIRMED"].includes(booking.status) ||
      booking.slot.startTime <= new Date()
    ) {
      throw new WorkspaceError(
        "This meeting booking can no longer be cancelled.",
        409,
        "BOOKING_CLOSED",
      );
    }
    const changed = await tx.parentTeacherMeetingBooking.updateMany({
      where: {
        id: booking.id,
        schoolId: scope.schoolId,
        guardianUserId: actor.userId,
        status: booking.status,
        slotId: booking.slotId,
      },
      data: {
        status: "CANCELLED_BY_PARENT",
        cancelledBy: "GUARDIAN",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() || null,
      },
    });
    if (changed.count !== 1) {
      throw new WorkspaceError(
        "This booking changed in another session. Refresh and try again.",
        409,
        "BOOKING_CHANGED",
      );
    }
    if (booking.slot.meeting.bookingClosesAt > new Date()) {
      await tx.parentTeacherMeetingSlot.updateMany({
        where: {
          id: booking.slotId,
          schoolId: scope.schoolId,
          status: "BOOKED",
          bookedByUserId: actor.userId,
        },
        data: { status: "AVAILABLE", bookedByUserId: null, bookedAt: null },
      });
    }
    await writeAuditEvent(tx, scope, {
      action: "PARENT_TEACHER_MEETING_CANCELLED",
      entityType: "ParentTeacherMeetingBooking",
      entityId: booking.id,
      metadata: { reasonProvided: Boolean(reason?.trim()) },
    });
    const teacherLink = await tx.employeeAccountLink.findFirst({
      where: { schoolId: scope.schoolId, employeeId: booking.slot.teacherId, status: "ACTIVE" },
      select: { userId: true },
    });
    if (teacherLink) {
      const dedupeKey = `parent-meeting-cancelled:${booking.id}`;
      await tx.schoolNotification.upsert({
        where: {
          schoolId_recipientUserId_dedupeKey: {
            schoolId: scope.schoolId,
            recipientUserId: teacherLink.userId,
            dedupeKey,
          },
        },
        create: {
          schoolId: scope.schoolId,
          recipientUserId: teacherLink.userId,
          category: "academics",
          severity: "INFO",
          title: "Parent-teacher meeting cancelled",
          body: `${booking.slot.meeting.title} was cancelled by the parent or guardian.`,
          actionHref: "/portal/teacher/meetings",
          entityType: "ParentTeacherMeetingBooking",
          entityId: booking.id,
          dedupeKey,
        },
        update: {},
      });
    }
    return { id: booking.id, status: "CANCELLED_BY_PARENT" as const };
  });
}

export async function rescheduleParentTeacherMeetingBooking(bookingId: string, newSlotId: string) {
  const { actor, workspace, scope } = await resolveGuardianContext();
  return withTenantTransaction(getPrismaClient(), scope, async (tx) => {
    const { children } = await findGuardianAndChildren(
      tx,
      scope,
      workspace.context.academicSessionId,
    );
    const existing = await tx.parentTeacherMeetingBooking.findFirst({
      where: {
        id: bookingId,
        schoolId: scope.schoolId,
        guardianUserId: actor.userId,
        studentId: { in: children.map((child) => child.id) },
      },
      select: {
        id: true,
        studentId: true,
        slotId: true,
        status: true,
        slot: {
          select: {
            startTime: true,
            meeting: { select: { id: true, title: true, bookingClosesAt: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new WorkspaceError("The meeting booking was not found.", 404, "BOOKING_NOT_FOUND");
    }
    if (
      !["PENDING", "CONFIRMED"].includes(existing.status) ||
      existing.slot.startTime <= new Date()
    ) {
      throw new WorkspaceError(
        "This meeting booking can no longer be rescheduled.",
        409,
        "BOOKING_CLOSED",
      );
    }
    if (existing.slotId === newSlotId) {
      return { id: existing.id, slotId: existing.slotId, status: existing.status };
    }
    const now = new Date();
    const targetSlot = await tx.parentTeacherMeetingSlot.findFirst({
      where: {
        id: newSlotId,
        meetingId: existing.slot.meeting.id,
        schoolId: scope.schoolId,
        status: "AVAILABLE",
        startTime: { gt: now },
        meeting: {
          is: {
            isActive: true,
            ...meetingBranchFilter(workspace),
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
            bookingOpensAt: { lte: now },
            bookingClosesAt: { gte: now },
          },
        },
      },
      select: { id: true, teacherId: true, meeting: { select: { title: true } } },
    });
    if (!targetSlot) {
      throw new WorkspaceError(
        "Selected appointment slot is no longer available.",
        409,
        "SLOT_UNAVAILABLE",
      );
    }
    const claimed = await tx.parentTeacherMeetingSlot.updateMany({
      where: { id: targetSlot.id, schoolId: scope.schoolId, status: "AVAILABLE" },
      data: { status: "BOOKED", bookedByUserId: actor.userId, bookedAt: now },
    });
    if (claimed.count !== 1) {
      throw new WorkspaceError("Selected slot was just booked by someone else.", 409, "SLOT_TAKEN");
    }
    const changed = await tx.parentTeacherMeetingBooking.updateMany({
      where: {
        id: existing.id,
        guardianUserId: actor.userId,
        schoolId: scope.schoolId,
        slotId: existing.slotId,
        status: existing.status,
      },
      data: { slotId: targetSlot.id, status: "PENDING" },
    });
    if (changed.count !== 1)
      throw new WorkspaceError("Booking changed. Refresh and try again.", 409, "BOOKING_CHANGED");
    const released = await tx.parentTeacherMeetingSlot.updateMany({
      where: {
        id: existing.slotId,
        schoolId: scope.schoolId,
        status: "BOOKED",
        bookedByUserId: actor.userId,
      },
      data: { status: "AVAILABLE", bookedByUserId: null, bookedAt: null },
    });
    if (released.count !== 1)
      throw new WorkspaceError("Booking changed. Refresh and try again.", 409, "BOOKING_CHANGED");
    const updated = { id: existing.id, slotId: targetSlot.id, status: "PENDING" as const };
    await writeAuditEvent(tx, scope, {
      action: "PARENT_TEACHER_MEETING_RESCHEDULED",
      entityType: "ParentTeacherMeetingBooking",
      entityId: existing.id,
      metadata: { previousSlotId: existing.slotId, newSlotId: targetSlot.id },
    });
    return updated;
  });
}
