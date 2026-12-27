import "server-only";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import {
  calculateStudentAttendancePercentage,
  type StudentAttendanceStatus,
} from "@arclivo/attendance";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { calculateDueAt, canRenewLoan } from "@arclivo/library";
import { isStudentInAssignmentAudience, studentAssignmentDeadline } from "@arclivo/lms/assignments";
import {
  classifyAssignmentStatus,
  isPendingWork,
  studentSchoolDate,
  studentScore,
} from "@arclivo/portal-core";
import { calculateSyllabusCompletion } from "@arclivo/lms";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";
import { resolveEffectiveAttendancePolicyInTx } from "@/server/attendance/attendance-auth";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getIsoWeekRange, getLocalClockInTimezone } from "./portal-time";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

export type GuardianPermissionGate =
  "academics" | "attendance" | "fees" | "documents" | "notifications";

export interface LinkedGuardianPortalContext {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  guardian: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string;
    occupation: string | null;
    addressSummary: string | null;
  };
  relationship: {
    id: string;
    relationshipType: string;
    isPrimaryContact: boolean;
    canAccessAcademics: boolean;
    canAccessAttendance: boolean;
    canAccessFees: boolean;
    canAccessDocuments: boolean;
    canReceiveNotifications: boolean;
  };
  student: {
    id: string;
    admissionNumber: string;
    preferredDisplayName: string;
    dateOfBirth: Date | null;
    gender: string | null;
    photoAssetId: string | null;
    currentBranchId: string | null;
  };
  school: {
    id: string;
    name: string;
    schoolCode: string | null;
    defaultTimezone: string;
    logoAssetId: string | null;
  };
  enrollment: {
    id: string;
    branchId: string;
    branchName: string;
    academicSessionId: string;
    academicSessionName: string;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    academicClassId: string | null;
    classSectionId: string | null;
  } | null;
  availableSessions: Array<{
    id: string;
    name: string;
    status: string;
    isCurrent: boolean;
    startMonth?: string;
    endMonth?: string;
  }>;
}

export async function runLinkedGuardianPortalTx<T>(
  options: {
    studentId?: string | null;
    academicSessionId?: string | null;
    requirePermission?: GuardianPermissionGate;
  },
  callback: (tx: Prisma.TransactionClient, ctx: LinkedGuardianPortalContext) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access guardian portal features.", 401, "UNAUTHENTICATED");
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new WorkspaceError(workspace.message, 403, workspace.status);
  }
  const schoolId = actor.schoolId;

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const guardianLink = await tx.guardianAccountLink.findFirst({
        where: {
          schoolId,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        include: {
          guardian: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              occupation: true,
              addressSummary: true,
            },
          },
        },
      });
      if (!guardianLink) {
        throw new WorkspaceError(
          "No active guardian profile is linked to this school account.",
          403,
          "GUARDIAN_LINK_REQUIRED",
        );
      }

      const relationships = await tx.studentGuardianRelationship.findMany({
        where: {
          schoolId,
          guardianId: guardianLink.guardianId,
          status: "ACTIVE",
          verifiedAt: { not: null },
          revokedAt: null,
          student: { archivedAt: null },
        },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              preferredDisplayName: true,
              dateOfBirth: true,
              gender: true,
              photoAssetId: true,
              currentBranchId: true,
            },
          },
        },
        orderBy: [{ isPrimaryContact: "desc" }, { createdAt: "asc" }],
        take: 25,
      });

      const rel = options.studentId
        ? relationships.find((r) => r.student.id === options.studentId)
        : relationships[0];
      if (!rel) {
        throw new WorkspaceError(
          "Child record is not authorized under your guardian account.",
          403,
          "GUARDIAN_CHILD_FORBIDDEN",
        );
      }

      if (
        (options.requirePermission === "academics" && !rel.canAccessAcademics) ||
        (options.requirePermission === "attendance" && !rel.canAccessAttendance) ||
        (options.requirePermission === "fees" && !rel.canAccessFees) ||
        (options.requirePermission === "documents" && !rel.canAccessDocuments) ||
        (options.requirePermission === "notifications" && !rel.canReceiveNotifications)
      ) {
        throw new WorkspaceError(
          `Guardian permission for ${options.requirePermission} is disabled for this child.`,
          403,
          "GUARDIAN_PERMISSION_DISABLED",
        );
      }

      const [school, enrollments, sessions] = await Promise.all([
        tx.school.findFirstOrThrow({
          where: { id: schoolId },
          select: {
            id: true,
            name: true,
            schoolCode: true,
            defaultTimezone: true,
            profile: { select: { logoAssetId: true } },
          },
        }),
        tx.studentEnrollment.findMany({
          where: { schoolId, studentId: rel.student.id },
          include: {
            branch: { select: { name: true } },
            academicSession: { select: { id: true, name: true, status: true, isCurrent: true } },
          },
          orderBy: [{ enrollmentDate: "desc" }, { createdAt: "desc" }],
          take: 15,
        }),
        tx.academicSession.findMany({
          where: { schoolId },
          orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
          select: {
            id: true,
            name: true,
            status: true,
            isCurrent: true,
            startDate: true,
            endDate: true,
          },
          take: 12,
        }),
      ]);

      const requestedSessionId = options.academicSessionId ?? workspace.context.academicSessionId;
      const chosenEnrollment =
        enrollments.find(
          (e) =>
            requestedSessionId &&
            e.academicSessionId === requestedSessionId &&
            e.status === "ACTIVE",
        ) ??
        enrollments.find((e) => requestedSessionId && e.academicSessionId === requestedSessionId) ??
        enrollments.find((e) => e.status === "ACTIVE") ??
        enrollments[0] ??
        null;

      if (
        options.academicSessionId &&
        chosenEnrollment?.academicSessionId !== options.academicSessionId
      ) {
        throw new WorkspaceError(
          "This child was not enrolled in that session.",
          404,
          "SESSION_NOT_FOUND",
        );
      }

      let academicClassId: string | null = null;
      let classSectionId: string | null = null;
      if (chosenEnrollment) {
        const cls = await tx.academicClass.findFirst({
          where: {
            schoolId,
            academicSessionId: chosenEnrollment.academicSessionId,
            branchId: chosenEnrollment.branchId,
            OR: [{ name: chosenEnrollment.className }, { code: chosenEnrollment.className }],
          },
          select: { id: true },
        });
        academicClassId = cls?.id ?? null;
        if (cls && chosenEnrollment.sectionName) {
          const sec = await tx.classSection.findFirst({
            where: {
              schoolId,
              academicClassId: cls.id,
              OR: [{ name: chosenEnrollment.sectionName }, { code: chosenEnrollment.sectionName }],
            },
            select: { id: true },
          });
          classSectionId = sec?.id ?? null;
        }
      }

      return callback(tx, {
        schoolId,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        guardian: {
          id: guardianLink.guardian.id,
          fullName: guardianLink.guardian.fullName,
          email: guardianLink.guardian.email,
          phone: guardianLink.guardian.phone,
          occupation: guardianLink.guardian.occupation,
          addressSummary: guardianLink.guardian.addressSummary,
        },
        relationship: {
          id: rel.id,
          relationshipType: rel.relationshipType,
          isPrimaryContact: rel.isPrimaryContact,
          canAccessAcademics: rel.canAccessAcademics,
          canAccessAttendance: rel.canAccessAttendance,
          canAccessFees: rel.canAccessFees,
          canAccessDocuments: rel.canAccessDocuments,
          canReceiveNotifications: rel.canReceiveNotifications,
        },
        student: rel.student,
        school: {
          id: school.id,
          name: school.name,
          schoolCode: school.schoolCode,
          defaultTimezone: school.defaultTimezone,
          logoAssetId: school.profile?.logoAssetId ?? null,
        },
        enrollment: chosenEnrollment
          ? {
              id: chosenEnrollment.id,
              branchId: chosenEnrollment.branchId,
              branchName: chosenEnrollment.branch.name,
              academicSessionId: chosenEnrollment.academicSessionId,
              academicSessionName: chosenEnrollment.academicSession.name,
              className: chosenEnrollment.className,
              sectionName: chosenEnrollment.sectionName,
              rollNumber: chosenEnrollment.rollNumber,
              academicClassId,
              classSectionId,
            }
          : null,
        availableSessions: sessions
          .filter((session) => enrollments.some((e) => e.academicSessionId === session.id))
          .map(({ startDate, endDate, ...session }) => ({
            ...session,
            startMonth: startDate?.toISOString().slice(0, 7),
            endMonth: endDate?.toISOString().slice(0, 7),
          })),
      });
    },
  );
}

export async function getVerifiedGuardianChildProfile(
  studentId?: string | null,
  academicSessionId?: string | null,
) {
  return runLinkedGuardianPortalTx({ studentId, academicSessionId }, async (tx, ctx) => {
    const classTeacher = ctx.enrollment?.classSectionId
      ? await tx.classSection.findFirst({
          where: { id: ctx.enrollment.classSectionId, schoolId: ctx.schoolId },
          include: {
            classTeacherEmployee: { select: { id: true, displayName: true, officialEmail: true } },
          },
        })
      : null;

    const assignedClassTeacher =
      !classTeacher?.classTeacherEmployee && ctx.enrollment?.classSectionId
        ? await tx.classTeacherAssignment.findFirst({
            where: {
              schoolId: ctx.schoolId,
              sectionId: ctx.enrollment.classSectionId,
              isActive: true,
              academicSessionId: ctx.enrollment.academicSessionId,
            },
            include: {
              employee: { select: { id: true, displayName: true, officialEmail: true } },
            },
          })
        : null;

    const teacherRow = ctx.relationship.canAccessAcademics
      ? (classTeacher?.classTeacherEmployee ?? assignedClassTeacher?.employee ?? null)
      : null;

    return {
      student: {
        id: ctx.student.id,
        name: ctx.student.preferredDisplayName,
        admissionNumber: ctx.student.admissionNumber,
        rollNumber: ctx.enrollment?.rollNumber ?? null,
        className: ctx.enrollment?.className ?? null,
        sectionName: ctx.enrollment?.sectionName ?? null,
        academicSessionId: ctx.enrollment?.academicSessionId ?? null,
        academicSessionName: ctx.enrollment?.academicSessionName ?? null,
        branchName: ctx.enrollment?.branchName ?? null,
        dateOfBirth: ctx.student.dateOfBirth
          ? ctx.student.dateOfBirth.toISOString().slice(0, 10)
          : null,
        gender: ctx.student.gender ?? null,
        photoUrl: ctx.student.photoAssetId
          ? `/api/v1/school/self-service/parent/assets?kind=PHOTO&studentId=${encodeURIComponent(ctx.student.id)}`
          : null,
        classTeacher: teacherRow
          ? {
              employeeId: teacherRow.id,
              name: teacherRow.displayName,
              officialEmail: teacherRow.officialEmail,
            }
          : null,
      },
      school: {
        id: ctx.school.id,
        name: ctx.school.name,
        code: ctx.school.schoolCode,
        timezone: ctx.school.defaultTimezone,
        logoUrl: ctx.school.logoAssetId
          ? `/api/v1/school/self-service/parent/assets?kind=SCHOOL_LOGO&studentId=${encodeURIComponent(ctx.student.id)}`
          : null,
      },
      guardian: ctx.guardian,
      relationship: ctx.relationship,
      availableSessions: ctx.availableSessions,
    };
  });
}

const assignmentAudience = {
  select: { audienceType: true, targetId: true, studentIdsJson: true, extendedDueAt: true },
} as const;

function guardianAssignmentScope(ctx: LinkedGuardianPortalContext): Prisma.AssignmentWhereInput {
  const enrollment = ctx.enrollment;
  if (!enrollment?.academicClassId) return { id: { in: [] } };
  const scope = {
    branchId: enrollment.branchId,
    academicSessionId: enrollment.academicSessionId,
    academicClassId: enrollment.academicClassId,
  };
  return {
    schoolId: ctx.schoolId,
    ...scope,
    status: "PUBLISHED",
    OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }],
    classroom: {
      ...scope,
      isActive: true,
      OR: [{ classSectionId: null }, { classSectionId: enrollment.classSectionId }],
    },
  };
}

export async function readVerifiedGuardianAsset(
  kind: "PHOTO" | "SCHOOL_LOGO" | "ASSIGNMENT_FILE",
  studentId: string,
  fileAssetId?: string,
) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    let targetAssetId: string | null = null;
    if (kind === "PHOTO") {
      targetAssetId = ctx.student.photoAssetId;
    } else if (kind === "SCHOOL_LOGO") {
      targetAssetId = ctx.school.logoAssetId;
    } else if (kind === "ASSIGNMENT_FILE" && fileAssetId) {
      if (!ctx.relationship.canAccessAcademics) {
        throw new WorkspaceError(
          "Academic file access is disabled for this child.",
          403,
          "FORBIDDEN",
        );
      }
      const studentSubmission = {
        studentId: ctx.student.id,
        assignment: guardianAssignmentScope(ctx),
      };
      const [att, subAtt, fbAtt] = await Promise.all([
        tx.assignmentAttachment.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            assignment: guardianAssignmentScope(ctx),
          },
          select: {
            fileAssetId: true,
            assignment: { select: { classroomId: true, audiences: assignmentAudience } },
          },
        }),
        tx.submissionAttachment.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            submission: studentSubmission,
          },
          select: { fileAssetId: true },
        }),
        tx.assignmentFeedback.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            isPublished: true,
            submission: studentSubmission,
          },
          select: { fileAssetId: true },
        }),
      ]);
      targetAssetId =
        att && isStudentInAssignmentAudience({ ...att.assignment, studentId: ctx.student.id })
          ? att.fileAssetId
          : (subAtt?.fileAssetId ?? fbAtt?.fileAssetId ?? null);
    }

    if (!targetAssetId) {
      throw new WorkspaceError("Authorized asset not found.", 404, "ASSET_NOT_FOUND");
    }
    const fa = await tx.fileAsset.findFirst({
      where: { id: targetAssetId, schoolId: ctx.schoolId },
      select: { storageKey: true, mimeType: true, originalFilename: true },
    });
    if (!fa) throw new WorkspaceError("Asset file missing.", 404, "ASSET_NOT_FOUND");
    const diskPath = resolveSafeStoragePath(getStorageRoot(), ...fa.storageKey.split("/"));
    const buffer = await readFile(diskPath);
    return {
      buffer,
      mimeType: fa.mimeType || "application/octet-stream",
      filename: fa.originalFilename,
    };
  });
}

export async function getVerifiedGuardianChildTimetable(
  studentId?: string | null,
  dateIsoParam?: string | null,
) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "academics" },
    async (tx, ctx) => {
      const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);
      const effectiveDateIso =
        dateIsoParam && z.iso.date().safeParse(dateIsoParam).success ? dateIsoParam : clock.dateIso;

      if (!ctx.enrollment?.academicClassId) {
        return {
          dateIso: effectiveDateIso,
          todayDate: clock.dateIso,
          currentMinutes: clock.minutesOfDay,
          className: ctx.enrollment?.className ?? null,
          sectionName: ctx.enrollment?.sectionName ?? null,
          slots: [],
          weekDays: [],
        };
      }

      const { weekStart, weekEnd } = getIsoWeekRange(effectiveDateIso);
      const publishedTimetables = await tx.timetable.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: ctx.enrollment.academicSessionId,
          branchId: ctx.enrollment.branchId,
          lifecycleStatus: "PUBLISHED",
          publishedVersionId: { not: null },
          archivedAt: null,
        },
        select: { id: true, publishedVersionId: true, effectiveFrom: true, effectiveTo: true },
        orderBy: { effectiveFrom: "desc" },
      });
      const versions = new Map(
        publishedTimetables.flatMap((t) =>
          t.publishedVersionId && t.effectiveFrom <= weekEnd && t.effectiveTo >= weekStart
            ? [[t.publishedVersionId, t] as const]
            : [],
        ),
      );
      const versionIds = [...versions.keys()];

      const [entries, overrides, holidays, periodSlots, workingDays] = await Promise.all([
        versionIds.length > 0
          ? tx.timetableEntry.findMany({
              where: {
                schoolId: ctx.schoolId,
                versionId: { in: versionIds },
                academicClassId: ctx.enrollment.academicClassId,
                ...(ctx.enrollment.classSectionId
                  ? { OR: [{ sectionId: ctx.enrollment.classSectionId }, { sectionId: null }] }
                  : { sectionId: null }),
              },
              include: {
                subject: { select: { id: true, name: true, code: true, colorHex: true } },
                primaryTeacher: { select: { id: true, displayName: true } },
                classroom: { select: { id: true, code: true, name: true } },
                periodSlot: {
                  select: { label: true, periodOrder: true, slotType: true },
                },
              },
              orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
            })
          : Promise.resolve([]),
        versionIds.length > 0
          ? tx.timetableOverride.findMany({
              where: {
                schoolId: ctx.schoolId,
                versionId: { in: versionIds },
                status: "ACTIVE",
                overrideDate: { gte: weekStart, lte: weekEnd },
              },
              include: {
                substituteTeacher: { select: { displayName: true } },
                newClassroom: { select: { code: true, name: true } },
              },
            })
          : Promise.resolve([]),
        tx.academicHoliday.findMany({
          where: {
            schoolId: ctx.schoolId,
            academicSessionId: ctx.enrollment.academicSessionId,
            OR: [{ branchId: null }, { branchId: ctx.enrollment.branchId }],
            startDate: { lte: weekEnd },
            endDate: { gte: weekStart },
          },
          select: { title: true, startDate: true, endDate: true, isWorkingOverride: true },
        }),
        tx.periodSlot.findMany({
          where: {
            schoolId: ctx.schoolId,
            slotType: { in: ["SHORT_BREAK", "LUNCH", "ASSEMBLY"] },
            template: {
              branchId: ctx.enrollment.branchId,
              academicSessionId: ctx.enrollment.academicSessionId,
              isActive: true,
            },
          },
          orderBy: { periodOrder: "asc" },
          take: 10,
        }),
        tx.workingDayConfig.findMany({
          where: {
            schoolId: ctx.schoolId,
            branchId: ctx.enrollment.branchId,
            academicSessionId: ctx.enrollment.academicSessionId,
          },
          select: { weekday: true, isWorkingDay: true },
        }),
      ]);

      const workingDayMap = new Map(workingDays.map((w) => [w.weekday, w.isWorkingDay]));
      const weekDays = Array.from({ length: 7 }, (_, offset) => {
        const dt = new Date(weekStart);
        dt.setUTCDate(weekStart.getUTCDate() + offset);
        const iso = dt.toISOString().slice(0, 10);
        const dow = dt.getUTCDay();
        const applicable = holidays.filter((h) => dt >= h.startDate && dt <= h.endDate);
        const workingOverride = applicable.some((h) => h.isWorkingOverride);
        const holiday = workingOverride ? undefined : applicable[0];
        const isWeekend = !workingOverride && !(workingDayMap.get(dow) ?? dow !== 0);
        const dayEntries = entries.filter((e) => {
          const version = versions.get(e.versionId);
          return (
            e.weekday === dow && version && dt >= version.effectiveFrom && dt <= version.effectiveTo
          );
        });
        const slots = dayEntries.map((entry) => {
          const ov = overrides.find(
            (o) => o.baseEntryId === entry.id && o.overrideDate.toISOString().slice(0, 10) === iso,
          );
          const startMinute = ov?.newStartMinute ?? entry.startMinute;
          const endMinute = ov?.newEndMinute ?? entry.endMinute;
          return {
            id: entry.id,
            periodOrder: entry.periodSlot?.periodOrder ?? 0,
            periodLabel: entry.periodSlot?.label ?? "Period",
            isBreak: false,
            startTime: ov?.newStartTime ?? entry.startTime,
            endTime: ov?.newEndTime ?? entry.endTime,
            startMinute,
            endMinute,
            subjectId: entry.subject.id,
            subjectName: entry.subject.name,
            subjectCode: entry.subject.code,
            teacherName: ov?.substituteTeacher?.displayName ?? entry.primaryTeacher.displayName,
            roomName:
              ov?.newClassroom?.name ??
              entry.classroom?.name ??
              ov?.newClassroom?.code ??
              entry.classroom?.code ??
              null,
            isCancelled: ov?.overrideType === "CANCELLED",
            overrideReason: ov?.reason ?? null,
            isCurrentPeriod:
              iso === clock.dateIso &&
              clock.minutesOfDay >= startMinute &&
              clock.minutesOfDay < endMinute &&
              ov?.overrideType !== "CANCELLED",
          };
        });
        const breaks =
          slots.length > 0 && !holiday && !isWeekend
            ? periodSlots.map((b) => ({
                id: `break:${b.id}:${iso}`,
                periodOrder: b.periodOrder,
                periodLabel: b.label,
                isBreak: true,
                startTime: b.startTime,
                endTime: b.endTime,
                startMinute: b.startMinute,
                endMinute: b.endMinute,
                subjectId: null,
                subjectName: b.label,
                subjectCode: b.slotType,
                teacherName: null,
                roomName: null,
                isCancelled: false,
                overrideReason: null,
                isCurrentPeriod: false,
              }))
            : [];
        const combined = [...slots, ...breaks].sort((a, b) => a.startMinute - b.startMinute);
        return {
          dateIso: iso,
          weekday: dow,
          isHoliday: Boolean(holiday),
          holidayTitle: holiday?.title ?? null,
          isWeekend,
          slots: holiday || isWeekend ? [] : combined,
        };
      });

      const activeDay = weekDays.find((d) => d.dateIso === effectiveDateIso) ?? weekDays[0];
      return {
        dateIso: effectiveDateIso,
        todayDate: clock.dateIso,
        currentMinutes: clock.minutesOfDay,
        className: ctx.enrollment.className,
        sectionName: ctx.enrollment.sectionName,
        isHoliday: activeDay?.isHoliday ?? false,
        holidayTitle: activeDay?.holidayTitle ?? null,
        isWeekend: activeDay?.isWeekend ?? false,
        slots: activeDay?.slots ?? [],
        weekDays,
      };
    },
  );
}

export async function getVerifiedGuardianAcademicsOverview(
  studentId?: string | null,
  academicSessionId?: string | null,
) {
  return runLinkedGuardianPortalTx(
    { studentId, academicSessionId, requirePermission: "academics" },
    async (tx, ctx) => {
      const classId = ctx.enrollment?.academicClassId;
      const sessionId = ctx.enrollment?.academicSessionId;
      if (!classId || !sessionId) {
        return {
          studentId: ctx.student.id,
          academicSessionId: sessionId ?? null,
          availableSessions: ctx.availableSessions,
          subjects: [],
          assignmentStats: { total: 0, submitted: 0, reviewed: 0, overdue: 0 },
          recentRemarks: [],
          publishedResultsTrend: [],
        };
      }

      const [
        teacherAssigns,
        syllabuses,
        assignments,
        submissions,
        publishedResults,
        publishedRemarks,
      ] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId: ctx.schoolId,
            academicSessionId: sessionId,
            academicClassId: classId,
            status: "ACTIVE",
            ...(ctx.enrollment?.classSectionId
              ? { OR: [{ sectionId: ctx.enrollment.classSectionId }, { sectionId: null }] }
              : { sectionId: null }),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            employee: { select: { id: true, displayName: true, officialEmail: true } },
          },
        }),
        tx.syllabus.findMany({
          where: {
            schoolId: ctx.schoolId,
            academicSessionId: sessionId,
            academicClassId: classId,
            status: "PUBLISHED",
          },
          include: {
            versions: {
              where: { isActive: true },
              include: {
                chapters: {
                  include: {
                    topics: { select: { id: true } },
                    progressRecords: { orderBy: { updatedAt: "desc" } },
                  },
                },
              },
              take: 1,
            },
          },
        }),
        tx.assignment.findMany({
          where: guardianAssignmentScope(ctx),
          select: { id: true, dueAt: true, classroomId: true, audiences: assignmentAudience },
        }),
        tx.assignmentSubmission.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
          },
          include: {
            grade: {
              select: { gradeStatus: true },
            },
          },
        }),
        tx.studentExaminationResult.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            academicSessionId: sessionId,
            isPublished: true,
            status: { not: "WITHHELD" },
            resultVersion: { isPublished: true },
          },
          include: {
            examination: { select: { id: true, name: true, startDate: true } },
            subjectResults: {
              include: { subject: { select: { id: true, name: true } } },
            },
          },
          orderBy: { examination: { startDate: "desc" } },
          take: 12,
        }),
        tx.studentAssessmentRemark.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            examination: { academicSessionId: sessionId },
            status: { in: ["APPROVED", "PUBLISHED"] },
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        }),
      ]);

      const subMap = new Map(submissions.map((s) => [s.assignmentId, s]));
      const today = studentSchoolDate(new Date(), ctx.school.defaultTimezone);
      let submitted = 0;
      let reviewed = 0;
      let overdue = 0;
      let total = 0;
      for (const a of assignments) {
        if (!isStudentInAssignmentAudience({ ...a, studentId: ctx.student.id })) continue;
        total++;
        const sub = subMap.get(a.id);
        const dueAt = studentAssignmentDeadline(a, ctx.student.id);
        const state = classifyAssignmentStatus(
          {
            dueAt,
            submissions: sub
              ? [{ status: sub.status, grade: sub.grade?.gradeStatus === "PUBLISHED" }]
              : [],
          },
          today,
          ctx.school.defaultTimezone,
        );
        if (state === "SUBMITTED" || state === "REVIEWED") submitted++;
        if (state === "REVIEWED") reviewed++;
        if (isPendingWork(state) && studentSchoolDate(dueAt, ctx.school.defaultTimezone) < today)
          overdue++;
      }

      const subjectMap = new Map<
        string,
        {
          id: string;
          name: string;
          code: string;
          teacherName: string | null;
          syllabusCompletionPercent: number | null;
          latestPercentage: number | null;
          latestGrade: string | null;
        }
      >();
      for (const ta of teacherAssigns) {
        if (!subjectMap.has(ta.subjectId)) {
          subjectMap.set(ta.subjectId, {
            id: ta.subjectId,
            name: ta.subject.name,
            code: ta.subject.code,
            teacherName: ta.employee.displayName,
            syllabusCompletionPercent: null,
            latestPercentage: null,
            latestGrade: null,
          });
        }
      }
      for (const syl of syllabuses) {
        const version = syl.versions[0];
        if (!version || version.chapters.length === 0) continue;
        const teachers = new Set(
          teacherAssigns.filter((ta) => ta.subjectId === syl.subjectId).map((ta) => ta.employee.id),
        );
        const pct = calculateSyllabusCompletion(
          version.chapters.map((c) => {
            const prog = c.progressRecords.find((record) => teachers.has(record.teacherEmpId));
            return {
              chapterId: c.id,
              weightPoints: c.weightBps,
              completedTopicsCount: prog?.completedTopics ?? 0,
              totalTopicsCount: Math.max(1, c.topics.length),
              status: prog?.status ?? "NOT_STARTED",
            };
          }),
        );
        const item = subjectMap.get(syl.subjectId);
        if (item) {
          item.syllabusCompletionPercent = pct.completionPercentage;
        }
      }
      const latestExam = publishedResults[0];
      if (latestExam) {
        for (const sr of latestExam.subjectResults) {
          const { percentage: pctValue, grade } = studentScore({
            id: sr.id,
            status: sr.status,
            isMissingAssessment: sr.isMissingAssessment,
            obtainedMarks: Number(sr.obtainedMarks),
            maxMarks: Number(sr.maxMarks),
            grade: sr.grade,
            percentage: Number(sr.percentage),
          });
          const item = subjectMap.get(sr.subjectId);
          if (item) {
            item.latestPercentage = pctValue;
            item.latestGrade = grade;
          } else {
            subjectMap.set(sr.subjectId, {
              id: sr.subjectId,
              name: sr.subject.name,
              code: "",
              teacherName: null,
              syllabusCompletionPercent: null,
              latestPercentage: pctValue,
              latestGrade: grade,
            });
          }
        }
      }

      return {
        studentId: ctx.student.id,
        academicSessionId: sessionId,
        availableSessions: ctx.availableSessions,
        subjects: Array.from(subjectMap.values()),
        assignmentStats: {
          total,
          submitted,
          reviewed,
          overdue,
        },
        recentRemarks: publishedRemarks
          .filter((r) =>
            publishedResults.some((result) => result.examinationId === r.examinationId),
          )
          .map((r) => ({
            id: r.id,
            role: r.remarkRole,
            text: r.remarkText,
          })),
        publishedResultsTrend: publishedResults
          .slice()
          .reverse()
          .map((r) => ({
            examinationId: r.examinationId,
            examinationName: r.examination.name,
            status: r.status,
            percentage: Number(r.percentage),
            overallGrade: r.overallGrade,
            obtainedMarksTotal: Number(r.obtainedMarksTotal),
            maxMarksTotal: Number(r.maxMarksTotal),
            startDate: r.examination.startDate.toISOString().slice(0, 10),
          })),
      };
    },
  );
}

export async function getVerifiedGuardianHomeworkDetail(studentId: string, assignmentId: string) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "academics" },
    async (tx, ctx) => {
      const assignment = await tx.assignment.findFirst({
        where: {
          id: z.string().uuid().parse(assignmentId),
          ...guardianAssignmentScope(ctx),
        },
        include: {
          audiences: assignmentAudience,
          subject: { select: { id: true, name: true, code: true } },
          createdByEmployee: { select: { id: true, displayName: true } },
          attachments: {
            include: {
              fileAsset: {
                select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
              },
            },
          },
        },
      });
      if (
        !assignment ||
        !isStudentInAssignmentAudience({ ...assignment, studentId: ctx.student.id })
      ) {
        throw new WorkspaceError("Homework assignment not found.", 404, "ASSIGNMENT_NOT_FOUND");
      }

      const submission = await tx.assignmentSubmission.findFirst({
        where: {
          schoolId: ctx.schoolId,
          assignmentId: assignment.id,
          studentId: ctx.student.id,
        },
        include: {
          attachments: {
            include: {
              fileAsset: { select: { id: true, originalFilename: true, mimeType: true } },
            },
          },
          grade: true,
          feedbacks: {
            where: { isPublished: true },
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      });

      const isPublishedGrade = submission?.grade?.gradeStatus === "PUBLISHED";
      return {
        id: assignment.id,
        title: assignment.title,
        instructions: assignment.instructions,
        assignmentType: assignment.assignmentType,
        submissionMode: assignment.submissionMode,
        maxMarks: assignment.maxMarks ? Number(assignment.maxMarks) : null,
        assignedDate: assignment.assignedDate.toISOString().slice(0, 10),
        dueAt: studentAssignmentDeadline(assignment, ctx.student.id).toISOString(),
        schoolTimezone: ctx.school.defaultTimezone,
        allowLateSubmission: assignment.allowLateSubmission,
        subject: assignment.subject,
        teacherName: assignment.createdByEmployee?.displayName ?? null,
        attachments: assignment.attachments.map((att) => ({
          fileAssetId: att.fileAsset.id,
          filename: att.fileAsset.originalFilename,
          mimeType: att.fileAsset.mimeType,
          downloadUrl: `/api/v1/school/self-service/parent/assets?kind=ASSIGNMENT_FILE&studentId=${encodeURIComponent(ctx.student.id)}&fileAssetId=${encodeURIComponent(att.fileAsset.id)}`,
        })),
        submission: submission
          ? {
              status: submission.status,
              submittedAt: submission.submittedAt?.toISOString() ?? null,
              isLate: submission.isLate,
              textResponse: submission.textResponse,
              externalRefUrl: submission.externalRefUrl,
              attachments: submission.attachments.map((sa) => ({
                fileAssetId: sa.fileAsset.id,
                filename: sa.fileAsset.originalFilename,
                mimeType: sa.fileAsset.mimeType,
                downloadUrl: `/api/v1/school/self-service/parent/assets?kind=ASSIGNMENT_FILE&studentId=${encodeURIComponent(ctx.student.id)}&fileAssetId=${encodeURIComponent(sa.fileAsset.id)}`,
              })),
              publishedGrade: isPublishedGrade
                ? {
                    obtainedMarks:
                      submission.grade?.obtainedMarks !== null &&
                      submission.grade?.obtainedMarks !== undefined
                        ? Number(submission.grade.obtainedMarks)
                        : null,
                    maxMarks:
                      submission.grade?.maxMarksSnapshot !== null &&
                      submission.grade?.maxMarksSnapshot !== undefined
                        ? Number(submission.grade.maxMarksSnapshot)
                        : null,
                    letterGrade: submission.grade?.letterGrade ?? null,
                    publishedAt: submission.grade?.publishedAt?.toISOString() ?? null,
                  }
                : null,
              publishedFeedback: submission.feedbacks.map((f) => ({
                id: f.id,
                text: f.feedbackText,
                createdAt: f.createdAt.toISOString(),
              })),
            }
          : null,
      };
    },
  );
}

export async function getVerifiedGuardianExaminationsOverview(
  studentId?: string | null,
  academicSessionId?: string | null,
) {
  return runLinkedGuardianPortalTx(
    { studentId, academicSessionId, requirePermission: "academics" },
    async (tx, ctx) => {
      const classId = ctx.enrollment?.academicClassId;
      const sessionId = ctx.enrollment?.academicSessionId;
      if (!classId || !sessionId) {
        return {
          academicSessionId: sessionId ?? null,
          availableSessions: ctx.availableSessions,
          examinations: [],
        };
      }

      const exams = await tx.examination.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: sessionId,
          archivedAt: null,
          status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "RESULT_PUBLISHED", "COMPLETED"] },
          examClasses: { some: { schoolId: ctx.schoolId, academicClassId: classId } },
        },
        include: {
          term: { select: { name: true } },
          examType: { select: { name: true } },
          schedules: {
            where: {
              academicClassId: classId,
              scheduleVersion: { status: "PUBLISHED" },
              ...(ctx.enrollment?.classSectionId
                ? {
                    OR: [
                      { classSectionId: ctx.enrollment.classSectionId },
                      { classSectionId: null },
                    ],
                  }
                : { classSectionId: null }),
            },
            include: {
              subject: { select: { id: true, name: true, code: true } },
              examinationRoom: { include: { classroom: { select: { name: true, code: true } } } },
            },
            orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
          },
          admitCards: {
            where: { studentId: ctx.student.id, revokedAt: null, storageKey: { not: null } },
            orderBy: { issuedAt: "desc" },
            take: 1,
          },
          studentResults: {
            where: {
              studentId: ctx.student.id,
              isPublished: true,
              status: { not: "WITHHELD" },
              resultVersion: { isPublished: true },
            },
            orderBy: { createdAt: "desc" },
            include: {
              subjectResults: {
                include: { subject: { select: { id: true, name: true, code: true } } },
                orderBy: { subject: { name: "asc" } },
              },
            },
            take: 1,
          },
        },
        orderBy: { startDate: "asc" },
      });

      const reportCards = await tx.reportCard.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.student.id,
          academicSessionId: sessionId,
          isSuperseded: false,
          storageKey: { not: null },
          resultVersion: { isPublished: true },
        },
        select: {
          id: true,
          studentResultId: true,
          reportCardNumber: true,
          issuedAt: true,
        },
      });
      const rcByResult = new Map(reportCards.map((rc) => [rc.studentResultId, rc]));

      return {
        academicSessionId: sessionId,
        availableSessions: ctx.availableSessions,
        examinations: exams.map((exam) => {
          const admitCard = exam.admitCards[0] ?? null;
          const result = exam.studentResults[0] ?? null;
          const reportCard = result ? (rcByResult.get(result.id) ?? null) : null;
          return {
            id: exam.id,
            name: exam.name,
            code: exam.code,
            status: exam.status,
            termName: exam.term?.name ?? null,
            examTypeName: exam.examType?.name ?? null,
            startDate: exam.startDate.toISOString().slice(0, 10),
            endDate: exam.endDate.toISOString().slice(0, 10),
            instructions: exam.instructions ?? null,
            schedules: exam.schedules.map((s) => ({
              id: s.id,
              subjectId: s.subject.id,
              subjectName: s.subject.name,
              subjectCode: s.subject.code,
              examDate: s.examDate.toISOString().slice(0, 10),
              startMinute: s.startMinute,
              endMinute: s.endMinute,
              sessionSlot: s.sessionSlot,
              roomName:
                s.examinationRoom?.classroom?.name ?? s.examinationRoom?.classroom?.code ?? null,
              instructions: s.instructions ?? null,
            })),
            admitCard: admitCard
              ? {
                  id: admitCard.id,
                  cardNumber: admitCard.cardNumber,
                  downloadUrl: `/api/v1/school/examinations/admit-cards/${admitCard.id}/pdf`,
                }
              : null,
            publishedResult: result
              ? {
                  status: result.status,
                  obtainedMarksTotal: Number(result.obtainedMarksTotal),
                  maxMarksTotal: Number(result.maxMarksTotal),
                  percentage: Number(result.percentage),
                  overallGrade: result.overallGrade,
                  subjectResults: result.subjectResults.map((sr) => ({
                    status: sr.status,
                    isMissingAssessment: sr.isMissingAssessment,
                    subjectId: sr.subjectId,
                    subjectName: sr.subject.name,
                    obtainedMarks: Number(sr.obtainedMarks),
                    maxMarks: Number(sr.maxMarks),
                    grade: sr.grade,
                    remarks: null as string | null,
                  })),
                }
              : null,
            reportCard: reportCard
              ? {
                  id: reportCard.id,
                  reportCardNumber: reportCard.reportCardNumber,
                  issuedAt: reportCard.issuedAt.toISOString().slice(0, 10),
                  pdfUrl: `/api/v1/school/self-service/parent/report-cards/${reportCard.id}/pdf`,
                }
              : null,
          };
        }),
      };
    },
  );
}

export async function getVerifiedGuardianFeeStructure(
  studentId?: string | null,
  academicSessionId?: string | null,
) {
  return runLinkedGuardianPortalTx(
    { studentId, academicSessionId, requirePermission: "fees" },
    async (tx, ctx) => {
      const sessionId = ctx.enrollment?.academicSessionId;
      const assignments = await tx.studentFeeAssignment.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.student.id,
          ...(sessionId ? { academicSessionId: sessionId } : {}),
        },
        include: {
          structure: {
            include: {
              items: {
                include: { feeCategory: { select: { id: true, name: true, code: true } } },
                orderBy: { createdAt: "asc" },
              },
              installments: { orderBy: { dueDate: "asc" } },
              lateFeeRule: true,
            },
          },
        },
        orderBy: { assignedAt: "desc" },
        take: 5,
      });

      const feeConcessions = await tx.studentFeeConcession.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.student.id,
          status: "APPROVED",
        },
        include: {
          discount: {
            select: { name: true, discountKind: true, amountMinor: true, basisPoints: true },
          },
        },
      });

      return {
        studentId: ctx.student.id,
        assignments: assignments.map((a) => ({
          id: a.id,
          status: a.status,
          structureName: a.structure.name,
          currency: a.structure.currency,
          effectiveFrom: a.structure.effectiveFrom.toISOString().slice(0, 10),
          effectiveTo: a.structure.effectiveTo?.toISOString().slice(0, 10) ?? null,
          items: a.structure.items.map((item) => ({
            id: item.id,
            categoryId: item.feeCategoryId,
            categoryName: item.feeCategory.name,
            categoryCode: item.feeCategory.code,
            amountMinor: item.amountMinor.toString(),
            optional: item.optional,
            refundPolicy: item.refundPolicy,
          })),
          installments: a.structure.installments.map((inst) => ({
            id: inst.id,
            label: inst.label,
            dueDate: inst.dueDate.toISOString().slice(0, 10),
            amountMinor: inst.amountMinor.toString(),
            gracePeriodDays: inst.gracePeriodDays,
            lateFeeEligible: inst.lateFeeEligible,
          })),
          lateFeeRule: a.structure.lateFeeRule
            ? {
                name: a.structure.lateFeeRule.name,
                calculationKind: a.structure.lateFeeRule.calculationKind,
                fixedAmountMinor: a.structure.lateFeeRule.fixedAmountMinor?.toString() ?? null,
                dailyAmountMinor: a.structure.lateFeeRule.dailyAmountMinor?.toString() ?? null,
                basisPoints: a.structure.lateFeeRule.basisPoints ?? null,
                gracePeriodDays: a.structure.lateFeeRule.gracePeriodDays,
              }
            : null,
        })),
        concessions: feeConcessions.map((c) => ({
          id: c.id,
          name: c.discount.name,
          discountKind: c.discount.discountKind,
          amountMinor: c.discount.amountMinor?.toString() ?? null,
          basisPoints: c.discount.basisPoints ?? null,
        })),
      };
    },
  );
}

export async function getVerifiedGuardianTeachersAndThreads(studentId?: string | null) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "academics" },
    async (tx, ctx) => {
      const classId = ctx.enrollment?.academicClassId;
      const sessionId = ctx.enrollment?.academicSessionId;
      const [subjectTeachers, classSection, classTeacherAssignments, conversations] =
        await Promise.all([
          classId && sessionId
            ? tx.teacherAcademicAssignment.findMany({
                where: {
                  schoolId: ctx.schoolId,
                  academicSessionId: sessionId,
                  academicClassId: classId,
                  status: "ACTIVE",
                  OR: [{ sectionId: ctx.enrollment?.classSectionId ?? null }, { sectionId: null }],
                },
                include: {
                  subject: { select: { name: true, code: true } },
                  employee: { select: { id: true, displayName: true, officialEmail: true } },
                },
              })
            : Promise.resolve([]),
          ctx.enrollment?.classSectionId
            ? tx.classSection.findFirst({
                where: { id: ctx.enrollment.classSectionId, schoolId: ctx.schoolId },
                include: {
                  classTeacherEmployee: {
                    select: { id: true, displayName: true, officialEmail: true },
                  },
                },
              })
            : Promise.resolve(null),
          ctx.enrollment?.classSectionId && sessionId
            ? tx.classTeacherAssignment.findMany({
                where: {
                  schoolId: ctx.schoolId,
                  sectionId: ctx.enrollment.classSectionId,
                  academicSessionId: sessionId,
                  isActive: true,
                },
                include: {
                  employee: { select: { id: true, displayName: true, officialEmail: true } },
                },
              })
            : Promise.resolve([]),
          tx.communicationConversation.findMany({
            where: {
              schoolId: ctx.schoolId,
              linkedStudentId: ctx.student.id,
              participants: {
                some: {
                  schoolId: ctx.schoolId,
                  OR: [{ participantId: ctx.actorId }, { participantId: ctx.guardian.id }],
                },
              },
            },
            include: {
              assignments: {
                include: {
                  assignedEmployee: { select: { id: true, displayName: true } },
                },
                orderBy: { assignedAt: "desc" },
                take: 1,
              },
              inboundMessages: { orderBy: { receivedAt: "desc" }, take: 1 },
              outboundMessages: { orderBy: { createdAt: "desc" }, take: 1 },
            },
            orderBy: { lastMessageAt: "desc" },
            take: 40,
          }),
        ]);

      const directoryMap = new Map<
        string,
        {
          employeeId: string;
          name: string;
          roleLabel: string;
          subjects: string[];
          officialEmail: string | null;
        }
      >();

      const ctEmp =
        classSection?.classTeacherEmployee ?? classTeacherAssignments[0]?.employee ?? null;
      if (ctEmp) {
        directoryMap.set(ctEmp.id, {
          employeeId: ctEmp.id,
          name: ctEmp.displayName,
          roleLabel: "Class Teacher",
          subjects: [],
          officialEmail: ctEmp.officialEmail,
        });
      }

      for (const st of subjectTeachers) {
        const existing = directoryMap.get(st.employee.id);
        if (existing) {
          if (!existing.subjects.includes(st.subject.name)) existing.subjects.push(st.subject.name);
        } else {
          directoryMap.set(st.employee.id, {
            employeeId: st.employee.id,
            name: st.employee.displayName,
            roleLabel: "Subject Teacher",
            subjects: [st.subject.name],
            officialEmail: st.employee.officialEmail,
          });
        }
      }

      return {
        studentId: ctx.student.id,
        teachers: Array.from(directoryMap.values()),
        threads: conversations.map((c) => {
          const lastIn = c.inboundMessages[0];
          const lastOut = c.outboundMessages[0];
          const lastText =
            lastIn && lastOut
              ? lastIn.receivedAt >= lastOut.createdAt
                ? lastIn.bodyText
                : lastOut.bodyText
              : (lastIn?.bodyText ?? lastOut?.bodyText ?? "");
          return {
            id: c.id,
            subject: c.subject,
            status: c.status,
            teacherName: c.assignments[0]?.assignedEmployee?.displayName ?? "School Staff",
            teacherEmployeeId: c.assignments[0]?.assignedEmployeeId ?? null,
            lastMessagePreview: lastText.slice(0, 140),
            lastMessageAt: c.lastMessageAt.toISOString(),
            // The inbox counter tracks incoming messages for staff, not guardian reads.
            lastFromSchool: Boolean(lastOut && (!lastIn || lastOut.createdAt > lastIn.receivedAt)),
          };
        }),
      };
    },
  );
}

export async function getVerifiedGuardianThreadDetail(studentId: string, conversationId: string) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "academics" },
    async (tx, ctx) => {
      const convo = await tx.communicationConversation.findFirst({
        where: {
          id: z.string().uuid().parse(conversationId),
          schoolId: ctx.schoolId,
          linkedStudentId: ctx.student.id,
          participants: {
            some: {
              schoolId: ctx.schoolId,
              OR: [{ participantId: ctx.actorId }, { participantId: ctx.guardian.id }],
            },
          },
        },
        include: {
          assignments: {
            include: { assignedEmployee: { select: { id: true, displayName: true } } },
            orderBy: { assignedAt: "desc" },
            take: 1,
          },
          inboundMessages: { orderBy: { receivedAt: "asc" } },
          outboundMessages: { orderBy: { createdAt: "asc" } },
        },
      });
      if (!convo) {
        throw new WorkspaceError("Conversation thread not found.", 404, "CONVERSATION_NOT_FOUND");
      }

      const timeline = [
        ...convo.inboundMessages.map((m) => ({
          id: m.id,
          senderKind: "PARENT" as const,
          senderLabel: ctx.guardian.fullName,
          body: m.bodyText,
          sentAt: m.receivedAt.toISOString(),
        })),
        ...convo.outboundMessages.map((m) => ({
          id: m.id,
          senderKind: "TEACHER" as const,
          senderLabel: convo.assignments[0]?.assignedEmployee?.displayName ?? "Teacher",
          body: m.bodyText,
          sentAt: m.createdAt.toISOString(),
        })),
      ].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));

      return {
        id: convo.id,
        subject: convo.subject,
        status: convo.status,
        teacherName: convo.assignments[0]?.assignedEmployee?.displayName ?? "Assigned Teacher",
        messages: timeline,
      };
    },
  );
}

const sendParentMessageSchema = z
  .object({
    studentId: z.string().uuid(),
    conversationId: z.string().uuid().optional(),
    teacherEmployeeId: z.string().uuid().optional(),
    subject: z.string().trim().min(2).max(180).optional(),
    bodyText: z.string().trim().min(1).max(2000),
  })
  .strict();

export async function sendVerifiedGuardianTeacherMessage(rawInput: unknown) {
  const input = sendParentMessageSchema.parse(rawInput);
  return runLinkedGuardianPortalTx(
    { studentId: input.studentId, requirePermission: "academics" },
    async (tx, ctx) => {
      const now = new Date();
      if (input.conversationId) {
        const existing = await tx.communicationConversation.findFirst({
          where: {
            id: input.conversationId,
            schoolId: ctx.schoolId,
            linkedStudentId: ctx.student.id,
            participants: {
              some: {
                schoolId: ctx.schoolId,
                OR: [{ participantId: ctx.actorId }, { participantId: ctx.guardian.id }],
              },
            },
          },
          include: {
            assignments: { orderBy: { assignedAt: "desc" }, take: 1 },
          },
        });
        if (!existing) {
          throw new WorkspaceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
        }
        const msg = await tx.inboundMessage.create({
          data: {
            schoolId: ctx.schoolId,
            conversationId: existing.id,
            channel: "IN_APP",
            senderAddress: `guardian:${ctx.guardian.id}`,
            providerMessageId: `pmsg_${randomUUID()}`,
            bodyText: input.bodyText,
            receivedAt: now,
          },
        });
        await tx.communicationConversation.update({
          where: { id: existing.id },
          data: { lastMessageAt: now, unreadCount: { increment: 1 }, status: "OPEN" },
        });
        return { conversationId: existing.id, messageId: msg.id };
      }

      if (!input.teacherEmployeeId) {
        throw new WorkspaceError("Select an assigned teacher to message.", 400, "TEACHER_REQUIRED");
      }

      // Strictly verify the employee teaches or is class teacher of the linked child
      const classId = ctx.enrollment?.academicClassId;
      const sessionId = ctx.enrollment?.academicSessionId;
      const [assignedSubject, assignedSection, classSection] = await Promise.all([
        classId && sessionId
          ? tx.teacherAcademicAssignment.findFirst({
              where: {
                schoolId: ctx.schoolId,
                employeeId: input.teacherEmployeeId,
                academicSessionId: sessionId,
                academicClassId: classId,
                OR: [{ sectionId: ctx.enrollment?.classSectionId ?? null }, { sectionId: null }],
                status: "ACTIVE",
              },
              select: { id: true },
            })
          : Promise.resolve(null),
        ctx.enrollment?.classSectionId && sessionId
          ? tx.classTeacherAssignment.findFirst({
              where: {
                schoolId: ctx.schoolId,
                employeeId: input.teacherEmployeeId,
                sectionId: ctx.enrollment.classSectionId,
                academicSessionId: sessionId,
                isActive: true,
              },
              select: { id: true },
            })
          : Promise.resolve(null),
        ctx.enrollment?.classSectionId
          ? tx.classSection.findFirst({
              where: {
                id: ctx.enrollment.classSectionId,
                schoolId: ctx.schoolId,
                OR: [
                  { classTeacherEmployeeId: input.teacherEmployeeId },
                  { assistantClassTeacherEmployeeId: input.teacherEmployeeId },
                ],
              },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);
      if (!assignedSubject && !assignedSection && !classSection) {
        throw new WorkspaceError(
          "Messages can only be sent to teachers assigned to your child's class.",
          403,
          "TEACHER_NOT_ASSIGNED_TO_CHILD",
        );
      }

      const teacher = await tx.employee.findFirstOrThrow({
        where: { id: input.teacherEmployeeId, schoolId: ctx.schoolId },
        select: { id: true, displayName: true },
      });

      const conversation = await tx.communicationConversation.create({
        data: {
          schoolId: ctx.schoolId,
          branchId: ctx.enrollment?.branchId ?? null,
          channel: "IN_APP",
          subject: input.subject ?? `${ctx.student.preferredDisplayName} · Academic Query`,
          resolutionStatus: "VERIFIED",
          linkedStudentId: ctx.student.id,
          status: "OPEN",
          lastMessageAt: now,
          unreadCount: 1,
        },
      });
      await tx.conversationParticipant.createMany({
        data: [
          {
            schoolId: ctx.schoolId,
            conversationId: conversation.id,
            participantType: "GUARDIAN",
            participantId: ctx.actorId,
            displayName: ctx.guardian.fullName,
          },
          {
            schoolId: ctx.schoolId,
            conversationId: conversation.id,
            participantType: "TEACHER",
            participantId: teacher.id,
            displayName: teacher.displayName,
          },
        ],
      });
      await tx.conversationAssignment.create({
        data: {
          schoolId: ctx.schoolId,
          conversationId: conversation.id,
          assignedEmployeeId: teacher.id,
          assignedByUserId: ctx.actorId,
          department: "ACADEMICS",
        },
      });
      const msg = await tx.inboundMessage.create({
        data: {
          schoolId: ctx.schoolId,
          conversationId: conversation.id,
          channel: "IN_APP",
          senderAddress: `guardian:${ctx.guardian.id}`,
          providerMessageId: `pmsg_${randomUUID()}`,
          bodyText: input.bodyText,
          receivedAt: now,
        },
      });

      const teacherLink = await tx.employeeAccountLink.findFirst({
        where: { schoolId: ctx.schoolId, employeeId: teacher.id, status: "ACTIVE" },
        select: { userId: true },
      });
      if (teacherLink) {
        await tx.schoolNotification.create({
          data: {
            schoolId: ctx.schoolId,
            recipientUserId: teacherLink.userId,
            category: "communication",
            severity: "INFO",
            title: `Parent message regarding ${ctx.student.preferredDisplayName}`,
            body: input.bodyText.slice(0, 140),
            actionHref: "/teacher/messages",
            entityType: "CommunicationConversation",
            entityId: conversation.id,
            dedupeKey: `parent-msg:${msg.id}`,
          },
        });
      }

      await writeAuditEvent(
        tx,
        { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
        {
          action: "PARENT_TEACHER_MESSAGE_SENT",
          entityType: "CommunicationConversation",
          entityId: conversation.id,
          metadata: { studentId: ctx.student.id },
        },
      );

      return { conversationId: conversation.id, messageId: msg.id };
    },
  );
}

export async function getVerifiedGuardianLibraryOverview(studentId?: string | null) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const members = await tx.libraryMember.findMany({
      where: { schoolId: ctx.schoolId, studentId: ctx.student.id, status: "ACTIVE" },
      select: { id: true, libraryId: true },
    });
    if (!members.length) {
      return {
        studentId: ctx.student.id,
        hasMembership: false,
        loans: [],
      };
    }

    const loans = await tx.libraryLoan.findMany({
      where: { schoolId: ctx.schoolId, memberId: { in: members.map(({ id }) => id) } },
      include: {
        copy: {
          include: {
            edition: {
              include: { title: { select: { title: true, subtitle: true } } },
            },
          },
        },
        renewals: { orderBy: { renewalNumber: "desc" }, take: 1 },
      },
      orderBy: [{ status: "asc" }, { dueAt: "asc" }],
      take: 40,
    });
    const [policies, reservations] = await Promise.all([
      tx.libraryPolicy.findMany({
        where: {
          schoolId: ctx.schoolId,
          libraryId: { in: members.map(({ libraryId }) => libraryId) },
          memberType: "STUDENT",
          isActive: true,
        },
      }),
      loans.length
        ? tx.libraryReservation.findMany({
            where: {
              schoolId: ctx.schoolId,
              OR: loans.map((l) => ({ libraryId: l.libraryId, editionId: l.copy.editionId })),
              status: { in: ["WAITING", "READY"] },
            },
            select: { libraryId: true, editionId: true },
          })
        : [],
    ]);
    const today = studentSchoolDate(new Date(), ctx.school.defaultTimezone);
    return {
      studentId: ctx.student.id,
      hasMembership: true,
      loans: loans.map((l) => ({
        id: l.id,
        bookTitle: l.copy.edition.title.title,
        barcode: l.copy.barcode,
        status: l.status,
        issuedAt: l.issuedAt.toISOString().slice(0, 10),
        dueAt: l.dueAt.toISOString().slice(0, 10),
        returnedAt: l.returnedAt?.toISOString().slice(0, 10) ?? null,
        isOverdue: l.status === "ACTIVE" && l.dueAt.toISOString().slice(0, 10) < today,
        fineQuotedMinor: l.fineQuotedMinor?.toString() ?? "0",
        renewalCount: l.renewals[0]?.renewalNumber ?? 0,
        canRenew: Boolean(
          l.status === "ACTIVE" &&
          !reservations.some(
            (r) => r.libraryId === l.libraryId && r.editionId === l.copy.editionId,
          ) &&
          policies.some(
            (policy) =>
              policy.libraryId === l.libraryId &&
              (l.renewals[0]?.renewalNumber ?? 0) < policy.maxRenewals,
          ),
        ),
      })),
    };
  });
}

export async function renewVerifiedGuardianLibraryLoan(studentId: string, loanId: string) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const loan = await tx.libraryLoan.findFirst({
      where: {
        id: z.string().uuid().parse(loanId),
        schoolId: ctx.schoolId,
        member: { schoolId: ctx.schoolId, studentId: ctx.student.id, status: "ACTIVE" },
      },
      include: {
        copy: { select: { editionId: true } },
        member: { select: { id: true, memberType: true } },
        renewals: { select: { renewalNumber: true }, orderBy: { renewalNumber: "desc" }, take: 1 },
      },
    });
    if (!loan) {
      throw new WorkspaceError("Borrowed book loan not found.", 404, "LOAN_NOT_FOUND");
    }
    const [policy, activeReservation] = await Promise.all([
      tx.libraryPolicy.findFirst({
        where: {
          schoolId: ctx.schoolId,
          libraryId: loan.libraryId,
          memberType: loan.member.memberType,
          isActive: true,
        },
      }),
      tx.libraryReservation.count({
        where: {
          schoolId: ctx.schoolId,
          libraryId: loan.libraryId,
          editionId: loan.copy.editionId,
          status: { in: ["WAITING", "READY"] },
        },
      }),
    ]);
    if (!policy) {
      throw new WorkspaceError(
        "Library circulation policy is not configured.",
        409,
        "POLICY_NOT_CONFIGURED",
      );
    }
    const renewalCount = loan.renewals[0]?.renewalNumber ?? 0;
    if (
      !canRenewLoan({
        status: loan.status as "ACTIVE" | "RETURNED" | "LOST",
        renewalCount,
        maxRenewals: policy.maxRenewals,
        hasActiveReservation: activeReservation > 0,
      })
    ) {
      throw new WorkspaceError(
        "This loan cannot be renewed right now.",
        409,
        "RENEWAL_NOT_ALLOWED",
      );
    }
    const now = new Date();
    const baseDate = loan.dueAt > now ? loan.dueAt : now;
    const newDueAt = calculateDueAt(baseDate, policy.loanDays);
    const updated = await tx.libraryLoan.updateMany({
      where: { id: loan.id, schoolId: ctx.schoolId, status: "ACTIVE", dueAt: loan.dueAt },
      data: { dueAt: newDueAt },
    });
    if (updated.count !== 1)
      throw new WorkspaceError("This loan changed. Refresh and try again.", 409, "LOAN_CHANGED");
    await tx.libraryRenewal.create({
      data: {
        schoolId: ctx.schoolId,
        loanId: loan.id,
        renewalNumber: renewalCount + 1,
        previousDueAt: loan.dueAt,
        newDueAt,
        actorUserId: ctx.actorId,
      },
    });
    return {
      id: loan.id,
      dueAt: newDueAt.toISOString().slice(0, 10),
      renewalNumber: renewalCount + 1,
    };
  });
}

export async function getVerifiedGuardianTransportAndHostel(studentId?: string | null) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const today = new Date(studentSchoolDate(new Date(), ctx.school.defaultTimezone));
    const effective = {
      effectiveFrom: { lte: today },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }],
    };
    const [transportAlloc, hostelAlloc] = await Promise.all([
      tx.studentTransportAllocation.findFirst({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.student.id,
          status: "ACTIVE",
          ...effective,
        },
        orderBy: { effectiveFrom: "desc" },
      }),
      tx.hostelAllocation.findFirst({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.student.id,
          status: "ACTIVE",
          ...effective,
        },
        orderBy: { effectiveFrom: "desc" },
      }),
    ]);

    let transport: {
      available: boolean;
      routeName: string;
      routeCode: string;
      vehicleNumber: string | null;
      vehicleName: string | null;
      pickupPoint: string | null;
      pickupTime: string | null;
      dropoffPoint: string | null;
      dropoffTime: string | null;
      serviceMode: string;
      latestTripStatus: string | null;
      recentEvents: Array<{ id: string; eventType: string; occurredAt: string }>;
      liveTracking: { available: boolean; reason?: string; recordedAt?: string };
    } | null = null;

    if (transportAlloc) {
      const [route, routeStops, latestTrip, events] = await Promise.all([
        tx.transportRoute.findFirst({
          where: { id: transportAlloc.routeId, schoolId: ctx.schoolId },
          select: { name: true, code: true, vehicleId: true },
        }),
        tx.transportRouteStop.findMany({
          where: {
            schoolId: ctx.schoolId,
            routeId: transportAlloc.routeId,
            id: {
              in: [transportAlloc.pickupRouteStopId, transportAlloc.dropRouteStopId].filter(
                (v): v is string => Boolean(v),
              ),
            },
          },
        }),
        tx.transportTrip.findFirst({
          where: {
            schoolId: ctx.schoolId,
            routeId: transportAlloc.routeId,
            tripDate: { lte: today, gte: transportAlloc.effectiveFrom },
            ...(transportAlloc.serviceMode !== "BOTH"
              ? { direction: transportAlloc.serviceMode }
              : {}),
          },
          orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
          select: {
            id: true,
            vehicleId: true,
            status: true,
            actualDepartAt: true,
            direction: true,
          },
        }),
        tx.transportTripEvent.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            occurredAt: { gte: transportAlloc.effectiveFrom },
          },
          orderBy: { occurredAt: "desc" },
          take: 10,
        }),
      ]);
      const activeTrackingTrip = await tx.transportTrip.findFirst({
        where: {
          schoolId: ctx.schoolId,
          routeId: transportAlloc.routeId,
          status: { in: ["IN_PROGRESS", "DELAYED"] },
          actualDepartAt: { not: null },
          ...(transportAlloc.serviceMode !== "BOTH"
            ? { direction: transportAlloc.serviceMode }
            : {}),
        },
        orderBy: { actualDepartAt: "desc" },
        select: { id: true, vehicleId: true, status: true, actualDepartAt: true },
      });
      const vehicleId = activeTrackingTrip?.vehicleId ?? route?.vehicleId;
      const vehicle = vehicleId
        ? await tx.transportVehicle.findFirst({
            where: { id: vehicleId, schoolId: ctx.schoolId },
            select: { vehicleNo: true, name: true },
          })
        : null;
      const stopIds = routeStops.map((rs) => rs.stopId);
      const stops =
        stopIds.length > 0
          ? await tx.transportStop.findMany({
              where: { id: { in: stopIds }, schoolId: ctx.schoolId },
              select: { id: true, name: true },
            })
          : [];
      const stopNameMap = new Map(stops.map((s) => [s.id, s.name]));
      const pickupRs = routeStops.find((rs) => rs.id === transportAlloc.pickupRouteStopId);
      const dropRs = routeStops.find((rs) => rs.id === transportAlloc.dropRouteStopId);
      const liveLoc = activeTrackingTrip?.actualDepartAt
        ? await tx.vehicleLocationEvent
            .findFirst({
              where: {
                schoolId: ctx.schoolId,
                vehicleId: activeTrackingTrip.vehicleId,
                expiresAt: { gt: new Date() },
                recordedAt: { gte: activeTrackingTrip.actualDepartAt },
                OR: [
                  { deviceId: "driver-trip:" + activeTrackingTrip.id },
                  { deviceId: { not: { startsWith: "driver-trip:" } } },
                ],
              },
              orderBy: { recordedAt: "desc" },
            })
            .catch(() => null)
        : null;

      transport = {
        available: true,
        routeName: route?.name ?? "Assigned Route",
        routeCode: route?.code ?? "",
        vehicleNumber: vehicle?.vehicleNo ?? null,
        vehicleName: vehicle?.name ?? null,
        pickupPoint: pickupRs ? (stopNameMap.get(pickupRs.stopId) ?? null) : null,
        pickupTime: pickupRs?.pickupTime ?? null,
        dropoffPoint: dropRs ? (stopNameMap.get(dropRs.stopId) ?? null) : null,
        dropoffTime: dropRs?.dropTime ?? null,
        serviceMode: transportAlloc.serviceMode,
        latestTripStatus: activeTrackingTrip?.status ?? latestTrip?.status ?? null,
        recentEvents: events.map((ev) => ({
          id: ev.id,
          eventType: ev.eventType,
          occurredAt: ev.occurredAt.toISOString(),
        })),
        liveTracking: liveLoc
          ? { available: true, recordedAt: liveLoc.recordedAt.toISOString() }
          : {
              available: false,
              reason: "Live GPS tracking requires an approved telemetry integration.",
            },
      };
    }

    let hostel: {
      available: boolean;
      allocationId: string;
      hostelName: string;
      buildingName: string | null;
      roomNumber: string;
      bedCode: string;
      leaveRequests: Array<{
        id: string;
        destination: string;
        reason: string;
        departureAt: string;
        returnBy: string;
        status: string;
        decisionReason: string | null;
      }>;
      attendanceSummary?: Array<{ date: string; session: string; status: string }>;
      messMenu?: Array<{
        id: string;
        title: string;
        date: string | null;
        meal: string | null;
        items: string | null;
      }>;
      hostelNotices?: Array<{ id: string; title: string; createdAt: string; priority: string }>;
    } | null = null;

    if (hostelAlloc) {
      const [h, r, b, leaves, obsRows, hostelRecs] = await Promise.all([
        tx.hostel.findFirst({ where: { id: hostelAlloc.hostelId, schoolId: ctx.schoolId } }),
        tx.hostelRoom.findFirst({ where: { id: hostelAlloc.roomId, schoolId: ctx.schoolId } }),
        tx.hostelBed.findFirst({ where: { id: hostelAlloc.bedId, schoolId: ctx.schoolId } }),
        tx.hostelLeaveRequest.findMany({
          where: { schoolId: ctx.schoolId, studentId: ctx.student.id },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        tx.hostelSessionObservation.findMany({
          where: { schoolId: ctx.schoolId, allocationId: hostelAlloc.id },
          orderBy: [{ attendanceDate: "desc" }, { updatedAt: "desc" }],
          take: 14,
          select: { attendanceDate: true, session: true, status: true },
        }),
        tx.hostelWorkspaceRecord.findMany({
          where: {
            schoolId: ctx.schoolId,
            hostelId: hostelAlloc.hostelId,
            kind: { in: ["MENU", "NOTICE"] },
            OR: [{ roomId: null }, { roomId: hostelAlloc.roomId }],
            status: "PUBLISHED",
            confidential: false,
          },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            kind: true,
            title: true,
            status: true,
            priority: true,
            payload: true,
            createdAt: true,
          },
        }),
      ]);
      const building = r?.buildingId
        ? await tx.hostelBuilding.findFirst({
            where: { id: r.buildingId, schoolId: ctx.schoolId },
            select: { name: true },
          })
        : null;
      const visibleRecords = hostelRecs.filter(
        (rec) =>
          (rec.payload as { request?: { data?: { audience?: string } } } | null)?.request?.data
            ?.audience !== "STAFF",
      );
      hostel = {
        available: true,
        allocationId: hostelAlloc.id,
        hostelName: h?.name ?? "Hostel",
        buildingName: building?.name ?? null,
        roomNumber: r?.roomNumber ?? "-",
        bedCode: b?.code ?? "-",
        leaveRequests: leaves.map((l) => ({
          id: l.id,
          destination: l.destination,
          reason: l.reason,
          departureAt: l.departureAt.toISOString(),
          returnBy: l.returnBy.toISOString(),
          status: l.status,
          decisionReason: l.decisionReason ?? null,
        })),
        attendanceSummary: (ctx.relationship.canAccessAttendance ? obsRows : []).map((o) => ({
          date: o.attendanceDate.toISOString().slice(0, 10),
          session: o.session,
          status: o.status,
        })),
        messMenu: visibleRecords
          .filter((rec) => rec.kind === "MENU" && ["PUBLISHED", "APPROVED"].includes(rec.status))
          .slice(0, 6)
          .map((rec) => {
            const req =
              (rec.payload as { request?: { data?: Record<string, unknown> } } | null)?.request
                ?.data ?? {};
            return {
              id: rec.id,
              title: rec.title,
              date: typeof req.date === "string" ? req.date : null,
              meal: typeof req.meal === "string" ? req.meal : null,
              items: typeof req.items === "string" ? req.items : null,
            };
          }),
        hostelNotices: (ctx.relationship.canReceiveNotifications ? visibleRecords : [])
          .filter((rec) => rec.kind === "NOTICE")
          .slice(0, 8)
          .map((rec) => ({
            id: rec.id,
            title: rec.title,
            createdAt: rec.createdAt.toISOString(),
            priority: rec.priority,
          })),
      };
    }

    return {
      studentId: ctx.student.id,
      transport,
      hostel,
    };
  });
}

const hostelLeaveSchema = z
  .object({
    destination: z.string().trim().min(2).max(240),
    reason: z.string().trim().min(3).max(400),
    departureAt: z.string().datetime(),
    returnBy: z.string().datetime(),
  })
  .strict();

export async function submitVerifiedGuardianHostelLeave(studentId: string, rawInput: unknown) {
  const input = hostelLeaveSchema.parse(rawInput);
  if (new Date(input.departureAt) <= new Date())
    throw new WorkspaceError("Choose a future departure time.", 400, "INVALID_DATES");
  if (new Date(input.returnBy) <= new Date(input.departureAt)) {
    throw new WorkspaceError("Return time must be after departure time.", 400, "INVALID_DATES");
  }
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const allocation = await tx.hostelAllocation.findFirst({
      where: { schoolId: ctx.schoolId, studentId: ctx.student.id, status: "ACTIVE" },
      select: { id: true, branchId: true, effectiveFrom: true, effectiveUntil: true },
    });
    if (!allocation) {
      throw new WorkspaceError(
        "No active hostel allocation for this student.",
        404,
        "HOSTEL_NOT_ALLOCATED",
      );
    }
    const departureAt = new Date(input.departureAt);
    const returnBy = new Date(input.returnBy);
    if (
      studentSchoolDate(departureAt, ctx.school.defaultTimezone) <
        allocation.effectiveFrom.toISOString().slice(0, 10) ||
      (allocation.effectiveUntil &&
        studentSchoolDate(returnBy, ctx.school.defaultTimezone) >
          allocation.effectiveUntil.toISOString().slice(0, 10)) ||
      returnBy <= new Date()
    ) {
      throw new WorkspaceError(
        "Leave must be within the active hostel allocation.",
        409,
        "LEAVE_OUTSIDE_ALLOCATION",
      );
    }
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${allocation.id}::uuid AND school_id = ${ctx.schoolId}::uuid FOR UPDATE`;
    if (
      !(await tx.hostelAllocation.findFirst({
        where: { id: allocation.id, schoolId: ctx.schoolId, status: "ACTIVE" },
      }))
    ) {
      throw new WorkspaceError("This hostel allocation has ended.", 409, "HOSTEL_NOT_ALLOCATED");
    }
    const guardian = await tx.studentGuardianRelationship.findFirst({
      where: {
        id: ctx.relationship.id,
        schoolId: ctx.schoolId,
        studentId: ctx.student.id,
        status: "ACTIVE",
        isAuthorizedPickup: true,
        verifiedAt: { not: null },
      },
    });
    if (!guardian)
      throw new WorkspaceError(
        "A verified pickup guardian must authorize hostel leave.",
        403,
        "GUARDIAN_NOT_AUTHORIZED",
      );
    if (
      await tx.hostelLeaveRequest.findFirst({
        where: {
          schoolId: ctx.schoolId,
          allocationId: allocation.id,
          status: { in: ["PENDING", "APPROVED"] },
          departureAt: { lt: returnBy },
          returnBy: { gt: departureAt },
        },
      })
    ) {
      throw new WorkspaceError(
        "An overlapping hostel request already exists.",
        409,
        "OVERLAPPING_LEAVE",
      );
    }
    const req = await tx.hostelLeaveRequest.create({
      data: {
        schoolId: ctx.schoolId,
        branchId: allocation.branchId ?? null,
        allocationId: allocation.id,
        studentId: ctx.student.id,
        guardianRelationshipId: ctx.relationship.id,
        reason: input.reason,
        destination: input.destination,
        departureAt,
        returnBy,
        status: "PENDING",
        guardianAuthorizedAt: new Date(),
        idempotencyKey: `hleave_${randomUUID()}`,
        createdByUserId: ctx.actorId,
      },
    });
    await writeAuditEvent(
      tx,
      { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
      {
        action: "HOSTEL_LEAVE_REQUEST_SUBMITTED",
        entityType: "HostelLeaveRequest",
        entityId: req.id,
        metadata: { studentId: ctx.student.id },
      },
    );
    return {
      id: req.id,
      status: req.status,
      departureAt: req.departureAt.toISOString(),
      returnBy: req.returnBy.toISOString(),
    };
  });
}

export async function getVerifiedGuardianAttendanceDetail(
  studentId: string,
  yearMonth?: string | null,
  academicSessionId?: string | null,
) {
  return runLinkedGuardianPortalTx(
    { studentId, academicSessionId, requirePermission: "attendance" },
    async (tx, ctx) => {
      const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);
      const month =
        yearMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth) ? yearMonth : clock.monthIso;
      const [y, m] = month.split("-").map(Number);
      const start = new Date(Date.UTC(y!, m! - 1, 1));
      const end = new Date(Date.UTC(y!, m!, 1));
      const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

      const sessionId = ctx.enrollment?.academicSessionId;
      if (!sessionId || !ctx.enrollment) {
        return {
          studentId: ctx.student.id,
          studentName: ctx.student.preferredDisplayName,
          month,
          todayDate: clock.dateIso,
          todayStatus: "NOT_MARKED",
          todayRemarks: null,
          availableSessions: ctx.availableSessions,
          academicSessionId: sessionId ?? null,
          monthSummary: {
            halfDay: 0,
            present: 0,
            absent: 0,
            leave: 0,
            late: 0,
            unmarked: 0,
            percentage: null,
          },
          overallPercentage: null,
          days: [],
          holidays: [],
        };
      }

      const [monthRecords, overallRecords, holidays, policy, sessionPolicy] = await Promise.all([
        tx.studentDailyAttendance.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            academicSessionId: sessionId,
            attendanceDate: { gte: start, lt: end, lte: todayDt },
          },
          orderBy: { attendanceDate: "asc" },
        }),
        tx.studentDailyAttendance.findMany({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            academicSessionId: sessionId,
            attendanceDate: { lte: todayDt },
          },
          select: { attendanceDate: true, status: true },
        }),
        tx.academicHoliday.findMany({
          where: {
            schoolId: ctx.schoolId,
            academicSessionId: sessionId,
            OR: [{ branchId: null }, { branchId: ctx.enrollment.branchId }],
            startDate: { lt: end },
            endDate: { gte: start },
          },
          select: { title: true, startDate: true, endDate: true, isWorkingOverride: true },
        }),
        resolveEffectiveAttendancePolicyInTx(tx, ctx.schoolId, {
          audience: "STUDENT",
          branchId: ctx.enrollment.branchId,
          academicSessionId: sessionId,
          onDate: `${month}-01`,
        }),
        resolveEffectiveAttendancePolicyInTx(tx, ctx.schoolId, {
          audience: "STUDENT",
          branchId: ctx.enrollment.branchId,
          academicSessionId: sessionId,
          onDate: clock.dateIso,
        }),
      ]);

      const todayRow =
        monthRecords.find((r) => r.attendanceDate.toISOString().slice(0, 10) === clock.dateIso) ??
        (await tx.studentDailyAttendance.findFirst({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            academicSessionId: sessionId,
            attendanceDate: todayDt,
          },
        }));

      const monthPct = calculateStudentAttendancePercentage(
        monthRecords.map((r) => ({
          attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status as StudentAttendanceStatus,
        })),
        policy,
      );
      const overallPct = calculateStudentAttendancePercentage(
        overallRecords.map((r) => ({
          attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status as StudentAttendanceStatus,
        })),
        sessionPolicy,
      );

      return {
        studentId: ctx.student.id,
        studentName: ctx.student.preferredDisplayName,
        month,
        todayDate: clock.dateIso,
        todayStatus: todayRow?.status ?? "NOT_MARKED",
        todayRemarks: todayRow?.remarks ?? null,
        todayIsLate: todayRow?.isLate ?? false,
        availableSessions: ctx.availableSessions,
        academicSessionId: sessionId,
        monthSummary: {
          present: monthRecords.filter((r) => r.status === "PRESENT").length,
          halfDay: monthRecords.filter((r) => r.status === "HALF_DAY").length,
          absent: monthRecords.filter((r) => r.status === "ABSENT").length,
          leave: monthRecords.filter((r) => r.status === "APPROVED_LEAVE").length,
          late: monthRecords.filter((r) => r.status === "LATE" || r.isLate).length,
          unmarked: monthRecords.filter((r) => r.status === "NOT_MARKED").length,
          percentage: monthPct.status === "AVAILABLE" ? monthPct.percentage : null,
        },
        overallPercentage: overallPct.status === "AVAILABLE" ? overallPct.percentage : null,
        days: monthRecords.map((r) => ({
          date: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status,
          isLate: r.isLate,
          lateMinutes: r.lateMinutes,
          remarks: r.remarks,
        })),
        holidays: holidays.map((h) => ({
          title: h.title,
          startDate: h.startDate.toISOString().slice(0, 10),
          endDate: h.endDate.toISOString().slice(0, 10),
          isWorkingOverride: h.isWorkingOverride,
        })),
      };
    },
  );
}

function isGuardianPdf(
  file: { lifecycleStatus: string; visibility: string; mimeType: string } | null,
) {
  return (
    file?.lifecycleStatus === "ACTIVE" &&
    file.visibility === "PRIVATE" &&
    file.mimeType === "application/pdf"
  );
}
export async function getVerifiedGuardianUnifiedDocuments(studentId: string) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "documents" },
    async (tx, ctx) => {
      const today = new Date(studentSchoolDate(new Date(), ctx.school.defaultTimezone));
      const [idCards, certificates, reportCards, admitCards, receipts, studentDocs] =
        await Promise.all([
          tx.studentIdentityCard.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: ctx.student.id,
              status: "ACTIVE",
              revokedAt: null,
              OR: [{ expiresAt: null }, { expiresAt: { gte: today } }],
            },
            include: {
              pdfAsset: { select: { lifecycleStatus: true, visibility: true, mimeType: true } },
            },
            orderBy: { issuedAt: "desc" },
            take: 1,
          }),
          tx.studentCertificate.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: ctx.student.id,
              status: "ISSUED",
            },
            include: {
              pdfAsset: { select: { lifecycleStatus: true, visibility: true, mimeType: true } },
            },
            orderBy: [{ issuedDate: "desc" }, { createdAt: "desc" }],
            take: 25,
          }),
          ctx.relationship.canAccessAcademics
            ? tx.reportCard.findMany({
                where: {
                  schoolId: ctx.schoolId,
                  studentId: ctx.student.id,
                  isSuperseded: false,
                  storageKey: { not: null },
                  studentResult: { isPublished: true, status: { not: "WITHHELD" } },
                  resultVersion: { isPublished: true },
                },
                include: { examination: { select: { name: true } } },
                orderBy: { issuedAt: "desc" },
                take: 20,
              })
            : Promise.resolve([]),
          ctx.relationship.canAccessAcademics
            ? tx.examinationAdmitCard.findMany({
                where: {
                  schoolId: ctx.schoolId,
                  studentId: ctx.student.id,
                  revokedAt: null,
                  storageKey: { not: null },
                },
                include: { examination: { select: { name: true, startDate: true } } },
                orderBy: { issuedAt: "desc" },
                take: 20,
              })
            : Promise.resolve([]),
          ctx.relationship.canAccessFees
            ? tx.feeReceipt.findMany({
                where: {
                  schoolId: ctx.schoolId,
                  cancelledAt: null,
                  payment: { is: { studentId: ctx.student.id, status: "VERIFIED" } },
                },
                include: {
                  payment: { select: { amountMinor: true, verifiedAt: true, claimedAt: true } },
                },
                orderBy: { issuedAt: "desc" },
                take: 30,
              })
            : Promise.resolve([]),
          tx.studentDocument.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: ctx.student.id,
              isArchived: false,
              verificationStatus: "VERIFIED",
              category: {
                in: ctx.relationship.canAccessAcademics
                  ? ["REPORT_CARD", "TRANSFER_CERTIFICATE", "CERTIFICATE"]
                  : ["TRANSFER_CERTIFICATE", "CERTIFICATE"],
              },
              fileAsset: {
                visibility: "PRIVATE",
                lifecycleStatus: "ACTIVE",
                mimeType: { in: ["application/pdf", "image/png", "image/jpeg", "image/webp"] },
              },
            },
            include: {
              fileAsset: { select: { id: true, mimeType: true, originalFilename: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 40,
          }),
        ]);

      const card = idCards[0] ?? null;
      return {
        studentId: ctx.student.id,
        idCard: card
          ? {
              id: card.id,
              cardNumber: card.cardNumber,
              status: card.status,
              studentName: ctx.student.preferredDisplayName,
              admissionNumber: ctx.student.admissionNumber,
              className: ctx.enrollment?.className ?? null,
              sectionName: ctx.enrollment?.sectionName ?? null,
              rollNumber: ctx.enrollment?.rollNumber ?? null,
              schoolName: ctx.school.name,
              issuedAt: card.issuedAt.toISOString().slice(0, 10),
              expiresAt: card.expiresAt?.toISOString().slice(0, 10) ?? null,
              hasPdf: isGuardianPdf(card.pdfAsset),
              pdfUrl: isGuardianPdf(card.pdfAsset)
                ? `/api/v1/school/self-service/parent/documents/id-card/pdf?studentId=${encodeURIComponent(ctx.student.id)}`
                : null,
            }
          : null,
        certificates: certificates.map((c) => ({
          id: c.id,
          title: `${c.certificateType.replace(/_/g, " ")} (${c.certificateNumber})`,
          certificateType: c.certificateType,
          certificateNumber: c.certificateNumber,
          issuedAt: (c.issuedDate ?? c.createdAt).toISOString().slice(0, 10),
          mimeType: "application/pdf",
          pdfUrl: isGuardianPdf(c.pdfAsset)
            ? `/api/v1/school/self-service/parent/documents/certificates/${c.id}/pdf?studentId=${encodeURIComponent(ctx.student.id)}`
            : null,
        })),
        reportCards: reportCards.map((rc) => ({
          id: rc.id,
          title: `${rc.examination.name} Report Card`,
          issuedAt: rc.issuedAt.toISOString().slice(0, 10),
          mimeType: "application/pdf",
          pdfUrl: `/api/v1/school/self-service/parent/report-cards/${rc.id}/pdf`,
        })),
        admitCards: admitCards.map((ac) => ({
          id: ac.id,
          title: `${ac.examination.name} Admit Card`,
          issuedAt: ac.issuedAt.toISOString().slice(0, 10),
          mimeType: "application/pdf",
          pdfUrl: `/api/v1/school/examinations/admit-cards/${ac.id}/pdf`,
        })),
        feeReceipts: receipts.map((r) => ({
          id: r.id,
          title: `Receipt ${r.receiptNumber}`,
          amountMinor: r.payment.amountMinor.toString(),
          issuedAt: r.issuedAt.toISOString().slice(0, 10),
          mimeType: "application/pdf",
          pdfUrl: `/api/v1/school/fees/receipts/${r.id}/pdf`,
        })),
        documents: studentDocs.map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          createdAt: d.createdAt.toISOString().slice(0, 10),
          fileAssetId: d.fileAssetId,
          mimeType: d.fileAsset?.mimeType ?? "application/pdf",
          downloadUrl: `/api/v1/school/self-service/parent/documents/${d.fileAssetId}`,
        })),
      };
    },
  );
}

export async function downloadVerifiedGuardianIdCardOrCertPdf(
  studentId: string,
  kind: "ID_CARD" | "CERTIFICATE",
  certId?: string,
) {
  return runLinkedGuardianPortalTx(
    { studentId, requirePermission: "documents" },
    async (tx, ctx) => {
      let fileAssetId: string | null = null;
      if (kind === "ID_CARD") {
        const card = await tx.studentIdentityCard.findFirst({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            status: "ACTIVE",
            revokedAt: null,
            OR: [
              { expiresAt: null },
              {
                expiresAt: {
                  gte: new Date(studentSchoolDate(new Date(), ctx.school.defaultTimezone)),
                },
              },
            ],
          },
          orderBy: { issuedAt: "desc" },
          select: { pdfFileAssetId: true },
        });
        fileAssetId = card?.pdfFileAssetId ?? null;
      } else if (certId) {
        const cert = await tx.studentCertificate.findFirst({
          where: {
            schoolId: ctx.schoolId,
            studentId: ctx.student.id,
            id: z.string().uuid().parse(certId),
            status: "ISSUED",
            pdfFileAssetId: { not: null },
          },
          select: { pdfFileAssetId: true },
        });
        fileAssetId = cert?.pdfFileAssetId ?? null;
      }
      if (!fileAssetId) {
        throw new WorkspaceError("Official PDF document not found.", 404, "DOCUMENT_NOT_FOUND");
      }
      const fa = await tx.fileAsset.findFirst({
        where: {
          id: fileAssetId,
          schoolId: ctx.schoolId,
          visibility: "PRIVATE",
          lifecycleStatus: "ACTIVE",
          mimeType: "application/pdf",
        },
        select: { storageKey: true, mimeType: true, originalFilename: true },
      });
      if (!fa) {
        throw new WorkspaceError("Document file not found.", 404, "DOCUMENT_NOT_FOUND");
      }
      const diskPath = resolveSafeStoragePath(getStorageRoot(), ...fa.storageKey.split("/"));
      const buffer = await readFile(diskPath);
      return {
        buffer,
        mimeType: fa.mimeType || "application/pdf",
        filename: fa.originalFilename,
      };
    },
  );
}

export async function getVerifiedGuardianSchoolCalendar(
  studentId?: string | null,
  month?: string | null,
) {
  return runLinkedGuardianPortalTx({ studentId }, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);
    const targetMonth = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : clock.monthIso;
    const [y, m] = targetMonth.split("-").map(Number);
    const start = new Date(Date.UTC(y!, m! - 1, 1));
    const end = new Date(Date.UTC(y!, m!, 1));
    const branchFilter = ctx.enrollment?.branchId
      ? { OR: [{ branchId: null }, { branchId: ctx.enrollment.branchId }] }
      : {};

    const eventStart = new Date(+start - 86400000);
    const [holidays, events, exams, ptms] = await Promise.all([
      tx.academicHoliday.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: ctx.enrollment?.academicSessionId,
          startDate: { lt: end },
          endDate: { gte: start },
          ...branchFilter,
        },
        orderBy: { startDate: "asc" },
      }),
      tx.schoolEvent.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "APPROVED",
          archivedAt: null,
          startAt: { lt: new Date(+end + 86400000) },
          AND: [
            branchFilter,
            { OR: [{ endAt: { gte: eventStart } }, { endAt: null, startAt: { gte: eventStart } }] },
          ],
        },
        orderBy: { startAt: "asc" },
      }),
      ctx.relationship.canAccessAcademics && ctx.enrollment?.academicClassId
        ? tx.examination.findMany({
            where: {
              schoolId: ctx.schoolId,
              academicSessionId: ctx.enrollment.academicSessionId,
              archivedAt: null,
              status: {
                in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "RESULT_PUBLISHED", "COMPLETED"],
              },
              startDate: { lt: end },
              endDate: { gte: start },
              examClasses: {
                some: { schoolId: ctx.schoolId, academicClassId: ctx.enrollment.academicClassId },
              },
            },
            select: { id: true, name: true, startDate: true, endDate: true },
          })
        : Promise.resolve([]),
      ctx.relationship.canAccessAcademics
        ? tx.parentTeacherMeeting.findMany({
            where: {
              schoolId: ctx.schoolId,
              isActive: true,
              meetingDate: { gte: start, lt: end },
              ...branchFilter,
            },
            select: { id: true, title: true, meetingDate: true, location: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      month: targetMonth,
      todayDate: clock.dateIso,
      items: [
        ...holidays.map((h) => ({
          id: `hol:${h.id}`,
          kind: h.isWorkingOverride ? ("EVENT" as const) : ("HOLIDAY" as const),
          title: h.title,
          startDate: h.startDate.toISOString().slice(0, 10),
          endDate: h.endDate.toISOString().slice(0, 10),
          subtitle: h.isWorkingOverride ? "Working day override" : h.holidayType,
        })),
        ...events.map((e) => ({
          id: `evt:${e.id}`,
          kind: "EVENT" as const,
          title: e.title,
          startDate: studentSchoolDate(e.startAt, ctx.school.defaultTimezone),
          endDate: studentSchoolDate(e.endAt ?? e.startAt, ctx.school.defaultTimezone),
          subtitle: e.venue ?? e.category,
        })),
        ...exams.map((ex) => ({
          id: `exam:${ex.id}`,
          kind: "EXAMINATION" as const,
          title: ex.name,
          startDate: ex.startDate.toISOString().slice(0, 10),
          endDate: ex.endDate.toISOString().slice(0, 10),
          subtitle: "Scheduled examination",
        })),
        ...ptms.map((p) => ({
          id: `ptm:${p.id}`,
          kind: "PTM" as const,
          title: p.title,
          startDate: p.meetingDate.toISOString().slice(0, 10),
          endDate: p.meetingDate.toISOString().slice(0, 10),
          subtitle: p.location ?? "Parent-Teacher Meeting",
        })),
      ]
        .filter(
          (item) =>
            item.startDate.slice(0, 7) <= targetMonth && item.endDate.slice(0, 7) >= targetMonth,
        )
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    };
  });
}
