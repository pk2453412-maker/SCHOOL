import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  calculateStudentAttendancePercentage,
  type AttendancePolicyConfig,
  type StudentAttendanceStatus,
} from "@arclivo/attendance";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { calculateSyllabusCompletion } from "@arclivo/lms";
import {
  getIsoWeekBounds,
  hasTeacherRole,
  isValidIsoCalendarDate,
  parseTeacherClassRouteParam,
  resolveScheduleHeroState,
  selectAuthorizedTeacherClass,
  summarizeTeacherClasses,
} from "@arclivo/portal-core";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { attendancePolicyResolverInTx } from "@/server/attendance/attendance-auth";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getLocalClockInTimezone } from "./portal-time";
import { resolveTeacherScheduleForDates } from "./teacher-schedule-core";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

const ACTIVE_STUDENT_STATUSES = ["ACTIVE", "ON_LEAVE"] as const;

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
  schoolName: string;
  actorId: string;
  actorMembershipId: string;
  timezone: string;
  activeAcademicSessionId: string | null;
  academicSessionName: string | null;
  isArchivedSession: boolean;
  availableSessions: Array<{
    id: string;
    name: string;
    status: string;
    isCurrent: boolean;
    isLocked: boolean;
    isArchived: boolean;
  }>;
  authorizedBranches: Array<{ id: string; name: string; code: string }>;
  primaryBranchId: string | null;
  primaryBranchName: string | null;
  canSwitchBranch: boolean;
  authorizedBranchesForHoliday: string[] | null;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  designation: string | null;
  department: string | null;
  permissions: Set<string>;
  roleKeys: Set<string>;
  branchIds: string[] | null;
  isClassTeacher: boolean;
  subjectAssignments: TeacherScopeItem[];
  homeroomScopes: TeacherScopeItem[];
  allClassKeys: Array<{
    academicClassId: string;
    className: string;
    classCode: string;
    sectionId: string | null;
    sectionName: string | null;
    sectionCode: string | null;
    branchId: string;
    branchName: string | null;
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
      if (!hasTeacherRole([...roleKeys])) {
        throw new WorkspaceError("Teacher access required.", 403, "FORBIDDEN");
      }
      const sessionId = workspace.context.academicSessionId ?? null;
      const clock = getLocalClockInTimezone(school.defaultTimezone);
      const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);
      const selectedBranchId =
        workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
      const branchIds = selectedBranchId
        ? [selectedBranchId]
        : workspace.context.hasSchoolWideAccess
          ? null
          : workspace.context.authorizedBranchIds;
      const branchFilter = branchIds ? { branchId: { in: branchIds } } : {};

      const [subjectRows, classTeacherAssigns, directSections] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            status: "ACTIVE",
            effectiveFrom: { lte: todayDt },
            ...branchFilter,
            ...(sessionId ? { academicSessionId: sessionId } : {}),
            AND: [
              { OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }] },
              { academicClass: { status: "ACTIVE", archivedAt: null } },
              { OR: [{ sectionId: null }, { section: { status: "ACTIVE" } }] },
            ],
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
            effectiveFrom: { lte: todayDt },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }],
            section: {
              status: "ACTIVE",
              academicClass: { status: "ACTIVE", archivedAt: null },
            },
            ...branchFilter,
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
            academicClass: { status: "ACTIVE", archivedAt: null },
            ...branchFilter,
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

      const branchNameById = new Map(workspace.authorizedBranches.map((b) => [b.id, b.name]));
      const classKeyMap = new Map<
        string,
        {
          academicClassId: string;
          className: string;
          classCode: string;
          sectionId: string | null;
          sectionName: string | null;
          sectionCode: string | null;
          branchId: string;
          branchName: string | null;
          academicSessionId: string;
        }
      >();
      for (const item of [...homeroomScopes, ...subjectAssignments]) {
        const key = `${item.branchId}:${item.academicSessionId}:${item.academicClassId}:${item.sectionId ?? "ALL"}`;
        if (!classKeyMap.has(key)) {
          classKeyMap.set(key, {
            academicClassId: item.academicClassId,
            className: item.className,
            classCode: item.classCode,
            sectionId: item.sectionId,
            sectionName: item.sectionName,
            sectionCode: item.sectionCode,
            branchId: item.branchId,
            branchName: branchNameById.get(item.branchId) ?? null,
            academicSessionId: item.academicSessionId,
          });
        }
      }

      const primaryBranchId =
        selectedBranchId ??
        (workspace.authorizedBranches.length === 1 ? workspace.authorizedBranches[0]?.id ?? null : null);

      return callback(tx, {
        schoolId,
        schoolName: workspace.branding.schoolName,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        timezone: workspace.context.timezone || school.defaultTimezone || "UTC",
        activeAcademicSessionId: sessionId,
        academicSessionName: workspace.currentSession?.name ?? null,
        isArchivedSession: Boolean(
          workspace.currentSession &&
            (workspace.currentSession.isLocked ||
              workspace.currentSession.status === "ARCHIVED" ||
              workspace.currentSession.status === "COMPLETED"),
        ),
        availableSessions: workspace.availableSessions.map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          isCurrent: s.isCurrent,
          isLocked: s.isLocked,
          isArchived: s.isArchived || s.isLocked || s.status === "COMPLETED",
        })),
        authorizedBranches: workspace.authorizedBranches.map((b) => ({
          id: b.id,
          name: b.name,
          code: b.code,
        })),
        primaryBranchId,
        primaryBranchName:
          (primaryBranchId ? branchNameById.get(primaryBranchId) : null) ??
          workspace.currentBranch?.name ??
          null,
        canSwitchBranch: workspace.canSwitchBranch,
        authorizedBranchesForHoliday: workspace.context.hasSchoolWideAccess
          ? null
          : workspace.context.authorizedBranchIds,
        employeeId: empLink.employee.id,
        employeeName: empLink.employee.displayName,
        employeeCode: empLink.employee.employeeCode,
        designation: empLink.employee.currentDesignation?.name ?? null,
        department: empLink.employee.currentDepartment?.name ?? null,
        permissions,
        roleKeys,
        branchIds,
        isClassTeacher,
        subjectAssignments,
        homeroomScopes,
        allClassKeys: Array.from(classKeyMap.values()),
      });
    },
  );
}

interface EnrollmentScopeKey {
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  className: string;
  classCode: string;
  sectionId: string | null;
  sectionName: string | null;
  sectionCode: string | null;
}

function deduplicateEnrollmentKeys(keys: readonly EnrollmentScopeKey[]): EnrollmentScopeKey[] {
  const classWidePairs = new Set<string>();
  for (const k of keys) {
    if (k.sectionId === null) {
      classWidePairs.add(`${k.branchId}:${k.academicSessionId}:${k.academicClassId}`);
    }
  }
  const seen = new Set<string>();
  const out: EnrollmentScopeKey[] = [];
  for (const k of keys) {
    const classPair = `${k.branchId}:${k.academicSessionId}:${k.academicClassId}`;
    if (k.sectionId !== null && classWidePairs.has(classPair)) continue;
    const key = `${classPair}:${k.sectionId ?? "ALL"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(k);
  }
  return out;
}

function enrollmentWhereForKey(k: EnrollmentScopeKey): Prisma.StudentEnrollmentWhereInput {
  const classNames = [...new Set([k.className, k.classCode].filter(Boolean))];
  const sectionNames = k.sectionId
    ? [...new Set([k.sectionName, k.sectionCode].filter((x): x is string => Boolean(x)))]
    : [];
  return {
    branchId: k.branchId,
    academicSessionId: k.academicSessionId,
    className: classNames.length === 1 ? classNames[0] : { in: classNames },
    ...(k.sectionId && sectionNames.length > 0
      ? { sectionName: sectionNames.length === 1 ? sectionNames[0] : { in: sectionNames } }
      : {}),
  };
}

function enrollmentMatchesKey(
  enrollment: {
    branchId: string;
    academicSessionId: string;
    className: string;
    sectionName: string | null;
  },
  k: EnrollmentScopeKey,
): boolean {
  if (enrollment.branchId !== k.branchId || enrollment.academicSessionId !== k.academicSessionId) {
    return false;
  }
  if (enrollment.className !== k.className && enrollment.className !== k.classCode) {
    return false;
  }
  if (!k.sectionId) return true;
  if (!enrollment.sectionName) return false;
  return (
    enrollment.sectionName === k.sectionName ||
    (Boolean(k.sectionCode) && enrollment.sectionName === k.sectionCode)
  );
}

function buildAssignedEnrollmentWhere(
  ctx: TeacherPortalContext,
  onlyHomeroom = false,
): Prisma.StudentEnrollmentWhereInput {
  const keys = deduplicateEnrollmentKeys(onlyHomeroom ? ctx.homeroomScopes : ctx.allClassKeys);
  if (keys.length === 0) return { id: "__NONE__" };
  return {
    OR: keys.map(enrollmentWhereForKey),
  };
}

function computeAttendanceSummaryFromStatusCounts(
  statusCounts: ReadonlyArray<{ status: string; count: number }>,
  policy: Pick<
    AttendancePolicyConfig,
    | "name"
    | "presentWeightForLateHundredths"
    | "halfDayWeightHundredths"
    | "countApprovedLeaveAsPresent"
    | "countExcusedAsPresent"
  >,
) {
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  let halfDays = 0;
  let approvedLeaveDays = 0;
  let excusedDays = 0;
  let unmarkedDays = 0;
  let markedDays = 0;
  let presentEquivalentHundredths = 0;

  for (const row of statusCounts) {
    const cnt = row.count;
    if (cnt <= 0) continue;
    if (row.status === "NOT_REQUIRED") continue;
    if (row.status === "NOT_MARKED") {
      unmarkedDays += cnt;
      continue;
    }
    markedDays += cnt;
    switch (row.status) {
      case "PRESENT":
        presentDays += cnt;
        presentEquivalentHundredths += cnt * 100;
        break;
      case "LATE":
        lateDays += cnt;
        presentEquivalentHundredths += cnt * policy.presentWeightForLateHundredths;
        break;
      case "HALF_DAY":
        halfDays += cnt;
        presentEquivalentHundredths += cnt * policy.halfDayWeightHundredths;
        break;
      case "APPROVED_LEAVE":
        approvedLeaveDays += cnt;
        if (policy.countApprovedLeaveAsPresent) presentEquivalentHundredths += cnt * 100;
        break;
      case "EXCUSED_ABSENCE":
        excusedDays += cnt;
        if (policy.countExcusedAsPresent) presentEquivalentHundredths += cnt * 100;
        break;
      case "ABSENT":
        absentDays += cnt;
        break;
    }
  }

  const eligibleDays = markedDays + unmarkedDays;
  const percentage =
    markedDays > 0 ? Math.round((presentEquivalentHundredths / markedDays) * 100) / 100 : null;

  return {
    presentDays,
    absentDays,
    lateDays,
    halfDays,
    approvedLeaveDays,
    excusedDays,
    unmarkedDays,
    eligibleDays,
    totalMarked: markedDays,
    percentage,
    policyName: policy.name,
  };
}

async function resolveStudentAttendancePercentagesInTx(
  tx: Prisma.TransactionClient,
  ctx: TeacherPortalContext,
  students: ReadonlyArray<{ studentId: string; branchId: string; academicSessionId: string }>,
  todayIso: string,
): Promise<Map<string, number | null>> {
  const result = new Map<string, number | null>();
  if (students.length === 0) return result;
  const studentIds = [...new Set(students.map((s) => s.studentId))];
  const todayDt = new Date(`${todayIso}T00:00:00.000Z`);

  const [groupedRows, resolvePolicy] = await Promise.all([
    tx.studentDailyAttendance.groupBy({
      by: ["studentId", "branchId", "academicSessionId", "status"],
      where: {
        schoolId: ctx.schoolId,
        studentId: { in: studentIds },
        attendanceDate: { lte: todayDt },
        ...(ctx.activeAcademicSessionId
          ? { academicSessionId: ctx.activeAcademicSessionId }
          : {}),
      },
      _count: { _all: true },
    }),
    attendancePolicyResolverInTx(tx, ctx.schoolId, "STUDENT", todayDt, todayDt),
  ]);

  const byStudent = new Map<
    string,
    { branchId: string; academicSessionId: string; counts: Array<{ status: string; count: number }> }
  >();
  for (const st of students) {
    if (!byStudent.has(st.studentId)) {
      byStudent.set(st.studentId, {
        branchId: st.branchId,
        academicSessionId: st.academicSessionId,
        counts: [],
      });
    }
  }
  for (const row of groupedRows) {
    const bucket = byStudent.get(row.studentId);
    if (!bucket) continue;
    bucket.counts.push({ status: row.status, count: row._count._all });
  }

  for (const [studentId, info] of byStudent.entries()) {
    if (info.counts.length === 0) {
      result.set(studentId, null);
      continue;
    }
    const policy = resolvePolicy(
      { branchId: info.branchId, academicSessionId: info.academicSessionId },
      todayDt,
    );
    const summary = computeAttendanceSummaryFromStatusCounts(info.counts, policy);
    result.set(studentId, summary.percentage);
  }
  return result;
}

export async function getTeacherScheduleOverview(dateIsoParam?: string | null) {
  const cleanDate = dateIsoParam?.trim() || null;
  if (cleanDate && !isValidIsoCalendarDate(cleanDate)) {
    throw new WorkspaceError("Invalid calendar date requested.", 400, "INVALID_DATE");
  }

  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const effectiveDateIso = cleanDate ?? clock.dateIso;
    const { weekStartIso, weekEndIso, weekDates } = getIsoWeekBounds(effectiveDateIso);
    const weekStartDt = new Date(`${weekStartIso}T00:00:00.000Z`);
    const weekEndDt = new Date(`${weekEndIso}T00:00:00.000Z`);

    const [scheduleResult, examSchedules] = await Promise.all([
      resolveTeacherScheduleForDates(tx, {
        schoolId: ctx.schoolId,
        employeeId: ctx.employeeId,
        branchIds: ctx.branchIds,
        authorizedBranchesForHoliday: ctx.authorizedBranchesForHoliday,
        primaryBranchId: ctx.primaryBranchId,
        activeAcademicSessionId: ctx.activeAcademicSessionId,
        timezone: ctx.timezone,
        dates: weekDates,
      }),
      ctx.allClassKeys.length > 0
        ? tx.examinationSchedule
            .findMany({
              where: {
                schoolId: ctx.schoolId,
                examDate: { gte: weekStartDt, lte: weekEndDt },
                examination: {
                  archivedAt: null,
                  status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                  ...(ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}),
                  ...(ctx.activeAcademicSessionId
                    ? { academicSessionId: ctx.activeAcademicSessionId }
                    : {}),
                },
                OR: ctx.allClassKeys.map((k) => ({
                  academicClassId: k.academicClassId,
                  ...(k.sectionId
                    ? { OR: [{ classSectionId: null }, { classSectionId: k.sectionId }] }
                    : {}),
                })),
              },
              include: {
                examination: { select: { id: true, name: true, status: true } },
                academicClass: { select: { name: true } },
                classSection: { select: { name: true } },
                subject: { select: { id: true, name: true } },
                examinationRoom: { include: { classroom: { select: { code: true, name: true } } } },
              },
              orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
              take: 40,
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const formatTime = (min: number) =>
      `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

    const weekDays = scheduleResult.days.map((day) => {
      const dayExams = examSchedules
        .filter((ex) => ex.examDate.toISOString().slice(0, 10) === day.dateIso)
        .map((ex) => ({
          id: ex.id,
          examinationId: ex.examination.id,
          examinationName: ex.examination.name,
          subjectName: ex.subject.name,
          className: ex.academicClass.name,
          sectionName: ex.classSection?.name ?? null,
          startMinute: ex.startMinute,
          endMinute: ex.endMinute,
          startTime: formatTime(ex.startMinute),
          endTime: formatTime(ex.endMinute),
          roomCode: ex.examinationRoom?.classroom.code ?? null,
          roomName: ex.examinationRoom?.classroom.name ?? null,
        }));
      return {
        dateIso: day.dateIso,
        weekday: day.weekday,
        isHoliday: day.isHoliday,
        holidayTitle: day.holidayTitle,
        isWorkingOverride: day.isWorkingOverride,
        workingOverrideTitle: day.workingOverrideTitle,
        isWeekend: day.isWeekend,
        periods: day.periods,
        freePeriods: day.freePeriods,
        breakSlots: day.breakSlots,
        examSchedules: dayExams,
      };
    });

    const selectedDay = weekDays.find((d) => d.dateIso === effectiveDateIso) ?? weekDays[0]!;
    const hasTeachingAssignment =
      ctx.allClassKeys.length > 0 ||
      weekDays.some((d) => d.periods.some((p) => p.kind === "REGULAR" || p.kind === "SUBSTITUTE"));

    const hero = resolveScheduleHeroState({
      selectedDateIso: effectiveDateIso,
      actualTodayIso: clock.dateIso,
      schoolTimezone: ctx.timezone,
      isHoliday: selectedDay.isHoliday,
      holidayTitle: selectedDay.holidayTitle,
      isWeekend: selectedDay.isWeekend,
      hasTeachingAssignment,
      periods: selectedDay.periods,
    });

    return {
      dateIso: effectiveDateIso,
      todayDate: clock.dateIso,
      weekStartIso,
      weekEndIso,
      schoolTimezone: ctx.timezone,
      currentMinutesOfDay: hero.currentMinutesOfDay,
      academicSessionId: ctx.activeAcademicSessionId,
      academicSessionName: ctx.academicSessionName,
      isArchivedSession: ctx.isArchivedSession,
      branchId: ctx.primaryBranchId,
      branchName: ctx.primaryBranchName,
      hasTeachingAssignment,
      scheduleState: hero.scheduleState,
      currentPeriodId: hero.currentPeriod?.id ?? null,
      nextPeriodId: hero.nextPeriod?.id ?? null,
      currentPeriod: hero.currentPeriod,
      nextPeriod: hero.nextPeriod,
      isHoliday: selectedDay.isHoliday,
      holidayTitle: selectedDay.holidayTitle,
      isWorkingOverride: selectedDay.isWorkingOverride,
      workingOverrideTitle: selectedDay.workingOverrideTitle,
      isWeekend: selectedDay.isWeekend,
      todayPeriods: selectedDay.periods,
      freePeriodsToday: selectedDay.freePeriods,
      breakSlotsToday: selectedDay.breakSlots,
      examSchedulesToday: selectedDay.examSchedules,
      weekDays,
    };
  });
}

const classQueryInputSchema = z.object({
  classId: z.string().trim().min(1).max(100).optional(),
  sectionId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(["roll", "name"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  includeStudents: z.boolean().optional(),
});

export async function getTeacherAssignedClassesOverview(
  filterInput?:
    | string
    | null
    | {
        classId?: string | null;
        sectionId?: string | null;
        branchId?: string | null;
        subjectId?: string | null;
        q?: string | null;
        sort?: "roll" | "name" | null;
        page?: number | null;
        pageSize?: number | null;
        includeStudents?: boolean;
      },
) {
  const normalizedInput =
    typeof filterInput === "string" || filterInput == null
      ? { classId: filterInput ?? undefined }
      : {
          classId: filterInput.classId ?? undefined,
          sectionId: filterInput.sectionId ?? undefined,
          branchId: filterInput.branchId ?? undefined,
          subjectId: filterInput.subjectId ?? undefined,
          q: filterInput.q ?? undefined,
          sort: filterInput.sort ?? undefined,
          page: filterInput.page ?? undefined,
          pageSize: filterInput.pageSize ?? undefined,
          includeStudents: filterInput.includeStudents,
        };

  const parsedInput = classQueryInputSchema.safeParse(normalizedInput);
  if (!parsedInput.success) {
    throw new WorkspaceError("Invalid class query parameters.", 400, "INVALID_INPUT");
  }
  const opts = parsedInput.data;

  let parsedClassId: string | undefined;
  let parsedSectionId: string | null = opts.sectionId ?? null;
  if (opts.classId) {
    const route = parseTeacherClassRouteParam(opts.classId, opts.sectionId);
    if (!z.string().uuid().safeParse(route.academicClassId).success) {
      throw new WorkspaceError("Invalid class identifier.", 400, "INVALID_INPUT");
    }
    if (route.sectionId && !z.string().uuid().safeParse(route.sectionId).success) {
      throw new WorkspaceError("Invalid section identifier.", 400, "INVALID_INPUT");
    }
    parsedClassId = route.academicClassId;
    parsedSectionId = route.sectionId;
  }

  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const branchFilteredKeys = opts.branchId
      ? ctx.allClassKeys.filter((k) => k.branchId === opts.branchId)
      : ctx.allClassKeys;

    const dedupeSubjectsForKey = (k: (typeof ctx.allClassKeys)[number]) => {
      const seenSub = new Map<
        string,
        { subjectId: string; subjectName: string; subjectCode: string }
      >();
      for (const s of ctx.subjectAssignments) {
        if (
          s.branchId === k.branchId &&
          s.academicSessionId === k.academicSessionId &&
          s.academicClassId === k.academicClassId &&
          (!k.sectionId || !s.sectionId || s.sectionId === k.sectionId) &&
          s.subjectId &&
          !seenSub.has(s.subjectId)
        ) {
          seenSub.set(s.subjectId, {
            subjectId: s.subjectId,
            subjectName: s.subjectName!,
            subjectCode: s.subjectCode!,
          });
        }
      }
      return Array.from(seenSub.values());
    };

    const classScopedSubjectKeys = branchFilteredKeys.filter((k) => {
      if (!opts.subjectId) return true;
      return dedupeSubjectsForKey(k).some((s) => s.subjectId === opts.subjectId);
    });

    const contextMeta = {
      schoolName: ctx.schoolName,
      schoolTimezone: ctx.timezone,
      todayDate: clock.dateIso,
      academicSessionId: ctx.activeAcademicSessionId,
      academicSessionName: ctx.academicSessionName,
      isArchivedSession: ctx.isArchivedSession,
      availableSessions: ctx.availableSessions,
      branchId: opts.branchId ?? ctx.primaryBranchId,
      branchName:
        (opts.branchId
          ? ctx.authorizedBranches.find((b) => b.id === opts.branchId)?.name
          : ctx.primaryBranchName) ?? ctx.primaryBranchName,
      authorizedBranches: ctx.authorizedBranches,
      canSwitchBranch: ctx.canSwitchBranch,
    };

    if (parsedClassId) {
      const selection = selectAuthorizedTeacherClass(
        ctx.allClassKeys,
        parsedClassId,
        parsedSectionId,
      );
      if (!selection.match && selection.ambiguousSections.length === 0) {
        throw new WorkspaceError(
          "Class or section is not assigned to you in the active session.",
          403,
          "CLASS_NOT_ASSIGNED",
        );
      }

      if (selection.ambiguousSections.length > 0) {
        const ambiguousSummary = summarizeTeacherClasses(
          selection.ambiguousSections.map((k) => ({
            ...k,
            isClassTeacher: ctx.homeroomScopes.some(
              (h) =>
                h.branchId === k.branchId &&
                h.academicSessionId === k.academicSessionId &&
                h.academicClassId === k.academicClassId &&
                h.sectionId === k.sectionId,
            ),
            studentCount: 0,
            subjects: dedupeSubjectsForKey(k),
          })),
        );
        return {
          isClassTeacher: ctx.isClassTeacher,
          ambiguousSections: selection.ambiguousSections.map((k) => ({
            academicClassId: k.academicClassId,
            className: k.className,
            sectionId: k.sectionId,
            sectionName: k.sectionName,
            branchId: k.branchId,
            branchName: k.branchName,
            academicSessionId: k.academicSessionId,
          })),
          classes: [],
          selectedClass: null,
          summary: ambiguousSummary,
          context: contextMeta,
        };
      }

      const targetKey = selection.match!;
      const targetSubjects = dedupeSubjectsForKey(targetKey);
      const isHomeroom = ctx.homeroomScopes.some(
        (h) =>
          h.branchId === targetKey.branchId &&
          h.academicSessionId === targetKey.academicSessionId &&
          h.academicClassId === targetKey.academicClassId &&
          h.sectionId === targetKey.sectionId,
      );

      const baseRosterWhere: Prisma.StudentEnrollmentWhereInput = {
        schoolId: ctx.schoolId,
        status: "ACTIVE",
        student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
        ...enrollmentWhereForKey(targetKey),
      };

      const cleanSearch = opts.q?.trim().replace(/\s+/g, " ");
      const searchWhere: Prisma.StudentEnrollmentWhereInput = cleanSearch
        ? {
            OR: [
              { student: { preferredDisplayName: { contains: cleanSearch, mode: "insensitive" } } },
              { student: { admissionNumber: { contains: cleanSearch, mode: "insensitive" } } },
              { rollNumber: { contains: cleanSearch, mode: "insensitive" } },
            ],
          }
        : {};
      const filteredRosterWhere: Prisma.StudentEnrollmentWhereInput = {
        ...baseRosterWhere,
        ...searchWhere,
      };

      const assignedSubjectIds = targetSubjects.map((s) => s.subjectId);
      const classroomWhere: Prisma.DigitalClassroomWhereInput | null =
        assignedSubjectIds.length > 0
          ? {
              schoolId: ctx.schoolId,
              branchId: targetKey.branchId,
              academicSessionId: targetKey.academicSessionId,
              academicClassId: targetKey.academicClassId,
              subjectId: { in: assignedSubjectIds },
              isActive: true,
              ...(targetKey.sectionId
                ? { OR: [{ classSectionId: null }, { classSectionId: targetKey.sectionId }] }
                : {}),
            }
          : isHomeroom
            ? {
                schoolId: ctx.schoolId,
                branchId: targetKey.branchId,
                academicSessionId: targetKey.academicSessionId,
                academicClassId: targetKey.academicClassId,
                isActive: true,
                ...(targetKey.sectionId
                  ? { OR: [{ classSectionId: null }, { classSectionId: targetKey.sectionId }] }
                  : {}),
              }
            : null;

      const orderBy: Prisma.StudentEnrollmentOrderByWithRelationInput[] =
        opts.sort === "name"
          ? [{ student: { preferredDisplayName: "asc" } }, { rollNumber: "asc" }, { id: "asc" }]
          : [{ rollNumber: "asc" }, { student: { preferredDisplayName: "asc" } }, { id: "asc" }];

      const [unfilteredTotal, filteredTotal, rosterRows, classrooms, todaySchedule] =
        await Promise.all([
          tx.studentEnrollment.count({ where: baseRosterWhere }),
          cleanSearch
            ? tx.studentEnrollment.count({ where: filteredRosterWhere })
            : Promise.resolve(-1),
          tx.studentEnrollment.findMany({
            where: filteredRosterWhere,
            include: {
              student: {
                select: {
                  id: true,
                  preferredDisplayName: true,
                  admissionNumber: true,
                },
              },
            },
            orderBy,
            skip: (opts.page - 1) * opts.pageSize,
            take: opts.pageSize,
          }),
          classroomWhere
            ? tx.digitalClassroom.findMany({
                where: classroomWhere,
                include: {
                  subject: { select: { id: true, name: true, code: true } },
                  classSection: { select: { id: true, name: true } },
                },
                orderBy: [{ title: "asc" }],
              })
            : Promise.resolve([]),
          resolveTeacherScheduleForDates(tx, {
            schoolId: ctx.schoolId,
            employeeId: ctx.employeeId,
            branchIds: [targetKey.branchId],
            primaryBranchId: targetKey.branchId,
            activeAcademicSessionId: targetKey.academicSessionId,
            timezone: ctx.timezone,
            dates: [clock.dateIso],
          }),
        ]);

      const actualFilteredTotal = filteredTotal >= 0 ? filteredTotal : unfilteredTotal;
      const attPctByStudent = await resolveStudentAttendancePercentagesInTx(
        tx,
        ctx,
        rosterRows.map((r) => ({
          studentId: r.studentId,
          branchId: r.branchId,
          academicSessionId: r.academicSessionId,
        })),
        clock.dateIso,
      );

      const classTodayPeriods = (todaySchedule.days[0]?.periods ?? []).filter(
        (p) =>
          p.academicClassId === targetKey.academicClassId &&
          (!targetKey.sectionId || !p.sectionId || p.sectionId === targetKey.sectionId),
      );

      const detail = {
        academicClassId: targetKey.academicClassId,
        className: targetKey.className,
        sectionId: targetKey.sectionId,
        sectionName: targetKey.sectionName,
        branchId: targetKey.branchId,
        branchName: targetKey.branchName,
        academicSessionId: targetKey.academicSessionId,
        academicSessionName: ctx.academicSessionName,
        isClassTeacher: isHomeroom,
        subjects: targetSubjects,
        studentCount: unfilteredTotal,
        filteredStudentCount: actualFilteredTotal,
        rosterPagination: {
          page: opts.page,
          pageSize: opts.pageSize,
          totalCount: actualFilteredTotal,
          totalPages: Math.max(1, Math.ceil(actualFilteredTotal / opts.pageSize)),
          hasMore: opts.page * opts.pageSize < actualFilteredTotal,
        },
        students: rosterRows.map((r) => ({
          studentId: r.studentId,
          enrollmentId: r.id,
          name: r.student.preferredDisplayName,
          admissionNumber: r.student.admissionNumber,
          rollNumber: r.rollNumber,
          className: r.className,
          sectionName: r.sectionName,
          attendancePercentage: attPctByStudent.get(r.studentId) ?? null,
        })),
        digitalClassrooms: classrooms.map((dc) => ({
          id: dc.id,
          title: dc.title,
          subjectId: dc.subjectId,
          subjectName: dc.subject.name,
          sectionId: dc.classSectionId,
          sectionName: dc.classSection?.name ?? null,
        })),
        todayPeriods: classTodayPeriods,
      };

      return {
        isClassTeacher: ctx.isClassTeacher,
        ambiguousSections: [],
        selectedClass: detail,
        classes: [detail],
        summary: summarizeTeacherClasses([detail]),
        context: contextMeta,
      };
    }

    // List summary mode across all authorized classes (no truncation limit!)
    const nonOverlappingKeys = deduplicateEnrollmentKeys(classScopedSubjectKeys);
    const enrollmentCountsGrouped =
      classScopedSubjectKeys.length > 0
        ? await tx.studentEnrollment.groupBy({
            by: ["branchId", "academicSessionId", "className", "sectionName"],
            where: {
              schoolId: ctx.schoolId,
              status: "ACTIVE",
              student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
              OR: nonOverlappingKeys.map(enrollmentWhereForKey),
            },
            _count: { _all: true },
          })
        : [];

    const totalDistinctStudents =
      nonOverlappingKeys.length > 0
        ? await tx.studentEnrollment.count({
            where: {
              schoolId: ctx.schoolId,
              status: "ACTIVE",
              student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
              OR: nonOverlappingKeys.map(enrollmentWhereForKey),
            },
          })
        : 0;

    const subjectIdsAll = [
      ...new Set(ctx.subjectAssignments.map((s) => s.subjectId).filter((v): v is string => Boolean(v))),
    ];
    const [digitalClassrooms, todaySchedule] = await Promise.all([
      classScopedSubjectKeys.length > 0
        ? tx.digitalClassroom.findMany({
            where: {
              schoolId: ctx.schoolId,
              isActive: true,
              ...(ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {}),
              ...(ctx.activeAcademicSessionId
                ? { academicSessionId: ctx.activeAcademicSessionId }
                : {}),
              academicClassId: { in: [...new Set(classScopedSubjectKeys.map((k) => k.academicClassId))] },
              ...(subjectIdsAll.length > 0 ? { subjectId: { in: subjectIdsAll } } : {}),
            },
            include: {
              subject: { select: { id: true, name: true, code: true } },
              classSection: { select: { id: true, name: true } },
            },
          })
        : Promise.resolve([]),
      resolveTeacherScheduleForDates(tx, {
        schoolId: ctx.schoolId,
        employeeId: ctx.employeeId,
        branchIds: opts.branchId ? [opts.branchId] : ctx.branchIds,
        authorizedBranchesForHoliday: ctx.authorizedBranchesForHoliday,
        primaryBranchId: ctx.primaryBranchId,
        activeAcademicSessionId: ctx.activeAcademicSessionId,
        timezone: ctx.timezone,
        dates: [clock.dateIso],
      }),
    ]);

    const todayActivePeriods = todaySchedule.days[0]?.activePeriods ?? [];

    const classes = classScopedSubjectKeys.map((k) => {
      const subjects = dedupeSubjectsForKey(k);
      const isHomeroom = ctx.homeroomScopes.some(
        (h) =>
          h.branchId === k.branchId &&
          h.academicSessionId === k.academicSessionId &&
          h.academicClassId === k.academicClassId &&
          h.sectionId === k.sectionId,
      );
      const studentCount = enrollmentCountsGrouped
        .filter((g) => enrollmentMatchesKey(g, k))
        .reduce((acc, g) => acc + g._count._all, 0);
      const subjectSet = new Set(subjects.map((s) => s.subjectId));
      const scopedClassrooms = digitalClassrooms.filter(
        (dc) =>
          dc.branchId === k.branchId &&
          dc.academicSessionId === k.academicSessionId &&
          dc.academicClassId === k.academicClassId &&
          (!k.sectionId || !dc.classSectionId || dc.classSectionId === k.sectionId) &&
          (isHomeroom || subjectSet.has(dc.subjectId)),
      );
      const periodsForClass = todayActivePeriods.filter(
        (p) =>
          p.branchId === k.branchId &&
          p.academicClassId === k.academicClassId &&
          (!k.sectionId || !p.sectionId || p.sectionId === k.sectionId),
      );
      const nextPeriod =
        periodsForClass.find((p) => p.endMinute > todaySchedule.clock.minutesOfDay) ?? null;

      return {
        academicClassId: k.academicClassId,
        className: k.className,
        sectionId: k.sectionId,
        sectionName: k.sectionName,
        branchId: k.branchId,
        branchName: k.branchName,
        academicSessionId: k.academicSessionId,
        academicSessionName: ctx.academicSessionName,
        isClassTeacher: isHomeroom,
        subjects,
        studentCount,
        students: [] as Array<{
          studentId: string;
          enrollmentId: string;
          name: string;
          admissionNumber: string;
          rollNumber: string | null;
          className: string;
          sectionName: string | null;
          attendancePercentage: number | null;
        }>,
        digitalClassrooms: scopedClassrooms.map((dc) => ({
          id: dc.id,
          title: dc.title,
          subjectId: dc.subjectId,
          subjectName: dc.subject.name,
          sectionId: dc.classSectionId,
          sectionName: dc.classSection?.name ?? null,
        })),
        todayPeriodsCount: periodsForClass.length,
        nextPeriod: nextPeriod
          ? {
              subjectName: nextPeriod.subjectName,
              startTime: nextPeriod.startTime,
              endTime: nextPeriod.endTime,
              roomCode: nextPeriod.roomCode,
            }
          : null,
      };
    });

    const summaryBase = summarizeTeacherClasses(classes);
    return {
      isClassTeacher: ctx.isClassTeacher,
      ambiguousSections: [],
      selectedClass: null,
      classes,
      summary: {
        ...summaryBase,
        totalStudentsCount: totalDistinctStudents,
      },
      context: contextMeta,
    };
  });
}

const studentsFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  classId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function getTeacherScopedStudents(filters?: {
  q?: string | null;
  classId?: string | null;
  sectionId?: string | null;
  subjectId?: string | null;
  branchId?: string | null;
  page?: number | null;
  pageSize?: number | null;
}) {
  const parsed = studentsFilterSchema.safeParse({
    q: filters?.q ?? undefined,
    classId: filters?.classId || undefined,
    sectionId: filters?.sectionId || undefined,
    subjectId: filters?.subjectId || undefined,
    branchId: filters?.branchId || undefined,
    page: filters?.page ?? undefined,
    pageSize: filters?.pageSize ?? undefined,
  });
  if (!parsed.success) {
    throw new WorkspaceError("Invalid student directory filter parameters.", 400, "INVALID_INPUT");
  }
  const opts = parsed.data;

  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const allowedKeys = ctx.allClassKeys.filter((k) => {
      if (opts.branchId && k.branchId !== opts.branchId) return false;
      if (opts.classId && k.academicClassId !== opts.classId) return false;
      if (opts.sectionId && k.sectionId !== opts.sectionId) return false;
      if (opts.subjectId) {
        const teachesSubjectHere = ctx.subjectAssignments.some(
          (s) =>
            s.branchId === k.branchId &&
            s.academicSessionId === k.academicSessionId &&
            s.academicClassId === k.academicClassId &&
            (!k.sectionId || !s.sectionId || s.sectionId === k.sectionId) &&
            s.subjectId === opts.subjectId,
        );
        if (!teachesSubjectHere) return false;
      }
      return true;
    });

    const summaryBase = summarizeTeacherClasses(
      ctx.allClassKeys.map((k) => ({
        ...k,
        isClassTeacher: ctx.homeroomScopes.some(
          (h) => h.academicClassId === k.academicClassId && h.sectionId === k.sectionId,
        ),
        studentCount: 0,
        subjects: ctx.subjectAssignments
          .filter(
            (s) =>
              s.branchId === k.branchId &&
              s.academicClassId === k.academicClassId &&
              (!k.sectionId || !s.sectionId || s.sectionId === k.sectionId) &&
              Boolean(s.subjectId),
          )
          .map((s) => ({ subjectId: s.subjectId! })),
      })),
    );

    const filterClassesMap = new Map<string, { id: string; name: string }>();
    const filterSections: Array<{ id: string; name: string; classId: string; className: string }> =
      [];
    const filterSubjectsMap = new Map<string, { id: string; name: string; code: string }>();
    for (const k of ctx.allClassKeys) {
      if (!filterClassesMap.has(k.academicClassId)) {
        filterClassesMap.set(k.academicClassId, { id: k.academicClassId, name: k.className });
      }
      if (k.sectionId && k.sectionName) {
        if (!filterSections.some((s) => s.id === k.sectionId)) {
          filterSections.push({
            id: k.sectionId,
            name: k.sectionName,
            classId: k.academicClassId,
            className: k.className,
          });
        }
      }
    }
    for (const s of ctx.subjectAssignments) {
      if (s.subjectId && s.subjectName && !filterSubjectsMap.has(s.subjectId)) {
        filterSubjectsMap.set(s.subjectId, {
          id: s.subjectId,
          name: s.subjectName,
          code: s.subjectCode ?? "",
        });
      }
    }

    const filterOptions = {
      classes: [...filterClassesMap.values()],
      sections: filterSections,
      subjects: [...filterSubjectsMap.values()],
      branches: ctx.authorizedBranches,
    };

    const nonOverlappingAll = deduplicateEnrollmentKeys(ctx.allClassKeys);
    const totalDirectoryStudents =
      nonOverlappingAll.length > 0
        ? await tx.studentEnrollment.count({
            where: {
              schoolId: ctx.schoolId,
              status: "ACTIVE",
              student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
              OR: nonOverlappingAll.map(enrollmentWhereForKey),
            },
          })
        : 0;

    if (allowedKeys.length === 0) {
      return {
        students: [],
        pagination: {
          page: opts.page,
          pageSize: opts.pageSize,
          totalCount: 0,
          totalPages: 1,
          hasMore: false,
        },
        summary: {
          totalStudentsCount: totalDirectoryStudents,
          assignedClassesCount: summaryBase.assignedClassesCount,
          assignedSubjectsCount: summaryBase.assignedSubjectsCount,
        },
        filterOptions,
        context: {
          academicSessionId: ctx.activeAcademicSessionId,
          academicSessionName: ctx.academicSessionName,
          availableSessions: ctx.availableSessions,
          branchId: opts.branchId ?? ctx.primaryBranchId,
          branchName: ctx.primaryBranchName,
        },
      };
    }

    const nonOverlappingFiltered = deduplicateEnrollmentKeys(allowedKeys);
    const cleanQ = opts.q?.trim().replace(/\s+/g, " ");
    const where: Prisma.StudentEnrollmentWhereInput = {
      schoolId: ctx.schoolId,
      status: "ACTIVE",
      student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
      OR: nonOverlappingFiltered.map(enrollmentWhereForKey),
      ...(cleanQ
        ? {
            AND: [
              {
                OR: [
                  { student: { preferredDisplayName: { contains: cleanQ, mode: "insensitive" } } },
                  { student: { admissionNumber: { contains: cleanQ, mode: "insensitive" } } },
                  { rollNumber: { contains: cleanQ, mode: "insensitive" } },
                ],
              },
            ],
          }
        : {}),
    };

    const [totalCount, enrollments] = await Promise.all([
      tx.studentEnrollment.count({ where }),
      tx.studentEnrollment.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true } },
          student: {
            select: { id: true, preferredDisplayName: true, admissionNumber: true },
          },
        },
        orderBy: [
          { className: "asc" },
          { sectionName: "asc" },
          { rollNumber: "asc" },
          { student: { preferredDisplayName: "asc" } },
          { id: "asc" },
        ],
        skip: (opts.page - 1) * opts.pageSize,
        take: opts.pageSize,
      }),
    ]);

    const attPctMap = await resolveStudentAttendancePercentagesInTx(
      tx,
      ctx,
      enrollments.map((e) => ({
        studentId: e.studentId,
        branchId: e.branchId,
        academicSessionId: e.academicSessionId,
      })),
      clock.dateIso,
    );

    return {
      students: enrollments.map((e) => ({
        id: e.studentId,
        enrollmentId: e.id,
        name: e.student.preferredDisplayName,
        admissionNumber: e.student.admissionNumber,
        className: e.className,
        sectionName: e.sectionName,
        branchId: e.branchId,
        branchName: e.branch.name,
        rollNumber: e.rollNumber,
        attendancePercentage: attPctMap.get(e.studentId) ?? null,
      })),
      pagination: {
        page: opts.page,
        pageSize: opts.pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / opts.pageSize)),
        hasMore: opts.page * opts.pageSize < totalCount,
      },
      summary: {
        totalStudentsCount: totalDirectoryStudents,
        assignedClassesCount: summaryBase.assignedClassesCount,
        assignedSubjectsCount: summaryBase.assignedSubjectsCount,
      },
      filterOptions,
      context: {
        academicSessionId: ctx.activeAcademicSessionId,
        academicSessionName: ctx.academicSessionName,
        availableSessions: ctx.availableSessions,
        branchId: opts.branchId ?? ctx.primaryBranchId,
        branchName: ctx.primaryBranchName,
      },
    };
  });
}

export async function getTeacherScopedStudentProfile(studentId: string) {
  const idParsed = z.string().uuid().safeParse(studentId);
  if (!idParsed.success) {
    throw new WorkspaceError("Invalid student identifier.", 400, "INVALID_INPUT");
  }
  const cleanId = idParsed.data;

  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

    const enrollment = await tx.studentEnrollment.findFirst({
      where: {
        schoolId: ctx.schoolId,
        studentId: cleanId,
        status: "ACTIVE",
        student: { status: { in: [...ACTIVE_STUDENT_STATUSES] } },
        ...buildAssignedEnrollmentWhere(ctx),
      },
      include: {
        branch: { select: { id: true, name: true } },
        student: {
          select: {
            id: true,
            preferredDisplayName: true,
            admissionNumber: true,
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

    const matchingSubjectsMap = new Map<string, { subjectId: string; subjectName: string; subjectCode: string }>();
    for (const s of ctx.subjectAssignments) {
      if (
        s.branchId === enrollment.branchId &&
        s.academicSessionId === enrollment.academicSessionId &&
        (s.className === enrollment.className || s.classCode === enrollment.className) &&
        (!s.sectionName ||
          enrollment.sectionName === s.sectionName ||
          (Boolean(s.sectionCode) && enrollment.sectionName === s.sectionCode)) &&
        s.subjectId &&
        !matchingSubjectsMap.has(s.subjectId)
      ) {
        matchingSubjectsMap.set(s.subjectId, {
          subjectId: s.subjectId,
          subjectName: s.subjectName!,
          subjectCode: s.subjectCode!,
        });
      }
    }
    const authorizedSubjects = [...matchingSubjectsMap.values()];
    const assignedSubjectIds = authorizedSubjects.map((s) => s.subjectId);

    const isClassTeacherForStudent = ctx.homeroomScopes.some(
      (h) =>
        h.branchId === enrollment.branchId &&
        h.academicSessionId === enrollment.academicSessionId &&
        (h.className === enrollment.className || h.classCode === enrollment.className) &&
        (!h.sectionName ||
          enrollment.sectionName === h.sectionName ||
          (Boolean(h.sectionCode) && enrollment.sectionName === h.sectionCode)),
    );

    const canViewSubmissions = isClassTeacherForStudent || assignedSubjectIds.length > 0;
    const canViewSubjectResults = isClassTeacherForStudent || assignedSubjectIds.length > 0;

    const [
      attendanceGrouped,
      recentAttendanceRows,
      resolvePolicy,
      submissions,
      results,
      remarks,
    ] = await Promise.all([
      tx.studentDailyAttendance.groupBy({
        by: ["status"],
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          academicSessionId: enrollment.academicSessionId,
          attendanceDate: { lte: todayDt },
        },
        _count: { _all: true },
      }),
      tx.studentDailyAttendance.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          academicSessionId: enrollment.academicSessionId,
          attendanceDate: { lte: todayDt },
        },
        orderBy: { attendanceDate: "desc" },
        take: 14,
        select: { attendanceDate: true, status: true, isLate: true, remarks: true },
      }),
      attendancePolicyResolverInTx(
        tx,
        ctx.schoolId,
        "STUDENT",
        todayDt,
        todayDt,
      ),
      canViewSubmissions
        ? tx.assignmentSubmission.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: cleanId,
              assignment: {
                branchId: enrollment.branchId,
                academicSessionId: enrollment.academicSessionId,
                status: { in: ["PUBLISHED", "CLOSED"] },
                ...(!isClassTeacherForStudent ? { subjectId: { in: assignedSubjectIds } } : {}),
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
          })
        : Promise.resolve([]),
      canViewSubjectResults
        ? tx.studentExaminationResult.findMany({
            where: {
              schoolId: ctx.schoolId,
              studentId: cleanId,
              academicSessionId: enrollment.academicSessionId,
              isPublished: true,
              examination: {
                branchId: enrollment.branchId,
                archivedAt: null,
              },
            },
            include: {
              examination: { select: { id: true, name: true, startDate: true } },
              subjectResults: {
                where: isClassTeacherForStudent ? undefined : { subjectId: { in: assignedSubjectIds } },
                include: { subject: { select: { name: true } } },
              },
            },
            orderBy: { examination: { startDate: "desc" } },
            take: 8,
          })
        : Promise.resolve([]),
      tx.studentAssessmentRemark.findMany({
        where: {
          schoolId: ctx.schoolId,
          studentId: cleanId,
          ...(isClassTeacherForStudent
            ? {
                OR: [
                  { status: { in: ["APPROVED", "PUBLISHED"] } },
                  { authoredByEmpId: ctx.employeeId },
                ],
              }
            : {
                status: { in: ["APPROVED", "PUBLISHED"] },
                OR: [
                  { subjectId: null },
                  ...(assignedSubjectIds.length > 0
                    ? [{ subjectId: { in: assignedSubjectIds } }]
                    : []),
                ],
              }),
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ]);

    const policy = resolvePolicy(
      { branchId: enrollment.branchId, academicSessionId: enrollment.academicSessionId },
      todayDt,
    );
    const attSummary = computeAttendanceSummaryFromStatusCounts(
      attendanceGrouped.map((g) => ({ status: g.status, count: g._count._all })),
      policy,
    );

    return {
      student: {
        id: enrollment.student.id,
        name: enrollment.student.preferredDisplayName,
        admissionNumber: enrollment.student.admissionNumber,
        className: enrollment.className,
        sectionName: enrollment.sectionName,
        branchId: enrollment.branch.id,
        branchName: enrollment.branch.name,
        rollNumber: enrollment.rollNumber,
        academicSessionId: enrollment.academicSessionId,
        academicSessionName: enrollment.academicSession.name,
        status: enrollment.student.status,
        authorizedSubjects,
      },
      isClassTeacherForStudent,
      attendanceSummary: {
        presentDays: attSummary.presentDays,
        absentDays: attSummary.absentDays,
        lateDays: attSummary.lateDays,
        halfDays: attSummary.halfDays,
        approvedLeaveDays: attSummary.approvedLeaveDays,
        unmarkedDays: attSummary.unmarkedDays,
        eligibleDays: attSummary.eligibleDays,
        totalMarked: attSummary.totalMarked,
        percentage: attSummary.percentage,
        policyName: attSummary.policyName,
        recentDays: recentAttendanceRows.map((a) => ({
          date: a.attendanceDate.toISOString().slice(0, 10),
          status: a.isLate && a.status === "PRESENT" ? "LATE" : a.status,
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
        obtainedMarks: s.grade?.obtainedMarks != null ? Number(s.grade.obtainedMarks) : null,
        maxMarks: s.assignment.maxMarks != null ? Number(s.assignment.maxMarks) : null,
      })),
      publishedExamPerformance: results
        .filter((r) => isClassTeacherForStudent || r.subjectResults.length > 0)
        .map((r) => ({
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

export async function getTeacherCalendarOverview(monthIsoParam?: string | null) {
  const cleanMonth = monthIsoParam?.trim() || null;
  if (cleanMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
    throw new WorkspaceError("Invalid calendar month requested.", 400, "INVALID_INPUT");
  }

  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const activeMonth = cleanMonth ?? clock.monthIso;
    const [yr, mo] = activeMonth.split("-").map(Number);
    const monthStart = new Date(Date.UTC(yr!, mo! - 1, 1));
    const monthEnd = new Date(Date.UTC(yr!, mo!, 0, 23, 59, 59, 999));
    const monthStartDateOnly = new Date(Date.UTC(yr!, mo! - 1, 1));
    const monthEndDateOnly = new Date(Date.UTC(yr!, mo!, 0));
    const branchWhere = ctx.branchIds ? { OR: [{ branchId: null }, { branchId: { in: ctx.branchIds } }] } : {};
    const sessionWhere = ctx.activeAcademicSessionId
      ? { academicSessionId: ctx.activeAcademicSessionId }
      : {};
    const examBranchWhere = ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {};

    const [holidays, events, examSchedules] = await Promise.all([
      tx.academicHoliday.findMany({
        where: {
          schoolId: ctx.schoolId,
          ...sessionWhere,
          ...branchWhere,
          startDate: { lte: monthEndDateOnly },
          endDate: { gte: monthStartDateOnly },
        },
        include: { branch: { select: { name: true } } },
        orderBy: [{ startDate: "asc" }],
        take: 100,
      }),
      tx.schoolEvent
        .findMany({
          where: {
            schoolId: ctx.schoolId,
            archivedAt: null,
            status: "APPROVED",
            ...branchWhere,
            startAt: { gte: monthStart, lte: monthEnd },
          },
          orderBy: [{ startAt: "asc" }],
          take: 100,
        })
        .catch(() => []),
      ctx.allClassKeys.length > 0
        ? tx.examinationSchedule
            .findMany({
              where: {
                schoolId: ctx.schoolId,
                examDate: { gte: monthStartDateOnly, lte: monthEndDateOnly },
                examination: {
                  archivedAt: null,
                  status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                  ...examBranchWhere,
                  ...sessionWhere,
                },
                OR: ctx.allClassKeys.map((k) => ({
                  academicClassId: k.academicClassId,
                  ...(k.sectionId
                    ? { OR: [{ classSectionId: null }, { classSectionId: k.sectionId }] }
                    : {}),
                })),
              },
              include: {
                examination: { select: { id: true, name: true } },
                academicClass: { select: { name: true } },
                classSection: { select: { name: true } },
                subject: { select: { name: true } },
              },
              orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
              take: 120,
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const items: Array<{
      id: string;
      date: string;
      endDate: string | null;
      type: "HOLIDAY" | "WORKING_OVERRIDE" | "EVENT" | "EXAM";
      title: string;
      meta: string;
      branchName: string | null;
    }> = [];

    const seenKeys = new Set<string>();

    for (const h of holidays) {
      const startIso = h.startDate.toISOString().slice(0, 10);
      const endIso = h.endDate.toISOString().slice(0, 10);
      const dedupeKey = `hol:${h.branchId ?? "school"}:${startIso}:${endIso}:${h.title.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      items.push({
        id: `hol:${h.id}`,
        date: startIso,
        endDate: endIso !== startIso ? endIso : null,
        type: h.isWorkingOverride ? "WORKING_OVERRIDE" : "HOLIDAY",
        title: h.isWorkingOverride ? `Special Working Day: ${h.title}` : h.title,
        meta: [h.holidayType.replace(/_/g, " "), h.branch?.name ?? "All campuses"]
          .filter(Boolean)
          .join(" · "),
        branchName: h.branch?.name ?? null,
      });
    }

    for (const ev of events) {
      const evClock = getLocalClockInTimezone(ctx.timezone, ev.startAt);
      const dedupeKey = `ev:${ev.id}:${evClock.dateIso}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const evBranchName = ev.branchId
        ? (ctx.authorizedBranches.find((b) => b.id === ev.branchId)?.name ?? null)
        : null;
      items.push({
        id: `ev:${ev.id}`,
        date: evClock.dateIso,
        endDate: ev.endAt ? getLocalClockInTimezone(ctx.timezone, ev.endAt).dateIso : null,
        type: "EVENT",
        title: ev.title,
        meta: [ev.category.replace(/_/g, " "), ev.venue, evBranchName ?? "All campuses"]
          .filter(Boolean)
          .join(" · "),
        branchName: evBranchName,
      });
    }

    for (const ex of examSchedules) {
      const exDate = ex.examDate.toISOString().slice(0, 10);
      const clsLabel = [ex.academicClass.name, ex.classSection?.name].filter(Boolean).join(" ");
      const dedupeKey = `ex:${ex.examination.id}:${exDate}:${ex.subject.name}:${clsLabel}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const fmt = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      items.push({
        id: `ex:${ex.id}`,
        date: exDate,
        endDate: null,
        type: "EXAM",
        title: `${ex.subject.name} · ${clsLabel}`,
        meta: `${ex.examination.name} · ${fmt(ex.startMinute)}–${fmt(ex.endMinute)}`,
        branchName: null,
      });
    }

    items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

    return {
      monthIso: activeMonth,
      todayDate: clock.dateIso,
      schoolTimezone: ctx.timezone,
      schoolName: ctx.schoolName,
      branchName: ctx.primaryBranchName,
      academicSessionName: ctx.academicSessionName,
      items,
    };
  });
}

export async function getTeacherAttendanceHistory(filters?: {
  academicClassId?: string | null;
  sectionId?: string | null;
  academicSessionId?: string | null;
  branchId?: string | null;
  submissionState?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
  page?: number | null;
  pageSize?: number | null;
}) {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const classKeys = ctx.allClassKeys.filter(
      (k) =>
        (!filters?.academicClassId || k.academicClassId === filters.academicClassId) &&
        (!filters?.sectionId || k.sectionId === filters.sectionId),
    );
    const page = Math.max(1, Math.floor(filters?.page ?? 1));
    const pageSize = Math.min(100, Math.max(5, Math.floor(filters?.pageSize ?? 30)));
    if (classKeys.length === 0) {
      return {
        sessions: [],
        corrections: [],
        pagination: { page, pageSize, totalCount: 0, totalPages: 1, hasMore: false },
      };
    }

    const isValidIso = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    };
    if (filters?.fromDate && !isValidIso(filters.fromDate)) {
      throw new WorkspaceError("Invalid 'from' date filter.", 400, "INVALID_DATE_RANGE");
    }
    if (filters?.toDate && !isValidIso(filters.toDate)) {
      throw new WorkspaceError("Invalid 'to' date filter.", 400, "INVALID_DATE_RANGE");
    }
    if (filters?.fromDate && filters?.toDate && filters.fromDate > filters.toDate) {
      throw new WorkspaceError(
        "'From' date must not be after 'To' date.",
        400,
        "REVERSED_DATE_RANGE",
      );
    }

    const fromDt = filters?.fromDate ? new Date(`${filters.fromDate}T00:00:00.000Z`) : undefined;
    const toDt = filters?.toDate ? new Date(`${filters.toDate}T00:00:00.000Z`) : undefined;
    const targetSessionId = filters?.academicSessionId || ctx.activeAcademicSessionId;
    const targetBranchFilter = filters?.branchId
      ? ctx.branchIds && !ctx.branchIds.includes(filters.branchId)
        ? []
        : [filters.branchId]
      : ctx.branchIds;
    if (targetBranchFilter && targetBranchFilter.length === 0) {
      throw new WorkspaceError("Branch is outside your authorized scope.", 403, "FORBIDDEN");
    }

    const allowedStates = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "FINALIZED", "LOCKED", "REOPENED"];
    const submissionFilter =
      filters?.submissionState && allowedStates.includes(filters.submissionState)
        ? filters.submissionState
        : undefined;

    const sessionWhere = {
      schoolId: ctx.schoolId,
      ...(targetSessionId ? { academicSessionId: targetSessionId } : {}),
      ...(targetBranchFilter ? { branchId: { in: targetBranchFilter } } : {}),
      ...(submissionFilter ? { submissionState: submissionFilter as never } : {}),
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
    };

    const [totalCount, sessions, corrections] = await Promise.all([
      tx.studentAttendanceSession.count({ where: sessionWhere }),
      tx.studentAttendanceSession.findMany({
        where: sessionWhere,
        include: {
          academicClass: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
        },
        orderBy: [{ attendanceDate: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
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

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        branchId: s.branchId,
        academicSessionId: s.academicSessionId,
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
        targetRecordId: c.targetRecordId,
        attendanceDate: c.attendanceDate.toISOString().slice(0, 10),
        previousStatus: c.previousStatus,
        requestedStatus: c.requestedStatus,
        reason: c.reason,
        status: c.status,
        reviewNotes: c.reviewNotes ?? null,
      })),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  });
}

export async function getTeacherUnifiedTaskCenter() {
  return runTeacherPortalTx(undefined, async (tx, ctx) => {
    const clock = getLocalClockInTimezone(ctx.timezone);
    const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);
    const branchWhere = ctx.branchIds ? { branchId: { in: ctx.branchIds } } : {};
    const sessionWhere = ctx.activeAcademicSessionId
      ? { academicSessionId: ctx.activeAcademicSessionId }
      : {};
    const canAttendance =
      ctx.permissions.has("attendance.view") ||
      ctx.permissions.has("attendance.mark") ||
      ctx.permissions.has("attendance.submit");
    const canReviews =
      ctx.permissions.has("homework.review") ||
      ctx.permissions.has("school.lms.assignments.review") ||
      ctx.permissions.has("school.lms.assignments.grade");
    const canMarks =
      ctx.permissions.has("marks.enter") ||
      ctx.permissions.has("marks.view") ||
      ctx.permissions.has("school.exams.marks.enter") ||
      ctx.permissions.has("school.exams.marks.view");
    const canLessons = ctx.permissions.has("school.lms.lesson_plans.manage");
    const canMeetings = ctx.permissions.has("school.parent_teacher_meetings.view");

    const [
      todayAttendanceSessions,
      pendingSubmissions,
      pendingMarksSubmissions,
      draftLessonPlans,
      pendingMeetings,
      pendingStudentLeaves,
    ] = await Promise.all([
      canAttendance && ctx.allClassKeys.length > 0
        ? tx.studentAttendanceSession.findMany({
            where: {
              schoolId: ctx.schoolId,
              attendanceDate: todayDt,
              recordingMode: "DAILY",
              ...branchWhere,
              ...sessionWhere,
              OR: ctx.allClassKeys.map((k) => ({
                academicClassId: k.academicClassId,
                ...(k.sectionId ? { sectionId: k.sectionId } : {}),
              })),
            },
            select: { academicClassId: true, sectionId: true, submissionState: true },
          })
        : Promise.resolve([]),
      canReviews && ctx.subjectAssignments.length > 0
        ? tx.assignmentSubmission.findMany({
            where: {
              schoolId: ctx.schoolId,
              status: { in: ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED"] },
              OR: ctx.subjectAssignments.map((s) => ({
                ...(s.sectionId && s.sectionName
                  ? { studentEnrollment: { sectionName: s.sectionName } }
                  : {}),
                assignment: {
                  branchId: s.branchId,
                  academicSessionId: s.academicSessionId,
                  academicClassId: s.academicClassId,
                  subjectId: s.subjectId!,
                  status: { in: ["PUBLISHED", "CLOSED"] },
                },
              })),
            },
            include: {
              assignment: {
                select: { id: true, title: true, dueAt: true, subject: { select: { name: true } } },
              },
            },
            take: 80,
          })
        : Promise.resolve([]),
      canMarks && ctx.subjectAssignments.length > 0
        ? tx.marksSubmission.findMany({
            where: {
              schoolId: ctx.schoolId,
              assignedEmployeeId: ctx.employeeId,
              status: { in: ["DRAFT", "CHANGES_REQUESTED", "REOPENED"] },
              examination: {
                archivedAt: null,
                status: { in: ["CONFIGURED", "SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                ...branchWhere,
                ...sessionWhere,
              },
              OR: ctx.subjectAssignments.map((s) => ({
                academicClassId: s.academicClassId,
                subjectId: s.subjectId!,
                ...(s.sectionId ? { classSectionId: s.sectionId } : {}),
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
      canLessons
        ? tx.teacherLessonPlan.findMany({
            where: {
              schoolId: ctx.schoolId,
              employeeId: ctx.employeeId,
              ...branchWhere,
              ...sessionWhere,
              status: { in: ["DRAFT", "CHANGES_REQUESTED"] },
            },
            include: {
              subject: { select: { name: true } },
              academicClass: { select: { name: true } },
            },
            orderBy: { plannedDate: "asc" },
            take: 25,
          })
        : Promise.resolve([]),
      canMeetings
        ? tx.parentTeacherMeetingBooking.findMany({
            where: {
              schoolId: ctx.schoolId,
              status: "PENDING",
              slot: { teacherId: ctx.employeeId, startTime: { gt: new Date() } },
              meeting: { isActive: true, ...branchWhere, ...sessionWhere },
            },
            include: { meeting: { select: { title: true, meetingDate: true } } },
            take: 20,
          })
        : Promise.resolve([]),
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

    for (const k of canAttendance ? ctx.allClassKeys : []) {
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

    const enrollmentWhere = {
      schoolId: ctx.schoolId,
      status: "ACTIVE" as const,
      ...buildAssignedEnrollmentWhere(ctx, true),
    };

    const [totalStudentsCount, enrollments, todaySessions, pendingLeaves, examinations, remarks, promotions] =
      await Promise.all([
        tx.studentEnrollment.count({ where: enrollmentWhere }),
        tx.studentEnrollment.findMany({
          where: enrollmentWhere,
          include: {
            student: { select: { id: true, preferredDisplayName: true, admissionNumber: true } },
          },
          orderBy: [{ rollNumber: "asc" }, { student: { preferredDisplayName: "asc" } }],
          take: 1000,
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
            student: {
              select: {
                id: true,
                preferredDisplayName: true,
                admissionNumber: true,
                enrollments: {
                  where: { status: "ACTIVE" },
                  select: { className: true, sectionName: true },
                  take: 1,
                },
              },
            },
            leaveType: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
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
          take: 25,
        }),
        tx.studentAssessmentRemark.findMany({
          where: {
            schoolId: ctx.schoolId,
            authoredByEmpId: ctx.employeeId,
            remarkRole: "CLASS_TEACHER",
          },
          orderBy: { updatedAt: "desc" },
          take: 1000,
        }),
        tx.promotionRecommendation.findMany({
          where: {
            schoolId: ctx.schoolId,
            ...(ctx.activeAcademicSessionId
              ? { fromSessionId: ctx.activeAcademicSessionId }
              : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 1000,
        }),
      ]);

    const todaySessionIds = todaySessions.map((s) => s.id);
    const todayRows =
      todaySessionIds.length > 0
        ? await tx.studentDailyAttendance.findMany({
            where: { schoolId: ctx.schoolId, sessionId: { in: todaySessionIds } },
            select: { sessionId: true, status: true },
          })
        : [];
    const breakdownBySession = new Map<
      string,
      {
        presentCount: number;
        absentCount: number;
        lateCount: number;
        halfDayCount: number;
        approvedLeaveCount: number;
        unmarkedCount: number;
      }
    >();
    for (const sId of todaySessionIds) {
      breakdownBySession.set(sId, {
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        halfDayCount: 0,
        approvedLeaveCount: 0,
        unmarkedCount: 0,
      });
    }
    for (const row of todayRows) {
      const b = breakdownBySession.get(row.sessionId);
      if (!b) continue;
      if (row.status === "PRESENT") b.presentCount += 1;
      else if (row.status === "ABSENT") b.absentCount += 1;
      else if (row.status === "LATE") b.lateCount += 1;
      else if (row.status === "HALF_DAY") b.halfDayCount += 1;
      else if (row.status === "APPROVED_LEAVE") b.approvedLeaveCount += 1;
      else if (row.status === "NOT_MARKED") b.unmarkedCount += 1;
    }

    const studentIds = new Set(enrollments.map((e) => e.studentId));
    const scopedRemarks = remarks.filter((r) => studentIds.has(r.studentId));

    return {
      totalStudentsCount,
      todayDate: clock.dateIso,
      homeroomSections: ctx.homeroomScopes.map((h) => {
        const sess =
          todaySessions.find(
            (s) => s.academicClassId === h.academicClassId && (s.sectionId ?? null) === h.sectionId,
          ) ?? null;
        return {
          academicClassId: h.academicClassId,
          className: h.className,
          sectionId: h.sectionId,
          sectionName: h.sectionName,
          branchId: h.branchId,
          academicSessionId: h.academicSessionId,
          todaySession: sess
            ? {
                ...sess,
                breakdown: breakdownBySession.get(sess.id) ?? null,
              }
            : null,
        };
      }),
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
          scopedRemarks.find((r) => r.studentId === e.studentId)?.remarkText ?? null,
        promotionStatus:
          promotions.find((p) => p.studentId === e.studentId)?.status ?? null,
      })),
      pendingLeaveRequests: pendingLeaves.map((l) => {
        const enr = l.student?.enrollments?.[0];
        return {
          id: l.id,
          studentId: l.studentId,
          studentName: l.student?.preferredDisplayName ?? "Student",
          admissionNumber: l.student?.admissionNumber ?? null,
          className: enr?.className ?? null,
          sectionName: enr?.sectionName ?? null,
          leaveType: l.leaveType.name,
          startDate: l.startDate.toISOString().slice(0, 10),
          endDate: l.endDate.toISOString().slice(0, 10),
          calculatedDays: l.calculatedDaysHundredths / 100,
          reason: l.generalReason,
          status: l.status,
          currentStep: l.currentStep,
          totalSteps: l.totalSteps,
          submittedAt: l.createdAt.toISOString(),
        };
      }),
      examinations: examinations.map((ex) => ({
        id: ex.id,
        name: ex.name,
        status: ex.status,
        startDate: ex.startDate.toISOString().slice(0, 10),
      })),
      remarks: scopedRemarks.map((r) => ({
        id: r.id,
        studentId: r.studentId,
        examinationId: r.examinationId,
        remarkText: r.remarkText,
        status: r.status,
        updatedAt: r.updatedAt.toISOString(),
      })),
      remarksCount: scopedRemarks.length,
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
      select: { id: true, academicSessionId: true },
    });
    if (!enrolled) {
      throw new WorkspaceError("Student is outside your homeroom class.", 403, "FORBIDDEN");
    }
    const exam = await tx.examination.findFirst({
      where: {
        schoolId: ctx.schoolId,
        id: input.examinationId,
        archivedAt: null,
        academicSessionId: enrolled.academicSessionId,
      },
      select: { id: true },
    });
    if (!exam) {
      throw new WorkspaceError("Examination not found for this student's session.", 404, "EXAMINATION_NOT_FOUND");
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
