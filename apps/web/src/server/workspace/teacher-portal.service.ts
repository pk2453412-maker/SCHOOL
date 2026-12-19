import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { calculateStudentAttendancePercentage, type StudentAttendanceStatus } from "@arclivo/attendance";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { calculateSyllabusCompletion } from "@arclivo/lms";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getIsoWeekRange, getLocalClockInTimezone } from "./portal-time";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

export interface TeacherScopeItem {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  className: string;
  classCode: string;
  sectionId: string | null;
  sectionName: string | null;
  sectionCode: string | null;
  subjectId: string | null;
  subjectName: string | null;
  subjectCode: string | null;
  assignmentType: "SUBJECT" | "CLASS_TEACHER";
}

export interface TeacherPortalContext {
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  timezone: string;
  activeAcademicSessionId: string | null;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  designation: string | null;
  department: string | null;
  permissions: Set<string>;
  roleKeys: Set<string>;
  isClassTeacher: boolean;
  subjectAssignments: TeacherScopeItem[];
  homeroomScopes: TeacherScopeItem[];
  allClassKeys: Array<{
    academicClassId: string;
    className: string;
    classCode: string;
    sectionId: string | null;
    sectionName: string | null;
    branchId: string;
    academicSessionId: string;
  }>;
}

export async function runTeacherPortalTx<T>(
  options: { requireClassTeacher?: boolean } | undefined,
  callback: (tx: Prisma.TransactionClient, ctx: TeacherPortalContext) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access the teacher workspace.", 401, "UNAUTHENTICATED");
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
      const [summary, empLink, school] = await Promise.all([
        getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor),
        tx.employeeAccountLink.findFirst({
          where: {
            schoolId,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
            employee: { status: "ACTIVE" },
          },
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                displayName: true,
                currentDesignation: { select: { name: true } },
                currentDepartment: { select: { name: true } },
              },
            },
          },
        }),
        tx.school.findFirstOrThrow({
          where: { id: schoolId },
          select: { defaultTimezone: true },
        }),
      ]);

      if (!empLink) {
        throw new WorkspaceError(
          "An active teacher employee identity link is required.",
          403,
          "TEACHER_EMPLOYEE_REQUIRED",
        );
      }

      const permissions = new Set([
        ...summary.grants.map((g) => g.permissionKey),
        ...(summary.scopedGrants ?? []).map((g) => g.permissionKey),
      ]);
      const roleKeys = new Set(summary.roleKeys.map((k) => k.toUpperCase()));
      const sessionId = workspace.context.academicSessionId ?? null;

      const [subjectRows, classTeacherAssigns, directSections] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            status: "ACTIVE",
            ...(sessionId ? { academicSessionId: sessionId } : {}),
          },
          include: {
            academicClass: { select: { id: true, name: true, code: true } },
            section: { select: { id: true, name: true, code: true } },
            subject: { select: { id: true, name: true, code: true } },
          },
          orderBy: [{ academicClass: { displayOrder: "asc" } }],
          take: 150,
        }),
        tx.classTeacherAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            isActive: true,
            ...(sessionId ? { academicSessionId: sessionId } : {}),
          },
          include: {
            section: {
              include: {
                academicClass: { select: { id: true, name: true, code: true } },
              },
            },
          },
          take: 40,
        }),
        tx.classSection.findMany({
          where: {
            schoolId,
            status: "ACTIVE",
            ...(sessionId ? { academicSessionId: sessionId } : {}),
            OR: [
              { classTeacherEmployeeId: empLink.employeeId },
              { assistantClassTeacherEmployeeId: empLink.employeeId },
            ],
          },
          include: {
            academicClass: { select: { id: true, name: true, code: true } },
          },
          take: 40,
        }),
      ]);

      const subjectAssignments: TeacherScopeItem[] = subjectRows.map((r) => ({
        branchId: r.branchId,
        academicSessionId: r.academicSessionId,
        academicClassId: r.academicClassId,
        className: r.academicClass.name,
        classCode: r.academicClass.code,
        sectionId: r.sectionId,
        sectionName: r.section?.name ?? null,
        sectionCode: r.section?.code ?? null,
        subjectId: r.subjectId,
        subjectName: r.subject.name,
        subjectCode: r.subject.code,
        assignmentType: "SUBJECT",
      }));

      const homeroomMap = new Map<string, TeacherScopeItem>();
      for (const ct of classTeacherAssigns) {
        homeroomMap.set(ct.sectionId, {
          branchId: ct.branchId,
          academicSessionId: ct.academicSessionId,
          academicClassId: ct.section.academicClassId,
          className: ct.section.academicClass.name,
          classCode: ct.section.academicClass.code,
          sectionId: ct.sectionId,
          sectionName: ct.section.name,
          sectionCode: ct.section.code,
          subjectId: null,
          subjectName: null,
          subjectCode: null,
          assignmentType: "CLASS_TEACHER",
        });
      }
      for (const sec of directSections) {
        if (!homeroomMap.has(sec.id)) {
          homeroomMap.set(sec.id, {
            branchId: sec.branchId,
            academicSessionId: sec.academicSessionId,
            academicClassId: sec.academicClassId,
            className: sec.academicClass.name,
            classCode: sec.academicClass.code,
            sectionId: sec.id,
            sectionName: sec.name,
            sectionCode: sec.code,
            subjectId: null,
            subjectName: null,
            subjectCode: null,
            assignmentType: "CLASS_TEACHER",
          });
        }
      }
      const homeroomScopes = Array.from(homeroomMap.values());
      const isClassTeacher = homeroomScopes.length > 0;

      if (options?.requireClassTeacher && !isClassTeacher) {
        throw new WorkspaceError(
          "This workspace is restricted to assigned Class Teachers.",
          403,
          "CLASS_TEACHER_REQUIRED",
        );
      }

      const classKeyMap = new Map<
        string,
        {
          academicClassId: string;
          className: string;
          classCode: string;
          sectionId: string | null;
          sectionName: string | null;
          branchId: string;
          academicSessionId: string;
        }
      >();
      for (const item of [...homeroomScopes, ...subjectAssignments]) {
        const key = `${item.academicClassId}:${item.sectionId ?? "ALL"}`;
        if (!classKeyMap.has(key)) {
          classKeyMap.set(key, {
            academicClassId: item.academicClassId,
            className: item.className,
            classCode: item.classCode,
            sectionId: item.sectionId,
            sectionName: item.sectionName,
            branchId: item.branchId,
            academicSessionId: item.academicSessionId,
          });
        }
      }

      return callback(tx, {
        schoolId,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        timezone: school.defaultTimezone,
        activeAcademicSessionId: sessionId,
        employeeId: empLink.employee.id,
        employeeName: empLink.employee.displayName,
        employeeCode: empLink.employee.employeeCode,
        designation: empLink.employee.currentDesignation?.name ?? null,
        department: empLink.employee.currentDepartment?.name ?? null,
        permissions,
        roleKeys,
        isClassTeacher,
        subjectAssignments,
        homeroomScopes,
        allClassKeys: Array.from(classKeyMap.values()),
      });
    },
  );
}

function buildAssignedEnrollmentWhere(ctx: TeacherPortalContext, onlyHomeroom = false): Prisma.StudentEnrollmentWhereInput {
  const keys = onlyHomeroom ? ctx.homeroomScopes : ctx.allClassKeys;
  if (keys.length === 0) return { id: "__NONE__" };
  return {
    OR: keys.map((k) => ({
      academicSessionId: k.academicSessionId,
      className: { in: [k.className, k.classCode] },
      ...(k.sectionName ? { sectionName: k.sectionName } : {}),
    })),
  };
}

export async function getTeacherScheduleOverview(dateIsoParam?: string | null) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const effectiveDateIso =
      dateIsoParam && /^\d{4}-\d{2}-\d{2}$/.test(dateIsoParam) ? dateIsoParam : clock.dateIso;
    const { weekStart, weekEnd } = getIsoWeekRange(effectiveDateIso);

    const publishedTimetables = await tx.timetable.findMany({
      where: {
        schoolId: ctx.schoolId,
        ...(ctx.activeAcademicSessionId ? { academicSessionId: ctx.activeAcademicSessionId } : {}),
        lifecycleStatus: "PUBLISHED",
        publishedVersionId: { not: null },
        archivedAt: null,
      },
      select: { branchId: true, publishedVersionId: true, effectiveFrom: true, effectiveTo: true },
    });
    const versionIds = publishedTimetables
      .map((t) => t.publishedVersionId)
      .filter((id): id is string => Boolean(id));

    const [entries, overrides, substitutes, holidays, periodSlots] = await Promise.all([
      versionIds.length > 0
        ? tx.timetableEntry.findMany({
            where: {
              schoolId: ctx.schoolId,
              versionId: { in: versionIds },
              OR: [
                { primaryTeacherEmployeeId: ctx.employeeId },
                { coTeacherEmployeeIds: { array_contains: ctx.employeeId } },
              ],
            },
            include: {
              subject: { select: { id: true, name: true, code: true } },
              academicClass: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              classroom: { select: { id: true, code: true, name: true } },
              periodSlot: { select: { id: true, label: true, periodOrder: true } },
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
              substituteTeacher: { select: { id: true, displayName: true } },
              newClassroom: { select: { code: true, name: true } },
            },
          })
        : Promise.resolve([]),
      tx.substituteTeacherAssignment.findMany({
        where: {
          schoolId: ctx.schoolId,
          substituteTeacherEmployeeId: ctx.employeeId,
          substituteDate: { gte: weekStart, lte: weekEnd },
          status: { in: ["ASSIGNED", "CONFIRMED"] },
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          baseEntry: {
            include: {
              academicClass: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              classroom: { select: { code: true, name: true } },
            },
          },
        },
      }),
      tx.academicHoliday.findMany({
        where: {
          schoolId: ctx.schoolId,
          startDate: { lte: weekEnd },
          endDate: { gte: weekStart },
        },
        select: { title: true, startDate: true, endDate: true, isWorkingOverride: true },
      }),
      tx.periodSlot.findMany({
        where: {
          schoolId: ctx.schoolId,
          slotType: "TEACHING",
          template: {
            ...(ctx.activeAcademicSessionId
              ? { academicSessionId: ctx.activeAcademicSessionId }
              : {}),
            isActive: true,
          },
        },
        orderBy: { periodOrder: "asc" },
        distinct: ["periodOrder"],
        take: 14,
      }),
    ]);

    const weekDays = Array.from({ length: 7 }, (_, offset) => {
      const dt = new Date(weekStart);
      dt.setUTCDate(weekStart.getUTCDate() + offset);
      const iso = dt.toISOString().slice(0, 10);
      const dow = dt.getUTCDay();
      const holiday = holidays.find(
        (h) =>
          !h.isWorkingOverride &&
          iso >= h.startDate.toISOString().slice(0, 10) &&
          iso <= h.endDate.toISOString().slice(0, 10),
      );
      const regularPeriods = entries
        .filter((e) => e.weekday === dow)
        .map((e) => {
          const ov = overrides.find(
            (o) => o.baseEntryId === e.id && o.overrideDate.toISOString().slice(0, 10) === iso,
          );
          const startMinute = ov?.newStartMinute ?? e.startMinute;
          const endMinute = ov?.newEndMinute ?? e.endMinute;
          return {
            id: e.id,
            kind: ov?.overrideType === "CANCELLED" ? ("CANCELLED" as const) : ("REGULAR" as const),
            isSubstitute: false,
            periodOrder: e.periodSlot?.periodOrder ?? 0,
            periodLabel: e.periodSlot?.label ?? "Period",
            startTime: ov?.newStartTime ?? e.startTime,
            endTime: ov?.newEndTime ?? e.endTime,
            startMinute,
            endMinute,
            academicClassId: e.academicClassId,
            className: e.academicClass.name,
            sectionId: e.sectionId,
            sectionName: e.section?.name ?? null,
            subjectId: e.subjectId,
            subjectName: e.subject.name,
            roomCode: ov?.newClassroom?.code ?? e.classroom?.code ?? null,
            roomName: ov?.newClassroom?.name ?? e.classroom?.name ?? null,
            overrideReason: ov?.reason ?? null,
            isCurrent:
              iso === clock.dateIso &&
              clock.minutesOfDay >= startMinute &&
              clock.minutesOfDay < endMinute &&
              ov?.overrideType !== "CANCELLED",
          };
        });

      const subPeriods = substitutes
        .filter((s) => s.substituteDate.toISOString().slice(0, 10) === iso)
        .map((s) => ({
          id: `sub:${s.id}`,
          kind: "SUBSTITUTE" as const,
          isSubstitute: true,
          periodOrder: 0,
          periodLabel: "Substitute",
          startTime: s.startTime,
          endTime: s.endTime,
          startMinute: s.startMinute,
          endMinute: s.endMinute,
          academicClassId: s.baseEntry.academicClassId,
          className: s.baseEntry.academicClass.name,
          sectionId: s.baseEntry.sectionId,
          sectionName: s.baseEntry.section?.name ?? null,
          subjectId: s.subjectId,
          subjectName: s.subject.name,
          roomCode: s.baseEntry.classroom?.code ?? null,
          roomName: s.baseEntry.classroom?.name ?? null,
          overrideReason: s.unavailabilityReason,
          isCurrent:
            iso === clock.dateIso &&
            clock.minutesOfDay >= s.startMinute &&
            clock.minutesOfDay < s.endMinute,
        }));

      const busyIntervals = [...regularPeriods, ...subPeriods]
        .filter((p) => p.kind !== "CANCELLED")
        .map((p) => ({ start: p.startMinute, end: p.endMinute }));
      const freePeriods =
        holiday || dow === 0
          ? []
          : periodSlots
              .filter(
                (slot) =>
                  !busyIntervals.some(
                    (b) => Math.max(b.start, slot.startMinute) < Math.min(b.end, slot.endMinute),
                  ),
              )
              .map((slot) => ({
                id: `free:${slot.id}:${iso}`,
                label: slot.label,
                startTime: slot.startTime,
                endTime: slot.endTime,
                startMinute: slot.startMinute,
                endMinute: slot.endMinute,
              }));

      const periods = [...regularPeriods, ...subPeriods].sort(
        (a, b) => a.startMinute - b.startMinute,
      );

      return {
        dateIso: iso,
        weekday: dow,
        isHoliday: Boolean(holiday),
        holidayTitle: holiday?.title ?? null,
        periods: holiday ? [] : periods,
        freePeriods,
      };
    });

    const todayObj = weekDays.find((d) => d.dateIso === effectiveDateIso) ?? weekDays[0];
    return {
      dateIso: effectiveDateIso,
      todayDate: clock.dateIso,
      isHoliday: todayObj?.isHoliday ?? false,
      holidayTitle: todayObj?.holidayTitle ?? null,
      todayPeriods: todayObj?.periods ?? [],
      freePeriodsToday: todayObj?.freePeriods ?? [],
      weekDays,
    };
  });
}

export async function getTeacherAssignedClassesOverview(filterClassId?: string | null) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const enrollmentRows = await tx.studentEnrollment.findMany({
      where: {
        schoolId: ctx.schoolId,
        status: "ACTIVE",
        ...buildAssignedEnrollmentWhere(ctx),
      },
      include: {
        student: {
          select: { id: true, preferredDisplayName: true, admissionNumber: true, photoAssetId: true },
        },
      },
      orderBy: [{ rollNumber: "asc" }, { student: { preferredDisplayName: "asc" } }],
      take: 600,
    });

    const classrooms = await tx.digitalClassroom.findMany({
      where: {
        schoolId: ctx.schoolId,
        isActive: true,
        ...(ctx.subjectAssignments.length > 0
          ? {
              OR: ctx.subjectAssignments.map((s) => ({
                academicClassId: s.academicClassId,
                subjectId: s.subjectId!,
              })),
            }
          : { academicClassId: { in: ctx.allClassKeys.map((c) => c.academicClassId) } }),
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        academicClass: { select: { id: true, name: true } },
        classSection: { select: { id: true, name: true } },
      },
      take: 60,
    });

    const classes = ctx.allClassKeys
      .filter((k) => !filterClassId || k.academicClassId === filterClassId)
      .map((k) => {
        const subjects = ctx.subjectAssignments
          .filter(
            (s) =>
              s.academicClassId === k.academicClassId &&
              (!k.sectionId || !s.sectionId || s.sectionId === k.sectionId),
          )
          .map((s) => ({
            subjectId: s.subjectId!,
            subjectName: s.subjectName!,
            subjectCode: s.subjectCode!,
          }));
        const isHomeroom = ctx.homeroomScopes.some(
          (h) => h.academicClassId === k.academicClassId && h.sectionId === k.sectionId,
        );
        const roster = enrollmentRows.filter(
          (e) =>
            e.academicSessionId === k.academicSessionId &&
            (e.className === k.className || e.className === k.classCode) &&
            (!k.sectionName || e.sectionName === k.sectionName),
        );
        return {
          academicClassId: k.academicClassId,
          className: k.className,
          sectionId: k.sectionId,
          sectionName: k.sectionName,
          branchId: k.branchId,
          academicSessionId: k.academicSessionId,
          isClassTeacher: isHomeroom,
          subjects,
          studentCount: roster.length,
          students: roster.map((r) => ({
            studentId: r.studentId,
            enrollmentId: r.id,
            name: r.student.preferredDisplayName,
            admissionNumber: r.student.admissionNumber,
            rollNumber: r.rollNumber,
            className: r.className,
            sectionName: r.sectionName,
          })),
          digitalClassrooms: classrooms
            .filter((dc) => dc.academicClassId === k.academicClassId)
            .map((dc) => ({
              id: dc.id,
              title: dc.title,
              subjectId: dc.subjectId,
              subjectName: dc.subject.name,
            })),
        };
      });

    return {
      isClassTeacher: ctx.isClassTeacher,
      classes,
    };
  });
}

export async function getTeacherScopedStudents(filters?: {
  q?: string | null;
  classId?: string | null;
  sectionId?: string | null;
}) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const allowedKeys = ctx.allClassKeys.filter(
      (k) =>
        (!filters?.classId || k.academicClassId === filters.classId) &&
        (!filters?.sectionId || k.sectionId === filters.sectionId),
    );
    if (allowedKeys.length === 0) return { students: [] };

    const enrollments = await tx.studentEnrollment.findMany({
      where: {
        schoolId: ctx.schoolId,
        status: "ACTIVE",
        OR: allowedKeys.map((k) => ({
          academicSessionId: k.academicSessionId,
          className: { in: [k.className, k.classCode] },
          ...(k.sectionName ? { sectionName: k.sectionName } : {}),
        })),
        ...(filters?.q?.trim()
          ? {
              student: {
                OR: [
                  { preferredDisplayName: { contains: filters.q.trim(), mode: "insensitive" } },
                  { admissionNumber: { contains: filters.q.trim(), mode: "insensitive" } },
                ],
              },
            }
          : {}),
      },
      include: {
        student: {
          select: { id: true, preferredDisplayName: true, admissionNumber: true },
        },
      },
      orderBy: [{ className: "asc" }, { rollNumber: "asc" }, { student: { preferredDisplayName: "asc" } }],
      take: 250,
    });

    const studentIds = enrollments.map((e) => e.studentId);
    const attRows =
      studentIds.length > 0
        ? await tx.studentDailyAttendance.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: { in: studentIds },
              ...(ctx.activeAcademicSessionId
                ? { academicSessionId: ctx.activeAcademicSessionId }
                : {}),
            },
            select: { studentId: true, status: true },
            take: 5000,
          })
        : [];

    const attCounts = new Map<string, { present: number; total: number }>();
    for (const row of attRows) {
      if (row.status === "NOT_MARKED" || row.status === "NOT_REQUIRED") continue;
      const cur = attCounts.get(row.studentId) ?? { present: 0, total: 0 };
      cur.total += 1;
      if (row.status === "PRESENT" || row.status === "LATE" || row.status === "HALF_DAY") {
        cur.present += 1;
      }
      attCounts.set(row.studentId, cur);
    }

    return {
      students: enrollments.map((e) => {
        const ac = attCounts.get(e.studentId);
        return {
          id: e.studentId,
          enrollmentId: e.id,
          name: e.student.preferredDisplayName,
          admissionNumber: e.student.admissionNumber,
          className: e.className,
          sectionName: e.sectionName,
          rollNumber: e.rollNumber,
          attendancePercentage:
            ac && ac.total > 0 ? Math.round((ac.present / ac.total) * 100) : null,
        };
      }),
    };
  });
}

export async function getTeacherScopedStudentProfile(studentId: string) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const cleanId = z.string().uuid().parse(studentId);
    const enrollment = await tx.studentEnrollment.findFirst({
      where: {
        schoolId: ctx.schoolId,
        studentId: cleanId,
        status: "ACTIVE",
        ...buildAssignedEnrollmentWhere(ctx),
      },
      include: {
        student: {
          select: {
            id: true,
            preferredDisplayName: true,
            admissionNumber: true,
            gender: true,
            status: true,
          },
        },
        academicSession: { select: { name: true } },
      },
    });
    if (!enrollment) {
      throw new WorkspaceError(
        "Student is not enrolled in your assigned classes.",
        403,
        "STUDENT_NOT_ASSIGNED",
      );
    }

    const assignedSubjectIds = ctx.subjectAssignments
      .filter((s) => s.className === enrollment.className || s.classCode === enrollment.className)
      .map((s) => s.subjectId!)
      .filter(Boolean);
    const isClassTeacherForStudent = ctx.homeroomScopes.some(
      (h) =>
        (h.className === enrollment.className || h.classCode === enrollment.className) &&
        (!h.sectionName || h.sectionName === enrollment.sectionName),
    );

    const [attendanceRows, submissions, results, remarks] = await Promise.all([
      tx.studentDailyAttendance.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          academicSessionId: enrollment.academicSessionId,
        },
        orderBy: { attendanceDate: "desc" },
        take: 45,
        select: { attendanceDate: true, status: true, isLate: true, remarks: true },
      }),
      tx.assignmentSubmission.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          assignment: {
            academicSessionId: enrollment.academicSessionId,
            ...(!isClassTeacherForStudent && assignedSubjectIds.length > 0
              ? { subjectId: { in: assignedSubjectIds } }
              : {}),
          },
        },
        include: {
          assignment: {
            select: {
              id: true,
              title: true,
              maxMarks: true,
              dueAt: true,
              subject: { select: { name: true } },
            },
          },
          grade: { select: { obtainedMarks: true, letterGrade: true, gradeStatus: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
      tx.studentExaminationResult.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          academicSessionId: enrollment.academicSessionId,
          isPublished: true,
        },
        include: {
          examination: { select: { id: true, name: true, startDate: true } },
          subjectResults: {
            where:
              !isClassTeacherForStudent && assignedSubjectIds.length > 0
                ? { subjectId: { in: assignedSubjectIds } }
                : undefined,
            include: { subject: { select: { name: true } } },
          },
        },
        orderBy: { examination: { startDate: "desc" } },
        take: 8,
      }),
      tx.studentAssessmentRemark.findMany({
        where: { schoolId: ctx.schoolId, studentId: cleanId },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);

    const markedAtt = attendanceRows.filter(
      (a) => a.status !== "NOT_MARKED" && a.status !== "NOT_REQUIRED",
    );
    const presentAtt = markedAtt.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "HALF_DAY",
    );

    return {
      student: {
        id: enrollment.student.id,
        name: enrollment.student.preferredDisplayName,
        admissionNumber: enrollment.student.admissionNumber,
        className: enrollment.className,
        sectionName: enrollment.sectionName,
        rollNumber: enrollment.rollNumber,
        academicSessionName: enrollment.academicSession.name,
        status: enrollment.student.status,
      },
      isClassTeacherForStudent,
      attendanceSummary: {
        presentDays: presentAtt.length,
        absentDays: markedAtt.filter((a) => a.status === "ABSENT").length,
        totalMarked: markedAtt.length,
        percentage:
          markedAtt.length > 0 ? Math.round((presentAtt.length / markedAtt.length) * 100) : null,
        recentDays: attendanceRows.slice(0, 14).map((a) => ({
          date: a.attendanceDate.toISOString().slice(0, 10),
          status: a.status,
          remarks: a.remarks,
        })),
      },
      homeworkProgress: submissions.map((s) => ({
        id: s.id,
        assignmentId: s.assignmentId,
        title: s.assignment.title,
        subjectName: s.assignment.subject.name,
        status: s.status,
        submittedAt: s.submittedAt?.toISOString().slice(0, 10) ?? null,
        obtainedMarks: s.grade?.obtainedMarks ? Number(s.grade.obtainedMarks) : null,
        maxMarks: s.assignment.maxMarks ? Number(s.assignment.maxMarks) : null,
      })),
      publishedExamPerformance: results.map((r) => ({
        examinationId: r.examinationId,
        examinationName: r.examination.name,
        percentage: isClassTeacherForStudent ? Number(r.percentage) : null,
        overallGrade: isClassTeacherForStudent ? r.overallGrade : null,
        subjectScores: r.subjectResults.map((sr) => ({
          subjectName: sr.subject.name,
          obtainedMarks: Number(sr.obtainedMarks),
          maxMarks: Number(sr.maxMarks),
          grade: sr.grade,
        })),
      })),
      teacherRemarks: remarks.map((r) => ({
        id: r.id,
        role: r.remarkRole,
        text: r.remarkText,
        status: r.status,
      })),
    };
  });
}

export async function getTeacherAttendanceHistory(filters?: {
  academicClassId?: string | null;
  sectionId?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
}) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const classKeys = ctx.allClassKeys.filter(
      (k) =>
        (!filters?.academicClassId || k.academicClassId === filters.academicClassId) &&
        (!filters?.sectionId || k.sectionId === filters.sectionId),
    );
    if (classKeys.length === 0) return { sessions: [], corrections: [] };

    const fromDt =
      filters?.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.fromDate)
        ? new Date(`${filters.fromDate}T00:00:00.000Z`)
        : undefined;
    const toDt =
      filters?.toDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.toDate)
        ? new Date(`${filters.toDate}T00:00:00.000Z`)
        : undefined;

    const [sessions, corrections] = await Promise.all([
      tx.studentAttendanceSession.findMany({
        where: {
          schoolId: ctx.schoolId,
          ...(fromDt || toDt
            ? {
                attendanceDate: {
                  ...(fromDt ? { gte: fromDt } : {}),
                  ...(toDt ? { lte: toDt } : {}),
                },
              }
            : {}),
          OR: classKeys.map((k) => ({
            academicClassId: k.academicClassId,
            ...(k.sectionId ? { sectionId: k.sectionId } : {}),
          })),
        },
        include: {
          academicClass: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
        },
        orderBy: [{ attendanceDate: "desc" }, { updatedAt: "desc" }],
        take: 60,
      }),
      tx.attendanceCorrectionRequest.findMany({
        where: {
          schoolId: ctx.schoolId,
          requestedByUserId: ctx.actorId,
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        attendanceDate: s.attendanceDate.toISOString().slice(0, 10),
        recordingMode: s.recordingMode,
        submissionState: s.submissionState,
        classId: s.academicClassId,
        className: s.academicClass.name,
        sectionId: s.sectionId,
        sectionName: s.section?.name ?? null,
        totalEligible: s.totalEligible,
        markedCount: s.markedCount,
        submittedAt: s.submittedAt?.toISOString() ?? null,
        finalizedAt: s.finalizedAt?.toISOString() ?? null,
      })),
      corrections: corrections.map((c) => ({
        id: c.id,
        targetDomain: c.targetDomain,
        attendanceDate: c.attendanceDate.toISOString().slice(0, 10),
        previousStatus: c.previousStatus,
        requestedStatus: c.requestedStatus,
        reason: c.reason,
        status: c.status,
      })),
    };
  });
}

export async function getTeacherUnifiedTaskCenter() {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

    const [
      todayAttendanceSessions,
      pendingSubmissions,
      pendingMarksSubmissions,
      draftLessonPlans,
      pendingMeetings,
      pendingStudentLeaves,
    ] = await Promise.all([
      ctx.allClassKeys.length > 0
        ? tx.studentAttendanceSession.findMany({
            where: {
              schoolId: ctx.schoolId,
              attendanceDate: todayDt,
              recordingMode: "DAILY",
              OR: ctx.allClassKeys.map((k) => ({
                academicClassId: k.academicClassId,
                ...(k.sectionId ? { sectionId: k.sectionId } : {}),
              })),
            },
            select: { academicClassId: true, sectionId: true, submissionState: true },
          })
        : Promise.resolve([]),
      ctx.subjectAssignments.length > 0
        ? tx.assignmentSubmission.findMany({
            where: {
              schoolId: ctx.schoolId,
              status: { in: ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED"] },
              assignment: {
                OR: ctx.subjectAssignments.map((s) => ({
                  academicClassId: s.academicClassId,
                  subjectId: s.subjectId!,
                })),
              },
            },
            include: {
              assignment: {
                select: { id: true, title: true, dueAt: true, subject: { select: { name: true } } },
              },
            },
            take: 80,
          })
        : Promise.resolve([]),
      ctx.subjectAssignments.length > 0
        ? tx.marksSubmission.findMany({
            where: {
              schoolId: ctx.schoolId,
              status: { in: ["DRAFT", "CHANGES_REQUESTED", "REOPENED"] },
              OR: ctx.subjectAssignments.map((s) => ({
                academicClassId: s.academicClassId,
                subjectId: s.subjectId!,
              })),
            },
            include: {
              examination: { select: { id: true, name: true } },
              academicClass: { select: { name: true } },
              subject: { select: { name: true } },
              component: { select: { id: true, name: true } },
            },
            take: 40,
          })
        : Promise.resolve([]),
      tx.teacherLessonPlan.findMany({
        where: {
          schoolId: ctx.schoolId,
          employeeId: ctx.employeeId,
          status: { in: ["DRAFT", "CHANGES_REQUESTED"] },
        },
        include: {
          subject: { select: { name: true } },
          academicClass: { select: { name: true } },
        },
        orderBy: { plannedDate: "asc" },
        take: 25,
      }),
      tx.parentTeacherMeetingBooking.findMany({
        where: {
          schoolId: ctx.schoolId,
          status: "PENDING",
          slot: { teacherId: ctx.employeeId },
        },
        include: { meeting: { select: { title: true, meetingDate: true } } },
        take: 20,
      }),
      ctx.isClassTeacher
        ? tx.leaveApplication.findMany({
            where: {
              schoolId: ctx.schoolId,
              applicantKind: "STUDENT",
              status: { in: ["SUBMITTED", "PENDING_APPROVAL"] },
              student: {
                enrollments: {
                  some: {
                    status: "ACTIVE",
                    ...buildAssignedEnrollmentWhere(ctx, true),
                  },
                },
              },
            },
            include: {
              student: { select: { preferredDisplayName: true } },
              leaveType: { select: { name: true } },
            },
            take: 30,
          })
        : Promise.resolve([]),
    ]);

    const tasks: Array<{
      id: string;
      category:
        | "ATTENDANCE"
        | "HOMEWORK"
        | "MARKS"
        | "LESSON_PLAN"
        | "LEAVE"
        | "MEETING";
      title: string;
      subtitle: string;
      status: string;
      dueDate: string | null;
      priority: "HIGH" | "NORMAL";
      route: string;
    }> = [];

    for (const k of ctx.allClassKeys) {
      const existing = todayAttendanceSessions.find(
        (s) => s.academicClassId === k.academicClassId && (s.sectionId ?? null) === k.sectionId,
      );
      if (!existing || existing.submissionState === "DRAFT") {
        tasks.push({
          id: `att:${k.academicClassId}:${k.sectionId ?? "all"}:${clock.dateIso}`,
          category: "ATTENDANCE",
          title: `Mark attendance · ${k.className}${k.sectionName ? ` ${k.sectionName}` : ""}`,
          subtitle: existing ? "Draft saved — submit today's register" : "Not marked for today",
          status: existing?.submissionState ?? "PENDING",
          dueDate: clock.dateIso,
          priority: "HIGH",
          route: "/(teacher)/attendance",
        });
      }
    }

    const hwGrouped = new Map<
      string,
      { assignmentId: string; title: string; subject: string; count: number; dueDate: string }
    >();
    for (const sub of pendingSubmissions) {
      const cur = hwGrouped.get(sub.assignmentId);
      if (cur) {
        cur.count += 1;
      } else {
        hwGrouped.set(sub.assignmentId, {
          assignmentId: sub.assignmentId,
          title: sub.assignment.title,
          subject: sub.assignment.subject.name,
          count: 1,
          dueDate: sub.assignment.dueAt.toISOString().slice(0, 10),
        });
      }
    }
    for (const item of hwGrouped.values()) {
      tasks.push({
        id: `hw:${item.assignmentId}`,
        category: "HOMEWORK",
        title: `Review ${item.title}`,
        subtitle: `${item.subject} · ${item.count} submission(s) awaiting review`,
        status: "AWAITING_REVIEW",
        dueDate: item.dueDate,
        priority: "HIGH",
        route: `/(teacher)/submission-review?assignmentId=${item.assignmentId}`,
      });
    }

    for (const ms of pendingMarksSubmissions) {
      tasks.push({
        id: `marks:${ms.id}`,
        category: "MARKS",
        title: `${ms.examination.name} · ${ms.subject.name}`,
        subtitle: `${ms.academicClass.name} · ${ms.component.name} marks entry (${ms.status})`,
        status: ms.status,
        dueDate: null,
        priority: ms.status === "CHANGES_REQUESTED" || ms.status === "REOPENED" ? "HIGH" : "NORMAL",
        route: "/(teacher)/marks",
      });
    }

    for (const lp of draftLessonPlans) {
      tasks.push({
        id: `lp:${lp.id}`,
        category: "LESSON_PLAN",
        title: lp.title,
        subtitle: `${lp.academicClass.name} · ${lp.subject.name} (${lp.status.replace(/_/g, " ")})`,
        status: lp.status,
        dueDate: lp.plannedDate.toISOString().slice(0, 10),
        priority: lp.status === "CHANGES_REQUESTED" ? "HIGH" : "NORMAL",
        route: "/(teacher)/lesson-plans",
      });
    }

    for (const lv of pendingStudentLeaves) {
      tasks.push({
        id: `leave:${lv.id}`,
        category: "LEAVE",
        title: `Approve leave · ${lv.student?.preferredDisplayName ?? "Student"}`,
        subtitle: `${lv.leaveType.name} · ${lv.startDate.toISOString().slice(0, 10)} to ${lv.endDate.toISOString().slice(0, 10)}`,
        status: lv.status,
        dueDate: lv.startDate.toISOString().slice(0, 10),
        priority: "NORMAL",
        route: "/(teacher)/class-teacher",
      });
    }

    for (const m of pendingMeetings) {
      tasks.push({
        id: `ptm:${m.id}`,
        category: "MEETING",
        title: `Confirm PTM · ${m.meeting.title}`,
        subtitle: m.meeting.meetingDate.toISOString().slice(0, 10),
        status: "PENDING",
        dueDate: m.meeting.meetingDate.toISOString().slice(0, 10),
        priority: "NORMAL",
        route: "/(teacher)/meetings",
      });
    }

    return {
      todayDate: clock.dateIso,
      totalCount: tasks.length,
      tasks,
    };
  });
}

export async function getTeacherClassTeacherOverview() {
  return runTeacherPortalTx({ requireClassTeacher: true }, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

    const [enrollments, todaySessions, pendingLeaves, examinations, remarks, promotions] =
      await Promise.all([
        tx.studentEnrollment.findMany({
          where: {
            schoolId: ctx.schoolId,
            status: "ACTIVE",
            ...buildAssignedEnrollmentWhere(ctx, true),
          },
          include: {
            student: { select: { id: true, preferredDisplayName: true, admissionNumber: true } },
          },
          orderBy: [{ rollNumber: "asc" }, { student: { preferredDisplayName: "asc" } }],
          take: 250,
        }),
        tx.studentAttendanceSession.findMany({
          where: {
            schoolId: ctx.schoolId,
            attendanceDate: todayDt,
            recordingMode: "DAILY",
            OR: ctx.homeroomScopes.map((h) => ({
              academicClassId: h.academicClassId,
              ...(h.sectionId ? { sectionId: h.sectionId } : {}),
            })),
          },
          select: {
            id: true,
            academicClassId: true,
            sectionId: true,
            submissionState: true,
            markedCount: true,
            totalEligible: true,
          },
        }),
        tx.leaveApplication.findMany({
          where: {
            schoolId: ctx.schoolId,
            applicantKind: "STUDENT",
            status: { in: ["SUBMITTED", "PENDING_APPROVAL"] },
            student: {
              enrollments: {
                some: { status: "ACTIVE", ...buildAssignedEnrollmentWhere(ctx, true) },
              },
            },
          },
          include: {
            student: { select: { id: true, preferredDisplayName: true, admissionNumber: true } },
            leaveType: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.examination.findMany({
          where: {
            schoolId: ctx.schoolId,
            archivedAt: null,
            ...(ctx.activeAcademicSessionId
              ? { academicSessionId: ctx.activeAcademicSessionId }
              : {}),
            examClasses: {
              some: { academicClassId: { in: ctx.homeroomScopes.map((h) => h.academicClassId) } },
            },
          },
          select: { id: true, name: true, status: true, startDate: true },
          orderBy: { startDate: "desc" },
          take: 10,
        }),
        tx.studentAssessmentRemark.findMany({
          where: {
            schoolId: ctx.schoolId,
            authoredByEmpId: ctx.employeeId,
          },
          orderBy: { updatedAt: "desc" },
          take: 60,
        }),
        tx.promotionRecommendation.findMany({
          where: {
            schoolId: ctx.schoolId,
            ...(ctx.activeAcademicSessionId
              ? { fromSessionId: ctx.activeAcademicSessionId }
              : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      ]);

    const studentIds = new Set(enrollments.map((e) => e.studentId));
    return {
      homeroomSections: ctx.homeroomScopes.map((h) => ({
        academicClassId: h.academicClassId,
        className: h.className,
        sectionId: h.sectionId,
        sectionName: h.sectionName,
        branchId: h.branchId,
        academicSessionId: h.academicSessionId,
        todaySession:
          todaySessions.find(
            (s) => s.academicClassId === h.academicClassId && (s.sectionId ?? null) === h.sectionId,
          ) ?? null,
      })),
      students: enrollments.map((e) => ({
        id: e.studentId,
        enrollmentId: e.id,
        branchId: e.branchId,
        academicSessionId: e.academicSessionId,
        name: e.student.preferredDisplayName,
        admissionNumber: e.student.admissionNumber,
        className: e.className,
        sectionName: e.sectionName,
        rollNumber: e.rollNumber,
        latestRemark:
          remarks.find((r) => r.studentId === e.studentId)?.remarkText ?? null,
        promotionStatus:
          promotions.find((p) => p.studentId === e.studentId)?.status ?? null,
      })),
      pendingLeaveRequests: pendingLeaves.map((l) => ({
        id: l.id,
        studentId: l.studentId,
        studentName: l.student?.preferredDisplayName ?? "Student",
        leaveType: l.leaveType.name,
        startDate: l.startDate.toISOString().slice(0, 10),
        endDate: l.endDate.toISOString().slice(0, 10),
        calculatedDays: l.calculatedDaysHundredths / 100,
        reason: l.generalReason,
        status: l.status,
      })),
      examinations: examinations.map((ex) => ({
        id: ex.id,
        name: ex.name,
        status: ex.status,
        startDate: ex.startDate.toISOString().slice(0, 10),
      })),
      remarksCount: remarks.filter((r) => studentIds.has(r.studentId)).length,
    };
  });
}

const classTeacherRemarkSchema = z
  .object({
    studentId: z.string().uuid(),
    examinationId: z.string().uuid(),
    remarkText: z.string().trim().min(2).max(1000),
    publishImmediately: z.boolean().default(false),
  })
  .strict();

export async function saveClassTeacherReportCardRemark(rawInput: unknown) {
  const input = classTeacherRemarkSchema.parse(rawInput);
  return runTeacherPortalTx({ requireClassTeacher: true }, async (tx, ctx) => {
    const enrolled = await tx.studentEnrollment.findFirst({
      where: {
        schoolId: ctx.schoolId,
        studentId: input.studentId,
        status: "ACTIVE",
        ...buildAssignedEnrollmentWhere(ctx, true),
      },
      select: { id: true },
    });
    if (!enrolled) {
      throw new WorkspaceError("Student is outside your homeroom class.", 403, "FORBIDDEN");
    }
    const existing = await tx.studentAssessmentRemark.findFirst({
      where: {
        schoolId: ctx.schoolId,
        examinationId: input.examinationId,
        studentId: input.studentId,
        subjectId: null,
        remarkRole: "CLASS_TEACHER",
      },
    });
    const nextStatus = input.publishImmediately ? "APPROVED" : "DRAFT";
    const row = existing
      ? await tx.studentAssessmentRemark.update({
          where: { id: existing.id },
          data: {
            remarkText: input.remarkText,
            status: nextStatus,
            authoredByEmpId: ctx.employeeId,
          },
        })
      : await tx.studentAssessmentRemark.create({
          data: {
            schoolId: ctx.schoolId,
            examinationId: input.examinationId,
            studentId: input.studentId,
            subjectId: null,
            remarkRole: "CLASS_TEACHER",
            remarkText: input.remarkText,
            status: nextStatus,
            authoredByEmpId: ctx.employeeId,
          },
        });
    return { id: row.id, status: row.status };
  });
}

const classAnnouncementSchema = z
  .object({
    academicClassId: z.string().uuid(),
    sectionId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(3).max(200),
    content: z.string().trim().min(5).max(3000),
    priority: z.enum(["NORMAL", "IMPORTANT", "EMERGENCY"]).default("NORMAL"),
    publishNow: z.boolean().default(true),
  })
  .strict();

export async function getTeacherAnnouncementsAndPublish(rawCreate?: unknown) {
  if (!rawCreate) {
    return runTeacherPortalTx(undefined, async (tx, ctx) => {
      const classIds = ctx.allClassKeys.map((k) => k.academicClassId);
      const rows = await tx.schoolAnnouncement.findMany({
        where: {
          schoolId: ctx.schoolId,
          OR: [
            { createdByUserId: ctx.actorId },
            ...(classIds.length > 0
              ? [{ status: "PUBLISHED", audiences: { some: { targetId: { in: classIds } } } }]
              : []),
          ],
        },
        include: { audiences: true },
        orderBy: [{ createdAt: "desc" }],
        take: 40,
      });
      return {
        announcements: rows.map((a) => ({
          id: a.id,
          title: a.title,
          content: a.content,
          priority: a.priority,
          status: a.status,
          publishedAt: a.publishedAt?.toISOString() ?? null,
          createdAt: a.createdAt.toISOString(),
          targetClassIds: a.audiences
            .map((aud) => aud.targetId)
            .filter((v): v is string => Boolean(v)),
        })),
      };
    });
  }

  const input = classAnnouncementSchema.parse(rawCreate);
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const scopeMatch = ctx.allClassKeys.find(
      (k) =>
        k.academicClassId === input.academicClassId &&
        (!input.sectionId || !k.sectionId || k.sectionId === input.sectionId),
    );
    if (!scopeMatch) {
      throw new WorkspaceError(
        "Teachers may only publish announcements to assigned classes or sections.",
        403,
        "CLASS_NOT_ASSIGNED",
      );
    }

    const now = new Date();
    const created = await tx.schoolAnnouncement.create({
      data: {
        schoolId: ctx.schoolId,
        branchId: scopeMatch.branchId,
        academicSessionId: scopeMatch.academicSessionId,
        title: input.title,
        content: input.content,
        priority: input.priority,
        status: input.publishNow ? "PUBLISHED" : "DRAFT",
        publishedAt: input.publishNow ? now : null,
        createdByUserId: ctx.actorId,
      },
    });
    await tx.announcementAudience.create({
      data: {
        schoolId: ctx.schoolId,
        announcementId: created.id,
        audienceKind: input.sectionId ? "SECTION" : "CLASS",
        targetId: input.sectionId ?? input.academicClassId,
      },
    });
    await writeAuditEvent(
      tx,
      { schoolId: ctx.schoolId, actorId: ctx.actorId, actorMembershipId: ctx.actorMembershipId },
      {
        action: "TEACHER_CLASS_ANNOUNCEMENT_SAVED",
        entityType: "SchoolAnnouncement",
        entityId: created.id,
        metadata: { status: created.status },
      },
    );
    return { id: created.id, status: created.status };
  });
}

export async function getTeacherModeratedMessagesInbox() {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const convos = await tx.communicationConversation.findMany({
      where: {
        schoolId: ctx.schoolId,
        OR: [
          { assignments: { some: { assignedEmployeeId: ctx.employeeId } } },
          {
            participants: {
              some: {
                schoolId: ctx.schoolId,
                OR: [{ participantId: ctx.actorId }, { participantId: ctx.employeeId }],
              },
            },
          },
        ],
      },
      include: {
        participants: { select: { participantType: true, displayName: true } },
        inboundMessages: { orderBy: { receivedAt: "desc" }, take: 1 },
        outboundMessages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 60,
    });
    const studentIds = [...new Set(convos.map((c) => c.linkedStudentId).filter((v): v is string => Boolean(v)))];
    const students =
      studentIds.length > 0
        ? await tx.student.findMany({
            where: { schoolId: ctx.schoolId, id: { in: studentIds } },
            select: { id: true, preferredDisplayName: true },
          })
        : [];
    const stMap = new Map(students.map((s) => [s.id, s.preferredDisplayName]));

    return {
      threads: convos.map((c) => {
        const lastIn = c.inboundMessages[0];
        const lastOut = c.outboundMessages[0];
        const preview =
          lastIn && lastOut
            ? lastIn.receivedAt >= lastOut.createdAt
              ? lastIn.bodyText
              : lastOut.bodyText
            : lastIn?.bodyText ?? lastOut?.bodyText ?? "";
        const parentName =
          c.participants.find((p) => p.participantType === "GUARDIAN")?.displayName ??
          "Parent or Guardian";
        return {
          id: c.id,
          subject: c.subject,
          status: c.status,
          studentName: c.linkedStudentId ? stMap.get(c.linkedStudentId) ?? null : null,
          parentName,
          lastMessagePreview: preview.slice(0, 140),
          lastMessageAt: c.lastMessageAt.toISOString(),
          unreadCount: c.unreadCount,
        };
      }),
    };
  });
}

export async function getTeacherModeratedThreadDetail(conversationId: string) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const convo = await tx.communicationConversation.findFirst({
      where: {
        id: z.string().uuid().parse(conversationId),
        schoolId: ctx.schoolId,
        OR: [
          { assignments: { some: { assignedEmployeeId: ctx.employeeId } } },
          {
            participants: {
              some: {
                schoolId: ctx.schoolId,
                OR: [{ participantId: ctx.actorId }, { participantId: ctx.employeeId }],
              },
            },
          },
        ],
      },
      include: {
        participants: { select: { participantType: true, displayName: true } },
        inboundMessages: { orderBy: { receivedAt: "asc" } },
        outboundMessages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!convo) {
      throw new WorkspaceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
    }

    const parentName =
      convo.participants.find((p) => p.participantType === "GUARDIAN")?.displayName ??
      "Parent or Guardian";

    const messages = [
      ...convo.inboundMessages.map((m) => ({
        id: m.id,
        senderKind: "PARENT" as const,
        senderLabel: parentName,
        body: m.bodyText,
        sentAt: m.receivedAt.toISOString(),
      })),
      ...convo.outboundMessages.map((m) => ({
        id: m.id,
        senderKind: "TEACHER" as const,
        senderLabel: ctx.employeeName,
        body: m.bodyText,
        sentAt: m.createdAt.toISOString(),
      })),
    ].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));

    return {
      id: convo.id,
      subject: convo.subject,
      status: convo.status,
      parentName,
      messages,
    };
  });
}

export async function sendTeacherModeratedReply(
  conversationId: string,
  bodyText: string,
) {
  const cleanText = z.string().trim().min(1).max(2000).parse(bodyText);
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const convo = await tx.communicationConversation.findFirst({
      where: {
        id: z.string().uuid().parse(conversationId),
        schoolId: ctx.schoolId,
        OR: [
          { assignments: { some: { assignedEmployeeId: ctx.employeeId } } },
          {
            participants: {
              some: {
                schoolId: ctx.schoolId,
                OR: [{ participantId: ctx.actorId }, { participantId: ctx.employeeId }],
              },
            },
          },
        ],
      },
      include: {
        participants: { select: { participantType: true, participantId: true } },
      },
    });
    if (!convo) {
      throw new WorkspaceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
    }

    const now = new Date();
    const out = await tx.outboundMessage.create({
      data: {
        schoolId: ctx.schoolId,
        conversationId: convo.id,
        channel: "IN_APP",
        purpose: "GENERAL_INFO",
        recipientAddress: `convo:${convo.id}`,
        bodyText: cleanText,
        status: "DELIVERED",
        isSimulated: false,
        idempotencyKey: `tmsg_${randomUUID()}`,
        createdByUserId: ctx.actorId,
        sentAt: now,
        deliveredAt: now,
      },
    });
    await tx.communicationConversation.update({
      where: { id: convo.id },
      data: { lastMessageAt: now, unreadCount: 0 },
    });

    const guardianParticipant = convo.participants.find(
      (p) => p.participantType === "GUARDIAN" && p.participantId,
    );
    if (guardianParticipant?.participantId) {
      await tx.schoolNotification.create({
        data: {
          schoolId: ctx.schoolId,
          recipientUserId: guardianParticipant.participantId,
          category: "communication",
          severity: "INFO",
          title: `Reply from ${ctx.employeeName}`,
          body: cleanText.slice(0, 140),
          actionHref: "/parent/messages",
          entityType: "CommunicationConversation",
          entityId: convo.id,
          dedupeKey: `teacher-reply:${out.id}`,
        },
      });
    }

    return { conversationId: convo.id, messageId: out.id };
  });
}

export async function getTeacherAcademicAnalyticsOverview(
  academicClassId?: string | null,
  subjectId?: string | null,
) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const filteredSubjects = ctx.subjectAssignments.filter(
      (s) =>
        (!academicClassId || s.academicClassId === academicClassId) &&
        (!subjectId || s.subjectId === subjectId),
    );
    if (filteredSubjects.length === 0) {
      return {
        subjects: [],
        assignmentCompletion: { total: 0, submitted: 0, graded: 0 },
        attendanceRatePercent: null,
      };
    }

    const pairWhere = {
      OR: filteredSubjects.map((s) => ({
        academicClassId: s.academicClassId,
        subjectId: s.subjectId!,
      })),
    };

    const [assignments, submissions, examSubjectResults, syllabuses, attendanceRows] =
      await Promise.all([
        tx.assignment.findMany({
          where: { schoolId: ctx.schoolId, status: { in: ["PUBLISHED", "CLOSED"] }, ...pairWhere },
          select: { id: true, academicClassId: true, subjectId: true },
        }),
        tx.assignmentSubmission.findMany({
          where: { schoolId: ctx.schoolId, assignment: { is: pairWhere } },
          select: { id: true, status: true, assignmentId: true },
        }),
        tx.studentSubjectResult.findMany({
          where: {
            schoolId: ctx.schoolId,
            subjectId: { in: [...new Set(filteredSubjects.map((s) => s.subjectId!))] },
            studentResult: { isPublished: true },
          },
          select: { subjectId: true, percentage: true },
          take: 500,
        }),
        tx.syllabus.findMany({
          where: { schoolId: ctx.schoolId, ...pairWhere },
          include: {
            versions: {
              where: { isActive: true },
              include: { chapters: { include: { topics: { select: { id: true } }, progressRecords: true } } },
              take: 1,
            },
          },
        }),
        tx.studentDailyAttendance.findMany({
          where: {
            schoolId: ctx.schoolId,
            ...(ctx.activeAcademicSessionId
              ? { academicSessionId: ctx.activeAcademicSessionId }
              : {}),
            student: { enrollments: { some: { status: "ACTIVE", ...buildAssignedEnrollmentWhere(ctx) } } },
          },
          select: { attendanceDate: true, status: true },
          take: 1500,
        }),
      ]);

    const attCalc = calculateStudentAttendancePercentage(
      attendanceRows.map((a) => ({
        attendanceDate: a.attendanceDate.toISOString().slice(0, 10),
        status: a.status as StudentAttendanceStatus,
      })),
      {
        presentWeightForLateHundredths: 100,
        halfDayWeightHundredths: 50,
        countApprovedLeaveAsPresent: false,
        countExcusedAsPresent: true,
      },
    );

    return {
      subjects: filteredSubjects.map((s) => {
        const subExams = examSubjectResults.filter((e) => e.subjectId === s.subjectId);
        const avgExamPct =
          subExams.length > 0
            ? Math.round(
                (subExams.reduce((acc, row) => acc + Number(row.percentage), 0) / subExams.length) *
                  10,
              ) / 10
            : null;
        const syl = syllabuses.find(
          (sy) => sy.academicClassId === s.academicClassId && sy.subjectId === s.subjectId,
        );
        const chapters = syl?.versions[0]?.chapters ?? [];
        const sylPct =
          chapters.length > 0
            ? calculateSyllabusCompletion(
                chapters.map((c) => {
                  const pr = c.progressRecords[0];
                  return {
                    chapterId: c.id,
                    weightPoints: c.weightBps,
                    completedTopicsCount: pr?.completedTopics ?? 0,
                    totalTopicsCount: Math.max(1, c.topics.length),
                    status: pr?.status ?? "NOT_STARTED",
                  };
                }),
              ).completionPercentage
            : null;
        return {
          academicClassId: s.academicClassId,
          className: s.className,
          subjectId: s.subjectId!,
          subjectName: s.subjectName!,
          averageExamPercentage: avgExamPct,
          syllabusCompletionPercentage: sylPct,
        };
      }),
      assignmentCompletion: {
        total: assignments.length,
        submitted: submissions.filter((s) => s.status !== "DRAFT")
          .length,
        graded: submissions.filter((s) => s.status === "GRADED").length,
      },
      attendanceRatePercent: attCalc.status === "AVAILABLE" ? attCalc.percentage : null,
    };
  });
}
