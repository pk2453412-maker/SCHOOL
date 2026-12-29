import "server-only";
import { isStudentInAssignmentAudience } from "@arclivo/lms/assignments";
import { attendanceRange, attendanceCorrectionAllowed, correctionStatuses, classifyAssignmentStatus, isPendingWork, studentAcademicAccess } from "@arclivo/portal-core";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import {
  calculateStudentAttendancePercentage,
  type AttendancePolicyConfig,
  type StudentAttendanceStatus,
} from "@arclivo/attendance";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { calculateDueAt, canRenewLoan } from "@arclivo/library";
import { calculateSyllabusCompletion } from "@arclivo/lms";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  AttendanceServiceError,
  ensureAttendanceMonthUnlocked,
  attendancePolicyResolverInTx,
  resolveEffectiveAttendancePolicyInTx,
} from "@/server/attendance/attendance-auth";
import { ExaminationsServiceError, readExaminationsPrivateFileByStorageKey } from "@/server/examinations/examinations-auth";
import { LibraryServiceError } from "@/server/library/library-auth";
import { StudentServiceError } from "@/server/students/student-auth";

export interface ResolvedOwnStudentContext {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  studentId: string;
  student: {
    id: string;
    firstName: string;
    middleName: string | null;
    lastName: string;
    preferredDisplayName: string;
    admissionNumber: string;
    status: string;
    admissionDate: Date;
    photoAssetId: string | null;
    currentBranchId: string | null;
  };
  school: {
    id: string;
    name: string;
    schoolCode: string;
    defaultTimezone: string;
    logoAssetId: string | null;
  };
  enrollment: {
    id: string;
    branchId: string;
    branchName: string;
    academicSessionId: string;
    academicSessionName: string;
    academicSessionStatus: string;
    academicSessionLocked: boolean;
    sessionStart: string;
    sessionEnd: string;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    status: string;
    academicClassId: string | null;
    classSectionId: string | null;
  } | null;
  availableSessions: Array<{
    id: string;
    name: string;
    code: string;
    status: string;
    isCurrent: boolean;
    isLocked: boolean;
    isArchived: boolean;
    className: string;
    sectionName: string | null;
    rollNumber: string | null;
    enrollmentStatus: string;
  }>;
  isArchivedSession: boolean;
}

async function runOwnStudentPortalTx<T>(
  requestedAcademicSessionId: string | null | undefined,
  callback: (
    tx: Prisma.TransactionClient,
    ctx: ResolvedOwnStudentContext,
    access: () => Promise<ReturnType<typeof studentAcademicAccess>>,
  ) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new StudentServiceError(
      "A verified school session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const schoolId = actor.schoolId;
  const actorId = actor.userId;
  const membershipId = actor.membershipId;

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId, actorMembershipId: membershipId },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId,
          userId: actorId,
          membershipId,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });

      if (!link) {
        throw new StudentServiceError(
          "This account is not linked to an active student record.",
          403,
          "STUDENT_LINK_REQUIRED",
        );
      }

      const [student, school, schoolProfile, enrollments, actorUser] = await Promise.all([
        tx.student.findFirst({
          where: { schoolId, id: link.studentId },
          select: {
            id: true,
            firstName: true,
            middleName: true,
            lastName: true,
            preferredDisplayName: true,
            admissionNumber: true,
            status: true,
            admissionDate: true,
            photoAssetId: true,
            currentBranchId: true,
          },
        }),
        tx.school.findFirst({
          where: { id: schoolId },
          select: { id: true, name: true, schoolCode: true, defaultTimezone: true, status: true },
        }),
        tx.schoolProfile.findFirst({
          where: { schoolId },
          select: { logoAssetId: true },
        }),
        tx.studentEnrollment.findMany({
          where: { schoolId, studentId: link.studentId },
          include: {
            branch: { select: { id: true, name: true } },
            academicSession: {
              select: {
                id: true,
                name: true,
                code: true,
                status: true,
                isCurrent: true,
                isLocked: true,
                startDate: true,
                endDate: true,
              },
            },
          },
          orderBy: [{ academicSession: { startDate: "desc" } }, { createdAt: "desc" }],
        }),
        tx.user.findUnique({
          where: { id: actorId },
          select: { status: true },
        }),
      ]);

      if (!school || school.status === "ARCHIVED" || !actorUser || actorUser.status !== "ACTIVE") {
        throw new StudentServiceError(
          "School workspace context is unavailable.",
          403,
          "WORKSPACE_UNAVAILABLE",
        );
      }

      if (!student) {
        throw new StudentServiceError("Student record not found.", 404, "STUDENT_NOT_FOUND");
      }

      const chosen = requestedAcademicSessionId
        ? enrollments.find((e) => e.academicSessionId === requestedAcademicSessionId)
        : enrollments.find((e) => e.status === "ACTIVE" && e.academicSession.isCurrent) ??
          enrollments.find((e) => e.status === "ACTIVE") ??
          enrollments[0];

      if (requestedAcademicSessionId && !chosen) {
        throw new StudentServiceError(
          "You do not have an enrollment record for the selected academic session.",
          403,
          "SESSION_ENROLLMENT_FORBIDDEN",
        );
      }

      let resolvedClassId: string | null = null;
      let resolvedSectionId: string | null = null;
      if (chosen) {
        const cls = await tx.academicClass.findFirst({
          where: {
            schoolId,
            branchId: chosen.branchId,
            academicSessionId: chosen.academicSessionId,
            name: chosen.className,
          },
          select: { id: true },
        });
        resolvedClassId = cls?.id ?? null;
        if (cls && chosen.sectionName) {
          const sec = await tx.classSection.findFirst({
            where: {
              schoolId,
              academicClassId: cls.id,
              name: chosen.sectionName,
            },
            select: { id: true },
          });
          resolvedSectionId = sec?.id ?? null;
        }
      }

      const isArchivedSession = Boolean(
        chosen &&
          (chosen.academicSession.isLocked ||
            chosen.academicSession.status === "ARCHIVED" ||
            chosen.academicSession.status === "COMPLETED" ||
            chosen.status !== "ACTIVE"),
      );

      const availableSessions = enrollments.map((e) => ({
        id: e.academicSessionId,
        name: e.academicSession.name,
        code: e.academicSession.code,
        status: e.academicSession.status,
        isCurrent: e.academicSession.isCurrent,
        isLocked: e.academicSession.isLocked,
        isArchived:
          e.academicSession.isLocked ||
          e.academicSession.status === "ARCHIVED" ||
          e.academicSession.status === "COMPLETED" ||
          e.status !== "ACTIVE",
        className: e.className,
        sectionName: e.sectionName,
        rollNumber: e.rollNumber,
        enrollmentStatus: e.status,
      }));

      return callback(tx, {
        schoolId,
        actorId,
        actorMembershipId: membershipId,
        studentId: student.id,
        student,
        school: {
          ...school,
          logoAssetId: schoolProfile?.logoAssetId ?? null,
        },
        enrollment: chosen
          ? {
              id: chosen.id,
              branchId: chosen.branchId,
              branchName: chosen.branch.name,
              academicSessionId: chosen.academicSessionId,
              academicSessionName: chosen.academicSession.name,
              academicSessionStatus: chosen.academicSession.status,
              academicSessionLocked: chosen.academicSession.isLocked,
              sessionStart: chosen.academicSession.startDate.toISOString().slice(0,10),
              sessionEnd: chosen.academicSession.endDate.toISOString().slice(0,10),
              className: chosen.className,
              sectionName: chosen.sectionName,
              rollNumber: chosen.rollNumber,
              status: chosen.status,
              academicClassId: resolvedClassId,
              classSectionId: resolvedSectionId,
            }
          : null,
        availableSessions,
        isArchivedSession,
      }, async () => {
        const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
        return studentAcademicAccess(new Set([...summary.grants, ...(summary.scopedGrants ?? [])].map(g => g.permissionKey)));
      });
    },
  );
}

function getLocalClockInTimezone(timezone: string, referenceDate = new Date()) {
  try {
    const dateFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const timeFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const dateIso = dateFmt.format(referenceDate);
    const timeStr = timeFmt.format(referenceDate);
    const [hh, mm] = timeStr.split(":").map(Number);
    const weekday = new Date(`${dateIso}T12:00:00Z`).getUTCDay();
    return {
      dateIso,
      timeStr,
      minutesOfDay: (hh ?? 0) * 60 + (mm ?? 0),
      weekday,
    };
  } catch {
    const dateIso = referenceDate.toISOString().slice(0, 10);
    const minutesOfDay = referenceDate.getUTCHours() * 60 + referenceDate.getUTCMinutes();
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      dateIso,
      timeStr: `${pad(Math.floor(minutesOfDay / 60))}:${pad(minutesOfDay % 60)}`,
      minutesOfDay,
      weekday: referenceDate.getUTCDay(),
    };
  }
}

export async function getOwnStudentExtendedProfile(academicSessionId?: string | null) {
  return runOwnStudentPortalTx(academicSessionId, async (tx, ctx) => {
    const [user, studentProfile, guardians] = await Promise.all([
      tx.user.findFirst({
        where: { id: ctx.actorId },
        select: { email: true },
      }),
      tx.studentProfile.findFirst({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId },
        select: { bloodGroup: true, nationality: true, motherTongue: true },
      }),
      tx.studentGuardianRelationship.findMany({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId, status: "ACTIVE" },
        include: {
          guardian: {
            select: { fullName: true, preferredContactMethod: true },
          },
        },
        orderBy: [{ isPrimaryContact: "desc" }],
        take: 4,
      }),
    ]);

    return {
      studentId: ctx.studentId,
      schoolId: ctx.schoolId,
      schoolName: ctx.school.name,
      schoolCode: ctx.school.schoolCode,
      schoolTimezone: ctx.school.defaultTimezone,
      hasSchoolLogo: Boolean(ctx.school.logoAssetId),
      schoolLogoUrl: ctx.school.logoAssetId ? "/api/v1/school/self-service/student/school-logo" : null,
      hasPhoto: Boolean(ctx.student.photoAssetId),
      photoUrl: ctx.student.photoAssetId ? "/api/v1/school/self-service/student/photo" : null,
      name: ctx.student.preferredDisplayName,
      admissionNumber: ctx.student.admissionNumber,
      rollNumber: ctx.enrollment?.rollNumber ?? null,
      studentStatus: ctx.student.status,
      admissionDate: ctx.student.admissionDate.toISOString().slice(0, 10),
      branchId: ctx.enrollment?.branchId ?? ctx.student.currentBranchId ?? null,
      branchName: ctx.enrollment?.branchName ?? null,
      academicSessionId: ctx.enrollment?.academicSessionId ?? null,
      academicSession: ctx.enrollment?.academicSessionName ?? null,
      isArchivedSession: ctx.isArchivedSession,
      availableSessions: ctx.availableSessions,
      classId: ctx.enrollment?.academicClassId ?? null,
      className: ctx.enrollment?.className ?? null,
      sectionId: ctx.enrollment?.classSectionId ?? null,
      sectionName: ctx.enrollment?.sectionName ?? null,
      enrollmentStatus: ctx.enrollment?.status ?? null,
      email: user?.email ?? null,
      username: user?.email ?? null,
      bloodGroup: studentProfile?.bloodGroup ?? null,
      guardians: guardians.map((g) => ({
        fullName: g.guardian.fullName,
        relationship: g.relationshipType,
        isPrimaryContact: g.isPrimaryContact,
        preferredContactMethod: g.guardian.preferredContactMethod,
      })),
    };
  });
}

export async function getOwnStudentWeeklyTimetable(dateIso?: string | null) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);
    const targetDateIso = dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso) ? dateIso : clock.dateIso;
    const targetDate = new Date(`${targetDateIso}T00:00:00.000Z`);
    const weekday = targetDate.getUTCDay();

    if (!ctx.enrollment?.academicClassId) {
      return {
        date: targetDateIso,
        weekday,
        timezone: ctx.school.defaultTimezone,
        currentTime: clock.timeStr,
        currentMinutesOfDay: clock.minutesOfDay,
        className: ctx.enrollment?.className ?? null,
        sectionName: ctx.enrollment?.sectionName ?? null,
        isHoliday: false,
        holidayTitle: null,
        slots: [],
        weekDays: [],
      };
    }

    const weekStart = new Date(targetDate);
    const diffToMon = weekday === 0 ? -6 : 1 - weekday;
    weekStart.setUTCDate(weekStart.getUTCDate() + diffToMon);
    const weekEnd = new Date(weekStart);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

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

    const activeVersionIds = publishedTimetables
      .filter((t) => targetDate >= t.effectiveFrom && targetDate <= t.effectiveTo)
      .map((t) => t.publishedVersionId)
      .filter((id): id is string => Boolean(id));
    const versionIds =
      activeVersionIds.length > 0
        ? activeVersionIds
        : publishedTimetables.map((t) => t.publishedVersionId).filter((id): id is string => Boolean(id));

    const [entries, overrides, holidays, periodSlots, workingDays, examSchedules] = await Promise.all([
      versionIds.length > 0
        ? tx.timetableEntry.findMany({
            where: {
              schoolId: ctx.schoolId,
              versionId: { in: versionIds },
              academicClassId: ctx.enrollment.academicClassId,
              ...(ctx.enrollment.classSectionId
                ? { OR: [{ sectionId: ctx.enrollment.classSectionId }, { sectionId: null }] }
                : {}),
            },
            include: {
              subject: { select: { id: true, name: true, code: true, colorHex: true } },
              primaryTeacher: { select: { id: true, displayName: true } },
              classroom: { select: { id: true, code: true, name: true } },
              periodSlot: {
                select: {
                  id: true,
                  label: true,
                  periodOrder: true,
                  slotType: true,
                  startTime: true,
                  endTime: true,
                  startMinute: true,
                  endMinute: true,
                },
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
        select: { id: true, title: true, startDate: true, endDate: true, holidayType: true, isWorkingOverride: true },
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
      tx.examinationSchedule.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicClassId: ctx.enrollment.academicClassId,
          ...(ctx.enrollment.classSectionId
            ? { OR: [{ classSectionId: ctx.enrollment.classSectionId }, { classSectionId: null }] }
            : {}),
          examDate: { gte: weekStart, lte: weekEnd },
          examination: {
            status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "RESULT_PUBLISHED", "COMPLETED"] },
          },
          scheduleVersion: { status: "PUBLISHED" },
        },
        include: {
          examination: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true, code: true } },
          examinationRoom: { include: { classroom: { select: { code: true, name: true } } } },
        },
        orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
      }),
    ]);

    const workingDayMap = new Map(workingDays.map((w) => [w.weekday, w.isWorkingDay]));
    const breakSlots = periodSlots;

    const buildDay = (dayDate: Date) => {
      const iso = dayDate.toISOString().slice(0, 10);
      const dow = dayDate.getUTCDay();
      const holiday = holidays.find(
        (h) => !h.isWorkingOverride && iso >= h.startDate.toISOString().slice(0, 10) && iso <= h.endDate.toISOString().slice(0, 10),
      );
      const explicitWorking = workingDayMap.get(dow);
      const isWeekend = explicitWorking !== undefined ? !explicitWorking : dow === 0;
      const dayEntries = entries.filter((e) => e.weekday === dow);

      const teachingItems = dayEntries.map((entry) => {
        const ov = overrides.find(
          (o) => o.baseEntryId === entry.id && o.overrideDate.toISOString().slice(0, 10) === iso,
        );
        const startMinute = ov?.newStartMinute ?? entry.startMinute;
        const endMinute = ov?.newEndMinute ?? entry.endMinute;
        const startTime = ov?.newStartTime ?? entry.startTime;
        const endTime = ov?.newEndTime ?? entry.endTime;
        const teacherName = ov?.substituteTeacher?.displayName ?? entry.primaryTeacher.displayName;
        const roomCode = ov?.newClassroom?.code ?? entry.classroom?.code ?? null;
        const roomName = ov?.newClassroom?.name ?? entry.classroom?.name ?? null;
        const isCurrentPeriod =
          iso === clock.dateIso && clock.minutesOfDay >= startMinute && clock.minutesOfDay < endMinute && ov?.overrideType !== "CANCELLED";

        return {
          id: entry.id,
          periodOrder: entry.periodSlot?.periodOrder ?? 0,
          periodLabel: entry.periodSlot?.label ?? "Period",
          slotType: entry.periodSlot?.slotType ?? "TEACHING",
          isBreak: false,
          startTime,
          endTime,
          startMinute,
          endMinute,
          subjectId: entry.subject.id,
          subjectName: entry.subject.name,
          subjectCode: entry.subject.code,
          colorHex: entry.subject.colorHex,
          teacherId: entry.primaryTeacher.id,
          teacherName,
          roomCode,
          roomName,
          activityType: entry.activityType,
          isCurrentPeriod,
          activeOverride: ov
            ? {
                overrideType: ov.overrideType,
                reason: ov.reason,
                substituteTeacherName: ov.substituteTeacher?.displayName ?? null,
              }
            : null,
          // Backward compatibility keys for existing mobile tests/contracts
          start_time: startTime,
          end_time: endTime,
          subject_name: entry.subject.name,
          teacher_name: teacherName,
          room_code: roomCode,
        };
      });

      const breakItems =
        teachingItems.length > 0 && !holiday && !isWeekend
          ? breakSlots.map((b) => ({
              id: `break:${b.id}:${iso}`,
              periodOrder: b.periodOrder,
              periodLabel: b.label,
              slotType: b.slotType,
              isBreak: true,
              startTime: b.startTime,
              endTime: b.endTime,
              startMinute: b.startMinute,
              endMinute: b.endMinute,
              subjectId: null,
              subjectName: b.label,
              subjectCode: null,
              colorHex: null,
              teacherId: null,
              teacherName: null,
              roomCode: null,
              roomName: null,
              activityType: b.slotType,
              isCurrentPeriod:
                iso === clock.dateIso && clock.minutesOfDay >= b.startMinute && clock.minutesOfDay < b.endMinute,
              activeOverride: null,
              start_time: b.startTime,
              end_time: b.endTime,
              subject_name: b.label,
              teacher_name: null,
              room_code: null,
            }))
          : [];

      const slots = holiday || isWeekend ? [] : [...teachingItems, ...breakItems].sort((a, b) => a.startMinute - b.startMinute);
      const exams = examSchedules
        .filter((s) => s.examDate.toISOString().slice(0, 10) === iso)
        .map((s) => ({
          id: s.id,
          examinationId: s.examination.id,
          examinationName: s.examination.name,
          subjectId: s.subject.id,
          subjectName: s.subject.name,
          subjectCode: s.subject.code,
          startMinute: s.startMinute,
          endMinute: s.endMinute,
          durationMinutes: s.durationMinutes,
          roomName: s.examinationRoom?.classroom.name ?? null,
          roomCode: s.examinationRoom?.classroom.code ?? null,
        }));

      return {
        date: iso,
        weekday: dow,
        isHoliday: Boolean(holiday),
        holidayTitle: holiday?.title ?? null,
        isWeekend,
        slots,
        examSchedules: exams,
      };
    };

    const weekDays: ReturnType<typeof buildDay>[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(weekStart);
      d.setUTCDate(weekStart.getUTCDate() + i);
      weekDays.push(buildDay(d));
    }

    const selectedDay = buildDay(targetDate);

    return {
      date: selectedDay.date,
      weekday: selectedDay.weekday,
      timezone: ctx.school.defaultTimezone,
      currentTime: clock.timeStr,
      currentMinutesOfDay: clock.minutesOfDay,
      className: ctx.enrollment.className,
      sectionName: ctx.enrollment.sectionName,
      isHoliday: selectedDay.isHoliday,
      holidayTitle: selectedDay.holidayTitle,
      isWeekend: selectedDay.isWeekend,
      slots: selectedDay.slots,
      examSchedules: selectedDay.examSchedules,
      weekDays,
    };
  });
}

export async function getOwnStudentAcademicsWorkspace(academicSessionId?: string | null) {
  return runOwnStudentPortalTx(academicSessionId, async (tx, ctx, access) => {
    const classId = ctx.enrollment?.academicClassId ?? null;
    const sectionId = ctx.enrollment?.classSectionId ?? null;
    const sessionId = ctx.enrollment?.academicSessionId ?? null;
    const empty = {
      academicSessionId: sessionId,
      isArchivedSession: ctx.isArchivedSession,
      className: ctx.enrollment?.className ?? null,
      sectionName: ctx.enrollment?.sectionName ?? null,
      subjects: [],
      teachers: [],
      courses: [],
      materials: [],
    };
    if (!classId || !sessionId) return empty;
    const { canViewHomework } = await access();

    const [
      subjectEnrollments,
      curriculumSubjects,
      teacherAssignments,
      classTeacher,
      courses,
      syllabuses,
      materials,
      assignments,
      quizzes,
      lessonProgress,
    ] = await Promise.all([
      tx.studentSubjectEnrollment.findMany({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId, academicSessionId: sessionId },
        include: { subject: { select: { id: true, code: true, name: true, shortName: true, category: true, colorHex: true, description: true } } },
      }),
      tx.curriculumSubject.findMany({
        where: { schoolId: ctx.schoolId, curriculum: { schoolId: ctx.schoolId, academicClassId: classId } },
        include: { subject: { select: { id: true, code: true, name: true, shortName: true, category: true, colorHex: true, description: true } } },
      }),
      tx.teacherAcademicAssignment.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: sessionId,
          academicClassId: classId,
          status: "ACTIVE",
          ...(sectionId ? { OR: [{ sectionId }, { sectionId: null }] } : {}),
        },
        include: {
          employee: { select: { id: true, displayName: true, officialEmail: true } },
          subject: { select: { id: true, name: true, code: true } },
        },
      }),
      sectionId
        ? tx.classTeacherAssignment.findFirst({
            where: { schoolId: ctx.schoolId, academicSessionId: sessionId, sectionId, isActive: true },
            include: { employee: { select: { id: true, displayName: true, officialEmail: true } } },
          })
        : Promise.resolve(null),
      tx.learningCourse.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: sessionId,
          academicClassId: classId,
          status: "PUBLISHED",
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          lessons: {
            where: { status: "PUBLISHED", publishedRevisionId: { not: null } },
            select: {
              id: true,
              title: true,
              summary: true,
              displayOrder: true,
              chapterId: true,
              publishedAt: true,
            },
            orderBy: { displayOrder: "asc" },
          },
        },
        orderBy: { updatedAt: "desc" },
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
                orderBy: { chapterNumber: "asc" },
                include: {
                  topics: { orderBy: { topicOrder: "asc" } },
                  progressRecords: true,
                },
              },
            },
            take: 1,
          },
        },
      }),
      tx.learningMaterial.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "PUBLISHED",
          OR: [
            { classroom: { academicClassId: classId } },
            { classroomId: null, branchId: ctx.enrollment!.branchId },
          ],
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          chapter: { select: { id: true, title: true } },
          fileAsset: { select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      canViewHomework ? tx.assignment.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: sessionId,
          academicClassId: classId,
          branchId: ctx.enrollment?.branchId,
          status: "PUBLISHED",
          OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }],
          classroom: { is: { isActive: true, schoolId: ctx.schoolId, academicSessionId: sessionId,
            academicClassId: classId, branchId: ctx.enrollment?.branchId } },
        },
        select: {
          subjectId: true,
          classroomId: true,
          classroom: { select: { classSection: { select: { name: true } } } },
          audiences: { select: { audienceType: true, targetId: true, studentIdsJson: true } },
          submissions: { where: { studentId: ctx.studentId }, select: { status: true } },
        },
      }) : [],
      tx.quiz.findMany({
        where: {
          schoolId: ctx.schoolId,
          academicSessionId: sessionId,
          academicClassId: classId,
          status: "PUBLISHED",
        },
        select: { id: true, subjectId: true, title: true, durationMinutes: true, maxMarks: true },
      }),
      tx.studentLessonProgress.findMany({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId },
        select: { lessonId: true, firstOpenedAt: true, explicitCompleted: true, completedAt: true },
      }),
    ]);

    const subjectMap = new Map<
      string,
      { id: string; code: string; name: string; shortName: string; category: string; colorHex: string; description: string | null }
    >();
    const rawSubs =
      subjectEnrollments.length > 0
        ? subjectEnrollments.map((s) => s.subject)
        : curriculumSubjects.map((c) => c.subject);
    for (const s of rawSubs) subjectMap.set(s.id, s);
    for (const c of courses) {
      if (!subjectMap.has(c.subjectId)) {
        subjectMap.set(c.subjectId, {
          id: c.subject.id,
          code: c.subject.code,
          name: c.subject.name,
          shortName: c.subject.code,
          category: "CORE",
          colorHex: "#2563EB",
          description: null,
        });
      }
    }

    const teacherDirMap = new Map<
      string,
      {
        id: string;
        name: string;
        officialEmail: string | null;
        isClassTeacher: boolean;
        className: string;
        sectionName: string | null;
        subjects: Array<{ id: string; name: string; code: string }>;
      }
    >();

    if (classTeacher) {
      teacherDirMap.set(classTeacher.employee.id, {
        id: classTeacher.employee.id,
        name: classTeacher.employee.displayName,
        officialEmail: classTeacher.employee.officialEmail ?? null,
        isClassTeacher: true,
        className: ctx.enrollment!.className,
        sectionName: ctx.enrollment!.sectionName,
        subjects: [],
      });
    }
    for (const ta of teacherAssignments) {
      const existing = teacherDirMap.get(ta.employee.id) ?? {
        id: ta.employee.id,
        name: ta.employee.displayName,
        officialEmail: ta.employee.officialEmail ?? null,
        isClassTeacher: classTeacher?.employee.id === ta.employee.id,
        className: ctx.enrollment!.className,
        sectionName: ctx.enrollment!.sectionName,
        subjects: [],
      };
      if (!existing.subjects.some((s) => s.id === ta.subject.id)) {
        existing.subjects.push(ta.subject);
      }
      teacherDirMap.set(ta.employee.id, existing);
    }

    const progressMap = new Map(lessonProgress.map((p) => [p.lessonId, p]));

    const subjects = [...subjectMap.values()].map((sub) => {
      const subCourses = courses.filter((c) => c.subjectId === sub.id);
      const subLessons = subCourses.flatMap((c) => c.lessons);
      const subCompletedLessons = subLessons.filter((l) => progressMap.get(l.id)?.explicitCompleted).length;
      const subSyllabus = syllabuses.find((sy) => sy.subjectId === sub.id);
      const chapters = subSyllabus?.versions[0]?.chapters ?? [];
      const teacherSyllabusSummary = subSyllabus
        ? calculateSyllabusCompletion(
            chapters.map((ch) => {
              const p = ch.progressRecords[0];
              return {
                chapterId: ch.id,
                weightPoints: ch.weightBps,
                completedTopicsCount: p?.completedTopics ?? 0,
                totalTopicsCount: Math.max(1, ch.topics.length),
                status: p?.status ?? "NOT_STARTED",
              };
            }),
          )
        : null;
      const subMaterials = materials.filter((m) => m.subjectId === sub.id);
      const subAssignments = assignments.filter((a) =>
        a.subjectId === sub.id &&
        (!a.classroom?.classSection || a.classroom.classSection.name === ctx.enrollment?.sectionName) &&
        isStudentInAssignmentAudience({ classroomId: a.classroomId, studentId: ctx.studentId, audiences: a.audiences }),
      );
      const subQuizzes = quizzes.filter((q) => q.subjectId === sub.id);
      const subTeachers = [...teacherDirMap.values()].filter((t) =>
        t.subjects.some((ts) => ts.id === sub.id),
      );

      return {
        id: sub.id,
        code: sub.code,
        name: sub.name,
        shortName: sub.shortName,
        category: sub.category,
        colorHex: sub.colorHex,
        description: sub.description,
        teachers: subTeachers.map((t) => ({ id: t.id, name: t.name, officialEmail: t.officialEmail })),
        courseId: subCourses[0]?.id ?? null,
        coursesCount: subCourses.length,
        publishedLessonsCount: subLessons.length,
        studentCompletedLessonsCount: subCompletedLessons,
        materialsCount: subMaterials.length,
        pendingAssignmentsCount: subAssignments.filter(
          ({ submissions }) => isPendingWork(classifyAssignmentStatus({ submissions }, "")),
        ).length,
        totalAssignmentsCount: subAssignments.length,
        quizzesCount: subQuizzes.length,
        syllabus: subSyllabus
          ? {
              id: subSyllabus.id,
              title: subSyllabus.title,
              teacherReportedPct: teacherSyllabusSummary?.completionPercentage ?? null,
              chapters: chapters.map((ch) => ({
                id: ch.id,
                chapterNumber: ch.chapterNumber,
                title: ch.title,
                description: ch.description,
                teacherStatus: ch.progressRecords[0]?.status ?? "NOT_STARTED",
                teacherCompletedTopics: ch.progressRecords[0]?.completedTopics ?? 0,
                totalTopics: ch.topics.length,
                topics: ch.topics.map((tp) => ({ id: tp.id, title: tp.title })),
              })),
            }
          : null,
      };
    });

    return {
      academicSessionId: sessionId,
      isArchivedSession: ctx.isArchivedSession,
      className: ctx.enrollment!.className,
      sectionName: ctx.enrollment!.sectionName,
      subjects,
      teachers: [...teacherDirMap.values()],
      courses: courses.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        description: c.description,
        subjectId: c.subjectId,
        subject: c.subject,
        lessons: c.lessons.map((l) => {
          const lp = progressMap.get(l.id);
          return {
            id: l.id,
            title: l.title,
            summary: l.summary,
            displayOrder: l.displayOrder,
            chapterId: l.chapterId,
            publishedAt: l.publishedAt?.toISOString() ?? null,
            opened: Boolean(lp?.firstOpenedAt),
            completed: Boolean(lp?.explicitCompleted),
          };
        }),
      })),
      materials: materials.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        materialKind: m.materialKind,
        subjectId: m.subjectId,
        subjectName: m.subject.name,
        subjectCode: m.subject.code,
        chapterId: m.chapterId,
        chapterTitle: m.chapter?.title ?? null,
        externalUrl: m.externalUrl,
        fileAssetId: m.fileAssetId,
        fileName: m.fileAsset?.originalFilename ?? null,
        mimeType: m.fileAsset?.mimeType ?? null,
        sizeBytes: m.fileAsset?.sizeBytes ? Number(m.fileAsset.sizeBytes) : null,
        publishedAt: m.publishedAt?.toISOString() ?? null,
        streamUrl: m.fileAssetId ? `/api/v1/school/lms/materials/${m.id}/stream` : null,
      })),
    };
  });
}

export async function getOwnStudentLessonDetail(lessonId: string) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    if (!ctx.enrollment?.academicClassId) {
      throw new StudentServiceError("Active class enrollment is required.", 403, "FORBIDDEN");
    }
    const lesson = await tx.digitalLesson.findFirst({
      where: {
        id: lessonId,
        schoolId: ctx.schoolId,
        status: "PUBLISHED",
        publishedRevisionId: { not: null },
        course: {
          status: "PUBLISHED",
          academicClassId: ctx.enrollment.academicClassId,
        },
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            subject: { select: { id: true, name: true, code: true } },
            lessons: {
              where: { status: "PUBLISHED", publishedRevisionId: { not: null } },
              select: { id: true, title: true, displayOrder: true },
              orderBy: { displayOrder: "asc" },
            },
          },
        },
        chapter: { select: { id: true, title: true, chapterNumber: true } },
        topic: { select: { id: true, title: true } },
        resources: {
          orderBy: { displayOrder: "asc" },
          include: {
            fileAsset: { select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true } },
          },
        },
      },
    });
    if (!lesson) {
      throw new StudentServiceError("Published lesson not found for your class.", 404, "LESSON_NOT_FOUND");
    }

    const [revision, progress] = await Promise.all([
      lesson.publishedRevisionId
        ? tx.lessonRevision.findFirst({
            where: { id: lesson.publishedRevisionId, schoolId: ctx.schoolId },
            select: { id: true, revisionNumber: true, blocksJson: true },
          })
        : Promise.resolve(null),
      tx.studentLessonProgress.findFirst({
        where: { schoolId: ctx.schoolId, lessonId: lesson.id, studentId: ctx.studentId },
      }),
    ]);

    const ordered = lesson.course.lessons;
    const idx = ordered.findIndex((item) => item.id === lesson.id);
    const prevLesson = idx > 0 ? ordered[idx - 1] : null;
    const nextLesson = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;

    return {
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      courseId: lesson.course.id,
      courseTitle: lesson.course.title,
      subject: lesson.course.subject,
      chapter: lesson.chapter,
      topic: lesson.topic,
      publishedAt: lesson.publishedAt?.toISOString() ?? null,
      revisionNumber: revision?.revisionNumber ?? 1,
      blocks: Array.isArray(revision?.blocksJson) ? revision.blocksJson : [],
      resources: lesson.resources.map((r) => ({
        id: r.id,
        title: r.title,
        resourceKind: r.resourceKind,
        externalUrl: r.externalUrl,
        fileAssetId: r.fileAssetId,
        fileName: r.fileAsset?.originalFilename ?? null,
        mimeType: r.fileAsset?.mimeType ?? null,
        sizeBytes: r.fileAsset?.sizeBytes ? Number(r.fileAsset.sizeBytes) : null,
        durationSeconds: r.durationSeconds,
      })),
      progress: {
        opened: Boolean(progress?.firstOpenedAt),
        firstOpenedAt: progress?.firstOpenedAt?.toISOString() ?? null,
        completed: Boolean(progress?.explicitCompleted),
        completedAt: progress?.completedAt?.toISOString() ?? null,
      },
      prevLessonId: prevLesson?.id ?? null,
      prevLessonTitle: prevLesson?.title ?? null,
      nextLessonId: nextLesson?.id ?? null,
      nextLessonTitle: nextLesson?.title ?? null,
    };
  });
}

export async function getOwnStudentAttendanceWorkspace(params?: {
  yearMonth?: string | null;
  academicSessionId?: string | null;
}) {
  return runOwnStudentPortalTx(params?.academicSessionId, async (tx, ctx) => {
    const actor = await getVerifiedSchoolActor();
    const summary = actor
      ? await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor)
      : null;
    const canStudentApplyLeave = Boolean(
      ctx.enrollment &&
      !ctx.isArchivedSession &&
      [...(summary?.grants ?? []), ...(summary?.scopedGrants ?? [])].some(
        (g) => g.permissionKey === "leave.apply",
      ),
    );

    const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);
    const requested =
      params?.yearMonth == null
        ? undefined
        : z
            .string()
            .regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
            .parse(params.yearMonth);
    const { yearMonth, firstMonth, lastMonth } = attendanceRange(
      ctx.enrollment?.sessionStart ?? clock.dateIso,
      ctx.enrollment?.sessionEnd ?? clock.dateIso,
      clock.dateIso,
      requested,
    );
    const [yr, mo] = yearMonth.split("-").map(Number);
    const monthStart = new Date(Date.UTC(yr, mo - 1, 1));
    const monthEnd = new Date(Date.UTC(yr, mo, 0));
    const sessionId = ctx.enrollment?.academicSessionId ?? null;
    const branchId = ctx.enrollment?.branchId ?? ctx.student.currentBranchId ?? null;

    const policyDate = new Date(
      ctx.enrollment && ctx.enrollment.sessionEnd < clock.dateIso
        ? ctx.enrollment.sessionEnd
        : clock.dateIso,
    );
    const [sessionRecords, resolvePolicy, holidays, workingDays, leaves, locks] = await Promise.all(
      [
        sessionId
          ? tx.studentDailyAttendance.findMany({
              where: {
                schoolId: ctx.schoolId,
                studentId: ctx.studentId,
                academicSessionId: sessionId,
                attendanceDate: { lte: new Date(clock.dateIso) },
              },
              select: {
                id: true,
                attendanceDate: true,
                status: true,
                branchId: true,
                remarks: true,
                isLate: true,
                lateMinutes: true,
              },
              orderBy: { attendanceDate: "asc" },
            })
          : Promise.resolve([]),
        attendancePolicyResolverInTx(
          tx,
          ctx.schoolId,
          "STUDENT",
          monthStart < policyDate ? monthStart : policyDate,
          monthEnd > policyDate ? monthEnd : policyDate,
        ),
        sessionId
          ? tx.academicHoliday.findMany({
              where: {
                schoolId: ctx.schoolId,
                academicSessionId: sessionId,
                ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {}),
              },
            })
          : Promise.resolve([]),
        sessionId && branchId
          ? tx.workingDayConfig.findMany({
              where: { schoolId: ctx.schoolId, academicSessionId: sessionId, branchId },
            })
          : Promise.resolve([]),
        sessionId
          ? tx.leaveApplication.findMany({
              where: {
                schoolId: ctx.schoolId,
                applicantKind: "STUDENT",
                studentId: ctx.studentId,
                academicSessionId: sessionId,
              },
              include: { leaveType: { select: { name: true, code: true } } },
              orderBy: { startDate: "desc" },
            })
          : Promise.resolve([]),
        sessionId && !ctx.isArchivedSession
          ? tx.attendanceLockPeriod.findMany({
              where: {
                schoolId: ctx.schoolId,
                periodStart: { lte: monthEnd },
                periodEnd: { gte: monthStart },
                status: { in: ["FINALIZED", "LOCKED"] },
              },
              select: { periodStart: true, periodEnd: true, branchId: true },
            })
          : Promise.resolve([]),
      ],
    );
    const policy = resolvePolicy({ branchId, academicSessionId: sessionId }, policyDate);
    const corrections = sessionRecords.length
      ? await tx.attendanceCorrectionRequest.findMany({
          where: {
            schoolId: ctx.schoolId,
            targetDomain: "STUDENT_DAILY",
            targetRecordId: { in: sessionRecords.map((r) => r.id) },
            OR: [{ requestedByUserId: ctx.actorId }, { status: "PENDING" }],
          },
          select: {
            id: true,
            requestedByUserId: true,
            targetRecordId: true,
            attendanceDate: true,
            previousStatus: true,
            requestedStatus: true,
            reason: true,
            status: true,
            reviewNotes: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        })
      : [];
    const pending = new Set(
      corrections.filter((c) => c.status === "PENDING").map((c) => c.targetRecordId),
    );
    const policyTyped: AttendancePolicyConfig = policy;
    const overallCalc = calculateStudentAttendancePercentage(
      sessionRecords.map((r) => ({
        attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
        status: r.status as StudentAttendanceStatus,
      })),
      policyTyped,
    );

    const monthRecords = sessionRecords.filter((r) => {
      const iso = r.attendanceDate.toISOString().slice(0, 10);
      return iso.startsWith(yearMonth);
    });
    const monthCalc = calculateStudentAttendancePercentage(
      monthRecords.map((r) => ({
        attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
        status: r.status as StudentAttendanceStatus,
      })),
      policyTyped,
    );

    const recordMap = new Map(
      monthRecords.map((r) => [r.attendanceDate.toISOString().slice(0, 10), r]),
    );
    const workingDayMap = new Map(workingDays.map((w) => [w.weekday, w.isWorkingDay]));

    const calendarDays: Array<{
      date: string;
      weekday: number;
      status: string;
      recordId: string | null;
      isLate: boolean;
      lateMinutes: number;
      remarks: string | null;
      holidayTitle: string | null;
      correctionPending: boolean;
      canRequestCorrection: boolean;
    }> = [];

    for (let day = 1; day <= monthEnd.getUTCDate(); day += 1) {
      const d = new Date(Date.UTC(yr, mo - 1, day));
      const iso = d.toISOString().slice(0, 10);
      const dow = d.getUTCDay();
      const rec = recordMap.get(iso);
      const exceptions = holidays.filter((h) => h.startDate <= d && h.endDate >= d);
      const workingOverride = exceptions.some((h) => h.isWorkingOverride);
      const holiday = workingOverride ? undefined : exceptions[0];
      const approvedLeave = leaves.find(
        (l) => l.status === "APPROVED" && d >= l.startDate && d <= l.endDate,
      );
      const explicitWorking = workingDayMap.get(dow);
      const isWeekend = explicitWorking !== undefined ? !explicitWorking : dow === 0;

      let status = rec?.status as string | undefined;
      if (!status || status === "NOT_MARKED") {
        if (!ctx.enrollment || iso < ctx.enrollment.sessionStart || iso > ctx.enrollment.sessionEnd)
          status = "NOT_REQUIRED";
        else if (holiday) status = "HOLIDAY";
        else if (isWeekend && !workingOverride) status = "WEEKEND";
        else if (approvedLeave) status = "APPROVED_LEAVE";
        else status = iso > clock.dateIso ? "UPCOMING" : "NOT_MARKED";
      }
      const correctionPending = Boolean(rec && pending.has(rec.id));
      calendarDays.push({
        date: iso,
        weekday: dow,
        status,
        recordId: rec?.id ?? null,
        isLate: rec?.isLate ?? false,
        lateMinutes: rec?.lateMinutes ?? 0,
        remarks: rec?.remarks ?? null,
        holidayTitle: status === "HOLIDAY" ? (holiday?.title ?? null) : null,
        correctionPending,
        canRequestCorrection: Boolean(
          rec &&
          attendanceCorrectionAllowed({
            today: clock.dateIso,
            date: iso,
            windowDays: resolvePolicy({ branchId: rec.branchId, academicSessionId: sessionId }, d)
              .correctionWindowDays,
            archived: ctx.isArchivedSession,
            status: rec.status,
            pending: correctionPending,
            locked: locks.some(
              (l) => l.branchId === rec.branchId && l.periodStart <= d && l.periodEnd >= d,
            ),
          }),
        ),
      });
    }

    const todayRec = sessionRecords.find(
      (r) => r.attendanceDate.toISOString().slice(0, 10) === clock.dateIso,
    );
    const countStatus = (status: string) =>
      sessionRecords.filter(
        (r) => (r.isLate && r.status === "PRESENT" ? "LATE" : r.status) === status,
      ).length;

    return {
      academicSessionId: sessionId,
      isArchivedSession: ctx.isArchivedSession,
      yearMonth,
      firstMonth,
      lastMonth,
      availableSessions: ctx.availableSessions.map(({ id, name, isArchived }) => ({
        id,
        name,
        isArchived,
      })),
      todayDate: clock.dateIso,
      todayStatus:
        todayRec?.isLate && todayRec.status === "PRESENT"
          ? "LATE"
          : (calendarDays.find((day) => day.date === clock.dateIso)?.status ??
            todayRec?.status ??
            "NOT_MARKED"),
      policyName: policy.name ?? "School Policy",
      correctionWindowDays: policy.correctionWindowDays,
      canStudentApplyLeave,
      overall: {
        percentage: overallCalc.status === "AVAILABLE" ? overallCalc.percentage : null,
        recordedDays: overallCalc.status === "AVAILABLE" ? overallCalc.markedDays : 0,
        presentDays: countStatus("PRESENT"),
        absentDays: countStatus("ABSENT"),
        leaveDays: countStatus("APPROVED_LEAVE"),
        excusedDays: countStatus("EXCUSED_ABSENCE"),
        lateDays: countStatus("LATE"),
        halfDays: countStatus("HALF_DAY"),
        unmarkedDays: overallCalc.unmarkedDays,
      },
      monthly: {
        percentage: monthCalc.status === "AVAILABLE" ? monthCalc.percentage : null,
        calendarDays,
      },
      recent: [...sessionRecords]
        .sort((a, b) => b.attendanceDate.getTime() - a.attendanceDate.getTime())
        .slice(0, 20)
        .map((r) => ({
          id: r.id,
          date: r.attendanceDate.toISOString().slice(0, 10),
          status: r.status,
          isLate: r.isLate,
          lateMinutes: r.lateMinutes,
          remarks: r.remarks,
        })),
      corrections: corrections
        .filter((c) => c.requestedByUserId === ctx.actorId)
        .map((c) => ({
          id: c.id,
          attendanceDate: c.attendanceDate.toISOString().slice(0, 10),
          previousStatus: c.previousStatus,
          requestedStatus: c.requestedStatus,
          reason: c.reason,
          status: c.status,
          reviewNotes: c.reviewNotes,
          createdAt: c.createdAt.toISOString(),
        })),
      leaves: leaves.slice(0, 40).map((l) => ({
        id: l.id,
        leaveTypeName: l.leaveType.name,
        startDate: l.startDate.toISOString().slice(0, 10),
        endDate: l.endDate.toISOString().slice(0, 10),
        unitDuration: l.unitDuration,
        reason: l.generalReason,
        status: l.status,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  });
}

const ownStudentCorrectionSchema = z
  .object({
    attendanceDate: z.iso.date(),
    academicSessionId: z.uuid().optional(),
    requestedStatus: z.preprocess(
      (value) => (value === "EXCUSED_LEAVE" ? "EXCUSED_ABSENCE" : value),
      z.enum(correctionStatuses),
    ),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export async function submitOwnStudentAttendanceCorrection(rawInput: unknown) {
  const input = ownStudentCorrectionSchema.parse(rawInput);
  return runOwnStudentPortalTx(input.academicSessionId, async (tx, ctx) => {
    if (ctx.isArchivedSession || !ctx.enrollment) {
      throw new AttendanceServiceError(
        "Attendance corrections cannot be submitted for archived or inactive sessions.",
        409,
        "SESSION_LOCKED",
      );
    }

    const record = await tx.studentDailyAttendance.findFirst({
      where: {
        schoolId: ctx.schoolId,
        studentId: ctx.studentId,
        academicSessionId: ctx.enrollment.academicSessionId,
        attendanceDate: new Date(`${input.attendanceDate}T00:00:00.000Z`),
      },
    });
    if (!record) {
      throw new AttendanceServiceError(
        "Attendance record was not found for the selected date.",
        404,
        "RECORD_NOT_FOUND",
      );
    }

    await ensureAttendanceMonthUnlocked(tx, ctx.schoolId, record.branchId, input.attendanceDate);
    const policy = await resolveEffectiveAttendancePolicyInTx(tx, ctx.schoolId, {
      audience: "STUDENT",
      branchId: record.branchId,
      academicSessionId: ctx.enrollment.academicSessionId,
      onDate: input.attendanceDate,
    });

    if (
      input.requestedStatus ===
      (record.status === "PRESENT" && record.isLate ? "LATE" : record.status)
    ) {
      throw new AttendanceServiceError(
        "Select a different attendance status.",
        400,
        "UNCHANGED_STATUS",
      );
    }
    if (
      !attendanceCorrectionAllowed({
        today: getLocalClockInTimezone(ctx.school.defaultTimezone).dateIso,
        date: input.attendanceDate,
        windowDays: policy.correctionWindowDays,
        archived: ctx.isArchivedSession,
        status: record.status,
        pending: false,
        locked: false,
      })
    ) {
      throw new AttendanceServiceError(
        `Correction window of ${policy.correctionWindowDays} days does not permit this date.`,
        409,
        "CORRECTION_WINDOW_EXPIRED",
      );
    }

    // Serialize duplicate checks when the same date is submitted from two devices.
    await tx.$queryRaw`SELECT id FROM student_daily_attendances WHERE school_id = ${ctx.schoolId}::uuid AND id = ${record.id}::uuid FOR UPDATE`;
    const existingPending = await tx.attendanceCorrectionRequest.findFirst({
      where: {
        schoolId: ctx.schoolId,
        targetDomain: "STUDENT_DAILY",
        targetRecordId: record.id,
        status: "PENDING",
      },
      select: { id: true },
    });
    if (existingPending) {
      throw new AttendanceServiceError(
        "A pending correction request already exists for this date.",
        409,
        "DUPLICATE_CORRECTION",
      );
    }

    const created = await tx.attendanceCorrectionRequest.create({
      data: {
        schoolId: ctx.schoolId,
        branchId: record.branchId,
        targetDomain: "STUDENT_DAILY",
        targetRecordId: record.id,
        attendanceDate: record.attendanceDate,
        previousStatus: record.status,
        requestedStatus: input.requestedStatus,
        reason: input.reason,
        status: "PENDING",
        requestedByUserId: ctx.actorId,
      },
    });

    await writeAuditEvent(
      tx,
      { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
      {
        action: "STUDENT_ATTENDANCE_CORRECTION_REQUESTED",
        entityType: "attendance_correction_request",
        entityId: created.id,
        metadata: { attendanceDate: input.attendanceDate, requestedStatus: input.requestedStatus },
      },
    );

    return {
      id: created.id,
      attendanceDate: input.attendanceDate,
      previousStatus: created.previousStatus,
      requestedStatus: created.requestedStatus,
      status: created.status,
      reason: created.reason,
    };
  });
}

export async function getOwnStudentExaminationsWorkspace(academicSessionId?: string | null) {
  return runOwnStudentPortalTx(academicSessionId, async (tx, ctx, access) => {
    const permissions = await access();
    if (!permissions.canViewExams) throw new StudentServiceError("Exam access is unavailable.", 403, "FORBIDDEN");
    const classId = ctx.enrollment?.academicClassId ?? null;
    const sessionId = ctx.enrollment?.academicSessionId ?? null;
    if (!classId || !sessionId) {
      return { academicSessionId: sessionId, isArchivedSession: ctx.isArchivedSession, examinations: [] };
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
        term: { select: { name: true, code: true } },
        examType: { select: { name: true, code: true } },
        examSubjects: {
          where: { academicClassId: classId },
          include: { subject: { select: { id: true, name: true, code: true } } },
          orderBy: { displayOrder: "asc" },
        },
        schedules: {
          where: {
            academicClassId: classId,
            scheduleVersion: { status: "PUBLISHED" },
            ...(ctx.enrollment?.classSectionId
              ? { OR: [{ classSectionId: ctx.enrollment.classSectionId }, { classSectionId: null }] }
              : {}),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            examinationRoom: { include: { classroom: { select: { name: true, code: true } } } },
          },
          orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
        },
        admitCards: {
          where: { studentId: ctx.studentId, revokedAt: null },
          take: 1,
        },
        seats: {
          where: { studentId: ctx.studentId },
          include: { room: { include: { classroom: { select: { name: true, code: true } } } } },
          take: 1,
        },
        eligibilities: {
          where: { studentId: ctx.studentId },
          take: 1,
        },
        studentResults: {
          where: { studentId: ctx.studentId, isPublished: true, resultVersion: { isPublished: true }, status: { not: "WITHHELD" } },
          take: 1,
        },
      },
      orderBy: [{ startDate: "asc" }],
    });

    const subjectIds = [...new Set(exams.flatMap((e) => e.examSubjects.map((es) => es.subjectId)))];
    const [prepSyllabuses, prepMaterials, prepQuizzes] =
      subjectIds.length > 0
        ? await Promise.all([
            tx.syllabus.findMany({
              where: {
                schoolId: ctx.schoolId,
                academicSessionId: sessionId,
                academicClassId: classId,
                subjectId: { in: subjectIds },
                status: "PUBLISHED",
              },
              include: {
                subject: { select: { id: true, name: true } },
                versions: {
                  where: { isActive: true },
                  include: { chapters: { orderBy: { chapterNumber: "asc" }, select: { id: true, chapterNumber: true, title: true } } },
                  take: 1,
                },
              },
            }),
            tx.learningMaterial.findMany({
              where: {
                schoolId: ctx.schoolId,
                subjectId: { in: subjectIds },
                status: "PUBLISHED",
              },
              select: { id: true, title: true, materialKind: true, subjectId: true, fileAssetId: true },
              take: 40,
            }),
            tx.quiz.findMany({
              where: {
                schoolId: ctx.schoolId,
                academicSessionId: sessionId,
                academicClassId: classId,
                subjectId: { in: subjectIds },
                status: "PUBLISHED",
              },
              select: { id: true, title: true, subjectId: true, durationMinutes: true, maxMarks: true },
            }),
          ])
        : [[], [], []];

    const clock = getLocalClockInTimezone(ctx.school.defaultTimezone);

    return {
      academicSessionId: sessionId,
      isArchivedSession: ctx.isArchivedSession,
      todayDate: clock.dateIso,
      examinations: exams.map((exam) => {
        const startIso = exam.startDate.toISOString().slice(0, 10);
        const endIso = exam.endDate.toISOString().slice(0, 10);
        const bucket =
          exam.status === "RESULT_PUBLISHED" || exam.status === "COMPLETED" || endIso < clock.dateIso
            ? "COMPLETED"
            : startIso <= clock.dateIso && endIso >= clock.dateIso
              ? "ACTIVE"
              : "UPCOMING";
        const admitCard = exam.admitCards[0] ?? null;
        const seat = exam.seats[0] ?? null;
        const examSubIds = new Set(exam.examSubjects.map((s) => s.subjectId));

        return {
          id: exam.id,
          code: exam.code,
          name: exam.name,
          status: exam.status,
          bucket,
          startDate: startIso,
          endDate: endIso,
          termName: exam.term?.name ?? null,
          examTypeName: exam.examType?.name ?? null,
          instructions: exam.instructions ?? null,
          eligible: exam.eligibilities[0]?.eligible ?? true,
          seatNumber: seat?.seatCode ?? null,
          seatHall: seat?.room?.classroom.name ?? null,
          admitCard: admitCard
            ? {
                id: admitCard.id,
                cardNumber: admitCard.cardNumber,
                issuedAt: admitCard.issuedAt.toISOString().slice(0, 10),
                pdfUrl: `/api/v1/school/self-service/student/examinations/admit-cards/${admitCard.id}/pdf`,
              }
            : null,
          hasPublishedResult: permissions.canViewResults && exam.studentResults.length > 0,
          subjects: exam.examSubjects.map((es) => ({
            id: es.subject.id,
            name: es.subject.name,
            code: es.subject.code,
            maxMarks: Number(es.maxMarks),
            passingMarks: Number(es.passingMarks),
          })),
          schedule: exam.schedules.map((sc) => ({
            id: sc.id,
            subjectId: sc.subject.id,
            subjectName: sc.subject.name,
            subjectCode: sc.subject.code,
            examDate: sc.examDate.toISOString().slice(0, 10),
            startMinute: sc.startMinute,
            endMinute: sc.endMinute,
            durationMinutes: sc.durationMinutes,
            sessionSlot: sc.sessionSlot,
            roomName: sc.examinationRoom?.classroom.name ?? seat?.room?.classroom.name ?? null,
            roomCode: sc.examinationRoom?.classroom.code ?? seat?.room?.classroom.code ?? null,
            instructions: sc.instructions,
          })),
          preparation: {
            syllabuses: prepSyllabuses
              .filter((sy) => examSubIds.has(sy.subjectId))
              .map((sy) => ({
                id: sy.id,
                title: sy.title,
                subjectName: sy.subject.name,
                chapters: sy.versions[0]?.chapters ?? [],
              })),
            materials: prepMaterials.filter((m) => examSubIds.has(m.subjectId)),
            practiceQuizzes: prepQuizzes.filter((q) => examSubIds.has(q.subjectId)),
          },
        };
      }),
    };
  });
}

export async function downloadOwnStudentAdmitCardPdf(admitCardId: string) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx, access) => {
    if (!(await access()).canViewExams) throw new StudentServiceError("Exam access is unavailable.", 403, "FORBIDDEN");
    const card = await tx.examinationAdmitCard.findFirst({
      where: {
        id: admitCardId,
        schoolId: ctx.schoolId,
        studentId: ctx.studentId,
        revokedAt: null,
        examination: {
          status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "RESULT_PUBLISHED", "COMPLETED"] },
        },
      },
      select: { id: true, cardNumber: true, storageKey: true },
    });
    if (!card?.storageKey) {
      throw new ExaminationsServiceError("Admit card PDF not found.", 404, "ADMIT_CARD_NOT_FOUND");
    }
    const buffer = await readExaminationsPrivateFileByStorageKey(ctx.schoolId, card.storageKey);
    return {
      buffer,
      mimeType: "application/pdf",
      filename: `${card.cardNumber}.pdf`,
    };
  });
}

export async function getOwnStudentIdCardAndCertificates() {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const [cards, certificates, certRequests] = await Promise.all([
      tx.studentIdentityCard.findMany({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId, status: { in: ["ACTIVE", "EXPIRED"] } },
        orderBy: [{ issuedAt: "desc" }],
        take: 10,
      }),
      tx.studentCertificate.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.studentId,
          status: { in: ["ISSUED", "APPROVED"] },
        },
        orderBy: [{ issuedDate: "desc" }, { createdAt: "desc" }],
        take: 30,
      }),
      tx.portalServiceRequest.findMany({
        where: {
          schoolId: ctx.schoolId,
          userId: ctx.actorId,
          requestCategory: "DOCUMENT_REQUEST",
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const activeCard = cards.find((c) => c.status === "ACTIVE") ?? cards[0] ?? null;
    const activeTemplate = activeCard?.templateId
      ? await tx.identityCardTemplate.findFirst({
          where: { id: activeCard.templateId, schoolId: ctx.schoolId },
          select: { orientation: true, config: true },
        })
      : null;
    const tmplCfg = (activeTemplate?.config as Record<string, unknown> | undefined) ?? {};

    return {
      idCard: activeCard
        ? {
            id: activeCard.id,
            cardNumber: activeCard.cardNumber,
            status: activeCard.status,
            qrReferenceCode: activeCard.qrReferenceCode,
            orientation: activeTemplate?.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
            primaryColorHex: typeof tmplCfg.primaryColorHex === "string" ? tmplCfg.primaryColorHex : "#1D4ED8",
            accentColorHex: typeof tmplCfg.accentColorHex === "string" ? tmplCfg.accentColorHex : "#0F172A",
            headerText: typeof tmplCfg.headerText === "string" ? tmplCfg.headerText : ctx.school.name,
            footerText:
              typeof tmplCfg.footerText === "string"
                ? tmplCfg.footerText
                : "If found, please return to the school office.",
            schoolName: ctx.school.name,
            schoolLogoUrl: ctx.school.logoAssetId ? "/api/v1/school/self-service/student/school-logo" : null,
            studentName: ctx.student.preferredDisplayName,
            admissionNumber: ctx.student.admissionNumber,
            rollNumber: ctx.enrollment?.rollNumber ?? null,
            className: ctx.enrollment?.className ?? null,
            sectionName: ctx.enrollment?.sectionName ?? null,
            branchName: ctx.enrollment?.branchName ?? null,
            academicSession: ctx.enrollment?.academicSessionName ?? null,
            photoUrl: ctx.student.photoAssetId ? "/api/v1/school/self-service/student/photo" : null,
            issuedAt: activeCard.issuedAt.toISOString().slice(0, 10),
            expiresAt: activeCard.expiresAt ? activeCard.expiresAt.toISOString().slice(0, 10) : null,
            hasPdf: Boolean(activeCard.pdfFileAssetId),
            pdfUrl: activeCard.pdfFileAssetId ? `/api/v1/school/self-service/student/id-card/pdf` : null,
          }
        : null,
      certificates: certificates.map((c) => ({
        id: c.id,
        certificateNumber: c.certificateNumber,
        certificateType: c.certificateType,
        status: c.status,
        signatoryName: c.signatoryName,
        signatoryTitle: c.signatoryTitle,
        issuedDate: c.issuedDate ? c.issuedDate.toISOString().slice(0, 10) : null,
        hasPdf: Boolean(c.pdfFileAssetId),
        pdfUrl: c.pdfFileAssetId ? `/api/v1/school/self-service/student/certificates/${c.id}/pdf` : null,
      })),
      certificateRequests: certRequests.map((r) => ({
        id: r.id,
        subject: r.subject,
        description: r.description,
        status: r.status,
        resolutionNotes: r.resolutionNotes,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  });
}

export async function downloadOwnStudentIdCardOrCertPdf(kind: "ID_CARD" | "CERTIFICATE", certId?: string) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    let fileAssetId: string | null = null;
    if (kind === "ID_CARD") {
      const card = await tx.studentIdentityCard.findFirst({
        where: { schoolId: ctx.schoolId, studentId: ctx.studentId, status: "ACTIVE", pdfFileAssetId: { not: null } },
        orderBy: { issuedAt: "desc" },
        select: { pdfFileAssetId: true },
      });
      fileAssetId = card?.pdfFileAssetId ?? null;
    } else if (certId) {
      const cert = await tx.studentCertificate.findFirst({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.studentId,
          id: certId,
          status: { in: ["ISSUED", "APPROVED"] },
          pdfFileAssetId: { not: null },
        },
        select: { pdfFileAssetId: true },
      });
      fileAssetId = cert?.pdfFileAssetId ?? null;
    }
    if (!fileAssetId) {
      throw new StudentServiceError("Official PDF document not found.", 404, "DOCUMENT_NOT_FOUND");
    }
    const fa = await tx.fileAsset.findFirst({
      where: { id: fileAssetId, schoolId: ctx.schoolId },
      select: { storageKey: true, mimeType: true, originalFilename: true },
    });
    if (!fa) {
      throw new StudentServiceError("File asset not found.", 404, "DOCUMENT_NOT_FOUND");
    }
    const diskPath = resolveSafeStoragePath(getStorageRoot(), ...fa.storageKey.split("/"));
    const buffer = await readFile(diskPath);
    return {
      buffer,
      mimeType: fa.mimeType || "application/pdf",
      filename: fa.originalFilename,
    };
  });
}

export async function getOwnStudentFeesIfPermitted() {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const actor = await getVerifiedSchoolActor();
    if (!actor) throw new StudentServiceError("Authentication required.", 401, "UNAUTHENTICATED");
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const hasFeeAccess = summary.grants.some(
      (g) => g.permissionKey === "fees.view" || g.permissionKey === "school.fees.view",
    );
    if (!hasFeeAccess) {
      return {
        allowedByPolicy: false,
        reason: "Fee visibility is restricted to guardians by school policy.",
        outstandingMinor: 0,
        currency: "INR",
        invoices: [],
        payments: [],
        receipts: [],
      };
    }

    const [invoices, payments, receipts] = await Promise.all([
      tx.studentFeeInvoice.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.studentId,
          status: { not: "DRAFT" },
        },
        include: { paymentAllocations: { select: { amountMinor: true } } },
        orderBy: { dueDate: "asc" },
        take: 40,
      }),
      tx.feePayment.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.studentId,
          status: { not: "REVERSED" },
        },
        orderBy: { claimedAt: "desc" },
        take: 40,
      }),
      tx.feeReceipt.findMany({
        where: {
          schoolId: ctx.schoolId,
          cancelledAt: null,
          payment: { studentId: ctx.studentId },
        },
        orderBy: { issuedAt: "desc" },
        take: 30,
      }),
    ]);

    const mappedInvoices = invoices.map((inv) => {
      const paid = inv.paymentAllocations.reduce((acc, a) => acc + Number(a.amountMinor), 0);
      const total = Number(inv.totalMinor);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        billingPeriodKey: inv.billingPeriodKey,
        currency: inv.currency,
        dueDate: inv.dueDate.toISOString().slice(0, 10),
        totalMinor: total,
        paidMinor: paid,
        balanceMinor: Math.max(0, total - paid),
        status: inv.status,
      };
    });

    const outstandingMinor = mappedInvoices
      .filter((i) => !["PAID", "CANCELLED", "WAIVED"].includes(i.status))
      .reduce((acc, i) => acc + i.balanceMinor, 0);

    return {
      allowedByPolicy: true,
      reason: null,
      currency: mappedInvoices[0]?.currency ?? "INR",
      outstandingMinor,
      invoices: mappedInvoices,
      payments: payments.map((p) => ({
        id: p.id,
        amountMinor: Number(p.amountMinor),
        currency: p.currency,
        method: p.method,
        status: p.status,
        claimedAt: p.claimedAt.toISOString().slice(0, 10),
      })),
      receipts: receipts.map((r) => ({
        id: r.id,
        receiptNumber: r.receiptNumber,
        issuedAt: r.issuedAt.toISOString().slice(0, 10),
        hasPdf: Boolean(r.pdfFileId),
      })),
    };
  });
}

const reserveBookSchema = z
  .object({
    editionId: z.string().uuid(),
    libraryId: z.string().uuid(),
  })
  .strict();

export async function reserveOwnStudentLibraryBook(rawInput: unknown) {
  const input = reserveBookSchema.parse(rawInput);
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const member = await tx.libraryMember.findFirst({
      where: { schoolId: ctx.schoolId, studentId: ctx.studentId, libraryId: input.libraryId, status: "ACTIVE" },
      select: { id: true, libraryId: true },
    });
    if (!member) {
      throw new LibraryServiceError(
        "Your student library membership is not active.",
        403,
        "LIBRARY_MEMBERSHIP_REQUIRED",
      );
    }

    const [edition, library, activeCount, duplicate] = await Promise.all([
      tx.libraryBookEdition.findFirst({
        where: { id: input.editionId, schoolId: ctx.schoolId },
        include: { title: { select: { title: true } } },
      }),
      tx.library.findFirst({
        where: { id: input.libraryId, schoolId: ctx.schoolId },
        select: { id: true, branchId: true },
      }),
      tx.libraryReservation.count({
        where: { schoolId: ctx.schoolId, memberId: member.id, status: { in: ["WAITING", "READY"] } },
      }),
      tx.libraryReservation.findFirst({
        where: {
          schoolId: ctx.schoolId,
          memberId: member.id,
          editionId: input.editionId,
          status: { in: ["WAITING", "READY"] },
        },
      }),
    ]);

    if (!edition || !library) {
      throw new LibraryServiceError("Book edition or library not found.", 404, "NOT_FOUND");
    }
    if (duplicate) {
      throw new LibraryServiceError(
        "You already have an active reservation for this book.",
        409,
        "ALREADY_RESERVED",
      );
    }
    const maxRes = 3;
    if (activeCount >= maxRes) {
      throw new LibraryServiceError(
        `Maximum active reservation limit (${maxRes}) reached.`,
        409,
        "RESERVATION_LIMIT_REACHED",
      );
    }

    const reservation = await tx.libraryReservation.create({
      data: {
        schoolId: ctx.schoolId,
        libraryId: library.id,
        editionId: edition.id,
        memberId: member.id,
        status: "WAITING",
        idempotencyKey: `stu-res:${member.id}:${edition.id}:${randomUUID().slice(0, 8)}`,
      },
    });

    await writeAuditEvent(
      tx,
      { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
      {
        action: "STUDENT_LIBRARY_BOOK_RESERVED",
        entityType: "library_reservation",
        entityId: reservation.id,
        metadata: { editionId: edition.id, title: edition.title.title },
      },
    );

    return {
      id: reservation.id,
      title: edition.title.title,
      status: reservation.status,
      queuePosition: activeCount + 1,
    };
  });
}

export async function renewOwnStudentLibraryLoan(loanId: string) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const loan = await tx.libraryLoan.findFirst({
      where: {
        id: loanId,
        schoolId: ctx.schoolId,
        member: { schoolId: ctx.schoolId, studentId: ctx.studentId, status: "ACTIVE" },
      },
      include: {
        copy: { select: { editionId: true } },
        member: { select: { id: true, memberType: true } },
        renewals: { select: { renewalNumber: true }, orderBy: { renewalNumber: "desc" }, take: 1 },
      },
    });
    if (!loan) {
      throw new LibraryServiceError("Library loan not found for your account.", 404, "LOAN_NOT_FOUND");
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
      throw new LibraryServiceError("Library circulation policy is not configured.", 409, "POLICY_NOT_CONFIGURED");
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
      throw new LibraryServiceError(
        "This loan cannot be renewed (max renewals reached or book reserved by another member).",
        409,
        "RENEWAL_NOT_ALLOWED",
      );
    }

    const now = new Date();
    const baseDate = loan.dueAt > now ? loan.dueAt : now;
    const newDueAt = calculateDueAt(baseDate, policy.loanDays);
    const updated = await tx.libraryLoan.update({
      where: { id: loan.id },
      data: { dueAt: newDueAt },
    });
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
      id: updated.id,
      dueAt: updated.dueAt.toISOString().slice(0, 10),
      renewalNumber: renewalCount + 1,
    };
  });
}

export async function getOwnStudentNoticesAndEvents() {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    const now = new Date();
    const branchId = ctx.enrollment?.branchId ?? ctx.student.currentBranchId ?? null;
    const classId = ctx.enrollment?.academicClassId ?? null;
    const sectionId = ctx.enrollment?.classSectionId ?? null;

    const [notices, announcements, events, acks] = await Promise.all([
      tx.schoolNotice.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "APPROVED",
          isVisible: true,
          archivedAt: null,
          ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {}),
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          ],
        },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: 40,
      }),
      tx.schoolAnnouncement.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "PUBLISHED",
          ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {}),
          AND: [
            { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          ],
        },
        include: { audiences: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 50,
      }),
      tx.schoolEvent.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "APPROVED",
          archivedAt: null,
          ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {}),
        },
        orderBy: [{ startAt: "asc" }],
        take: 30,
      }),
      tx.announcementAcknowledgement.findMany({
        where: { schoolId: ctx.schoolId, userId: ctx.actorId },
        select: { announcementId: true, acknowledgedAt: true },
      }),
    ]);

    const ackSet = new Set(acks.map((a) => a.announcementId));
    const filteredAnnouncements = announcements.filter((a) => {
      if (a.audiences.length === 0) return true;
      return a.audiences.some((aud) => {
        const k = aud.audienceKind.toUpperCase();
        if (k === "ALL" || k === "ALL_SCHOOL" || k === "SCHOOL" || k === "STUDENTS" || k === "ALL_STUDENTS") {
          return true;
        }
        if (k === "CLASS" && classId && aud.targetId === classId) return true;
        if ((k === "SECTION" || k === "CLASS_SECTION") && sectionId && aud.targetId === sectionId) {
          return true;
        }
        if (k === "STUDENT" && aud.targetId === ctx.studentId) return true;
        return false;
      });
    });

    const combinedNotices = [
      ...filteredAnnouncements.map((a) => ({
        id: a.id,
        source: "ANNOUNCEMENT" as const,
        title: a.title,
        summary: a.content.slice(0, 180),
        content: a.content,
        category: a.audiences[0]?.audienceKind ?? "SCHOOL",
        priority: a.priority,
        requiresAck: a.requiresAck,
        isAcknowledged: ackSet.has(a.id),
        publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
        attachments: [],
      })),
      ...notices.map((n) => ({
        id: n.id,
        source: "NOTICE" as const,
        title: n.title,
        summary: n.summary,
        content: typeof n.content === "string" ? n.content : n.summary,
        category: n.category,
        priority: n.priority,
        requiresAck: false,
        isAcknowledged: true,
        publishedAt: (n.startsAt ?? n.createdAt).toISOString(),
        attachments: Array.isArray(n.attachmentAssetIds) ? n.attachmentAssetIds.map(String) : [],
      })),
    ].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    return {
      notices: combinedNotices,
      events: events.map((ev) => ({
        id: ev.id,
        title: ev.title,
        summary: ev.summary,
        category: ev.category,
        venue: ev.venue,
        timezone: ev.timezone,
        startAt: ev.startAt.toISOString(),
        endAt: ev.endAt?.toISOString() ?? null,
        featured: ev.featured,
      })),
    };
  });
}

export async function readOwnStudentBinaryAsset(kind: "PHOTO" | "SCHOOL_LOGO" | "ASSIGNMENT_FILE", fileAssetId?: string) {
  return runOwnStudentPortalTx(undefined, async (tx, ctx) => {
    let targetAssetId: string | null = null;
    if (kind === "PHOTO") {
      targetAssetId = ctx.student.photoAssetId;
    } else if (kind === "SCHOOL_LOGO") {
      targetAssetId = ctx.school.logoAssetId;
    } else if (kind === "ASSIGNMENT_FILE" && fileAssetId) {
      const [att, subAtt, fbAtt, lessonRes] = await Promise.all([
        tx.assignmentAttachment.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            assignment: {
              status: "PUBLISHED",
              ...(ctx.enrollment?.academicClassId ? { academicClassId: ctx.enrollment.academicClassId } : {}),
            },
          },
          select: { fileAssetId: true },
        }),
        tx.submissionAttachment.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            submission: { studentId: ctx.studentId },
          },
          select: { fileAssetId: true },
        }),
        tx.assignmentFeedback.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            isPublished: true,
            submission: { studentId: ctx.studentId },
          },
          select: { fileAssetId: true },
        }),
        tx.lessonResource.findFirst({
          where: {
            schoolId: ctx.schoolId,
            fileAssetId,
            lesson: {
              status: "PUBLISHED",
              course: {
                status: "PUBLISHED",
                ...(ctx.enrollment?.academicClassId ? { academicClassId: ctx.enrollment.academicClassId } : {}),
              },
            },
          },
          select: { fileAssetId: true },
        }),
      ]);
      targetAssetId = att?.fileAssetId ?? subAtt?.fileAssetId ?? fbAtt?.fileAssetId ?? lessonRes?.fileAssetId ?? null;
    }

    if (!targetAssetId) {
      throw new StudentServiceError("Authorized asset not found.", 404, "ASSET_NOT_FOUND");
    }

    const fa = await tx.fileAsset.findFirst({
      where: { id: targetAssetId, schoolId: ctx.schoolId },
      select: { storageKey: true, mimeType: true, originalFilename: true },
    });
    if (!fa) {
      throw new StudentServiceError("File asset not found.", 404, "ASSET_NOT_FOUND");
    }
    const diskPath = resolveSafeStoragePath(getStorageRoot(), ...fa.storageKey.split("/"));
    const buffer = await readFile(diskPath);
    return {
      buffer,
      mimeType: fa.mimeType || "application/octet-stream",
      filename: fa.originalFilename,
    };
  });
}

export async function getOwnStudentResultsWorkspace(academicSessionId?: string | null) {
  return runOwnStudentPortalTx(academicSessionId, async (tx, ctx, access) => {
    const permissions = await access();
    if (!permissions.canViewResults) throw new StudentServiceError("Result access is unavailable.", 403, "FORBIDDEN");
    const sessionId = ctx.enrollment?.academicSessionId ?? null;
    if (!sessionId) {
      return { academicSessionId: null, isArchivedSession: false, availableSessions: ctx.availableSessions, results: [], reportCards: [] };
    }
    const results = await tx.studentExaminationResult.findMany({
      where: {
        schoolId: ctx.schoolId,
        studentId: ctx.studentId,
        isPublished: true,
        resultVersion: { isPublished: true },
        academicSessionId: sessionId,
        status: { not: "WITHHELD" },
      },
      include: {
        examination: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            startDate: true,
            endDate: true,
            rankingEnabled: true,
            term: { select: { name: true } },
            examType: { select: { name: true } },
          },
        },
        academicClass: { select: { id: true, name: true } },
        subjectResults: {
          include: {
            subject: { select: { id: true, code: true, name: true, colorHex: true } },
          },
          orderBy: { subject: { name: "asc" } },
        },
      },
      orderBy: [{ examination: { startDate: "desc" } }, { createdAt: "desc" }],
    });

    const examIds = results.map((r) => r.examinationId);
    const [remarks, reportCards] = await Promise.all([
      examIds.length > 0
        ? tx.studentAssessmentRemark.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: ctx.studentId,
              examinationId: { in: examIds },
              status: { in: ["APPROVED", "PUBLISHED"] },
            },
            select: {
              id: true,
              examinationId: true,
              subjectId: true,
              remarkRole: true,
              remarkText: true,
            },
          })
        : Promise.resolve([]),
      permissions.canViewReportCards && results.length > 0 ? tx.reportCard.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: ctx.studentId,
          academicSessionId: sessionId,
          studentResultId: { in: results.map(r => r.id) },
          isSuperseded: false,
          storageKey: { not: null },
          resultVersion: { isPublished: true },
        },
        include: {
          examination: { select: { id: true, name: true, code: true, startDate: true } },
          resultVersion: { select: { isPublished: true } },
        },
        orderBy: { issuedAt: "desc" },
      }) : Promise.resolve([]),
    ]);

    return {
      academicSessionId: sessionId,
      isArchivedSession: ctx.isArchivedSession,
      availableSessions: ctx.availableSessions,
      results: results.map((r) => ({
        id: r.id,
        examinationId: r.examinationId,
        obtainedMarksTotal: Number(r.obtainedMarksTotal),
        maxMarksTotal: Number(r.maxMarksTotal),
        percentage: Number(r.percentage),
        overallGrade: r.overallGrade,
        gpa: r.gpa ? Number(r.gpa) : null,
        status: r.status,
        rankInClass: r.examination.rankingEnabled ? r.rankInClass : null,
        rankInSection: r.examination.rankingEnabled ? r.rankInSection : null,
        examination: {
          id: r.examination.id,
          code: r.examination.code,
          name: r.examination.name,
          status: r.examination.status,
          termName: r.examination.term?.name ?? null,
          examTypeName: r.examination.examType?.name ?? null,
          startDate: r.examination.startDate.toISOString().slice(0, 10),
          rankingEnabled: r.examination.rankingEnabled,
        },
        academicClass: r.academicClass,
        remarks: remarks
          .filter((rm) => rm.examinationId === r.examinationId && !rm.subjectId)
          .map((rm) => ({ id: rm.id, role: rm.remarkRole, text: rm.remarkText })),
        subjectResults: r.subjectResults.filter(sr => sr.status !== "WITHHELD").map((sr) => ({
          id: sr.id,
          subject: sr.subject,
          obtainedMarks: Number(sr.obtainedMarks),
          maxMarks: Number(sr.maxMarks),
          percentage: Number(sr.percentage),
          grade: sr.grade,
          status: sr.status,
          isMissingAssessment: sr.isMissingAssessment,
          remark:
            remarks.find((rm) => rm.examinationId === r.examinationId && rm.subjectId === sr.subjectId)
              ?.remarkText ?? null,
        })),
      })),
      reportCards: reportCards.map((rc) => ({
        id: rc.id,
        studentResultId: rc.studentResultId,
        issuedAt: rc.issuedAt.toISOString().slice(0, 10),
        examination: rc.examination,
        resultVersion: rc.resultVersion,
        pdfUrl: `/api/v1/school/self-service/student/report-cards/${rc.id}/pdf`,
      })),
    };
  });
}

