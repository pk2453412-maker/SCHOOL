import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  actor: {
    userId: "user-t1",
    schoolId: "sch-1",
    membershipId: "mem-t1",
  } as { userId: string; schoolId: string | null; membershipId: string | null } | null,
  workspace: {
    status: "READY",
    context: {
      roleKeys: ["TEACHER", "CLASS_TEACHER"],
      branchScopeMode: "SINGLE_BRANCH",
      branchId: "br-1",
      hasSchoolWideAccess: false,
      authorizedBranchIds: ["br-1"],
      academicSessionId: "as-1",
      timezone: "Asia/Kolkata",
    },
    branding: { schoolName: "Sunrise Public School" },
    currentBranch: { id: "br-1", name: "Main Branch" },
    currentSession: {
      id: "as-1",
      name: "2026-2027",
      status: "ACTIVE",
      isCurrent: true,
      isLocked: false,
      isArchived: false,
    },
    availableSessions: [
      {
        id: "as-1",
        name: "2026-2027",
        status: "ACTIVE",
        isCurrent: true,
        isLocked: false,
        isArchived: false,
      },
    ],
    authorizedBranches: [{ id: "br-1", name: "Main Branch", code: "MAIN" }],
    canSwitchBranch: false,
  } as Record<string, unknown>,
  roleKeys: ["TEACHER", "CLASS_TEACHER"] as string[],
  permissions: ["attendance.mark", "homework.manage", "marks.entry"] as string[],
  tx: {} as Record<string, unknown>,
  policyConfig: {
    presentWeightForLateHundredths: 100,
    halfDayWeightHundredths: 50,
    countApprovedLeaveAsPresent: true,
    countExcusedAsPresent: true,
    policyName: "School Standard Policy",
  },
}));

vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({}),
}));

vi.mock("../../packages/database/src/client", () => ({
  getPrismaClient: () => ({}),
}));

vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: async (
    _client: unknown,
    _meta: unknown,
    cb: (tx: Record<string, unknown>) => Promise<unknown>,
  ) => cb(state.tx),
}));

vi.mock("../../packages/database/src/tenant", () => ({
  withTenantTransaction: async (
    _client: unknown,
    _meta: unknown,
    cb: (tx: Record<string, unknown>) => Promise<unknown>,
  ) => cb(state.tx),
}));

vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => state.actor,
}));

vi.mock("@/server/workspace/workspace.service", async () => {
  class WorkspaceError extends Error {
    status: number;
    code: string;
    constructor(message: string, status = 400, code = "WORKSPACE_ERROR") {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return {
    WorkspaceError,
    resolveSchoolWorkspaceContext: async () => state.workspace,
  };
});

vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({
    roleKeys: state.roleKeys,
    grants: state.permissions.map((p) => ({ permissionKey: p })),
    scopedGrants: [],
  }),
}));

vi.mock("../../packages/permissions/src/server/index", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({
    roleKeys: state.roleKeys,
    grants: state.permissions.map((p) => ({ permissionKey: p })),
    scopedGrants: [],
  }),
}));

vi.mock("../../packages/permissions/src/server/authorization.service", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({
    roleKeys: state.roleKeys,
    grants: state.permissions.map((p) => ({ permissionKey: p })),
    scopedGrants: [],
  }),
}));

vi.mock("@/server/attendance/attendance-auth", () => ({
  attendancePolicyResolverInTx: async () => () => state.policyConfig,
}));

import {
  getTeacherAssignedClassesOverview,
  getTeacherCalendarOverview,
  getTeacherScheduleOverview,
  getTeacherScopedStudentProfile,
  getTeacherScopedStudents,
} from "@/server/workspace/teacher-portal.service";
import { resolveTeacherScheduleForDates } from "@/server/workspace/teacher-schedule-core";

function createDefaultMockTx(overrides?: Partial<Record<string, unknown>>) {
  const base = {
    employeeAccountLink: {
      findFirst: vi.fn(async () => ({
        employeeId: "emp-1",
        employee: {
          id: "emp-1",
          employeeCode: "EMP-T1",
          displayName: "Kavita Rao",
          currentDesignation: { name: "Senior Teacher" },
          currentDepartment: { name: "Mathematics" },
        },
      })),
    },
    school: {
      findFirstOrThrow: vi.fn(async () => ({ defaultTimezone: "Asia/Kolkata" })),
    },
    teacherAcademicAssignment: {
      findMany: vi.fn(async () => [
        {
          id: "ta-1",
          branchId: "br-1",
          academicSessionId: "as-1",
          academicClassId: "11111111-1111-4111-8111-111111111101",
          sectionId: "22222222-2222-4222-8222-222222222201",
          subjectId: "33333333-3333-4333-8333-333333333301",
          academicClass: { id: "11111111-1111-4111-8111-111111111101", name: "Grade 8", code: "CLS-8" },
          section: { id: "22222222-2222-4222-8222-222222222201", name: "A", code: "A" },
          subject: { id: "33333333-3333-4333-8333-333333333301", name: "Mathematics", code: "MATH" },
        },
        {
          id: "ta-2",
          branchId: "br-1",
          academicSessionId: "as-1",
          academicClassId: "11111111-1111-4111-8111-111111111101",
          sectionId: "22222222-2222-4222-8222-222222222201",
          subjectId: "33333333-3333-4333-8333-333333333302",
          academicClass: { id: "11111111-1111-4111-8111-111111111101", name: "Grade 8", code: "CLS-8" },
          section: { id: "22222222-2222-4222-8222-222222222201", name: "A", code: "A" },
          subject: { id: "33333333-3333-4333-8333-333333333302", name: "Science", code: "SCI" },
        },
        {
          id: "ta-3",
          branchId: "br-1",
          academicSessionId: "as-1",
          academicClassId: "11111111-1111-4111-8111-111111111101",
          sectionId: "22222222-2222-4222-8222-222222222202",
          subjectId: "33333333-3333-4333-8333-333333333301",
          academicClass: { id: "11111111-1111-4111-8111-111111111101", name: "Grade 8", code: "CLS-8" },
          section: { id: "22222222-2222-4222-8222-222222222202", name: "B", code: "B" },
          subject: { id: "33333333-3333-4333-8333-333333333301", name: "Mathematics", code: "MATH" },
        },
      ]),
    },
    classTeacherAssignment: {
      findMany: vi.fn(async () => [
        {
          branchId: "br-1",
          academicSessionId: "as-1",
          sectionId: "22222222-2222-4222-8222-222222222201",
          section: {
            name: "A",
            code: "A",
            academicClassId: "11111111-1111-4111-8111-111111111101",
            academicClass: { id: "11111111-1111-4111-8111-111111111101", name: "Grade 8", code: "CLS-8" },
          },
        },
      ]),
    },
    classSection: {
      findMany: vi.fn(async () => []),
    },
    studentEnrollment: {
      count: vi.fn(async () => 78),
      groupBy: vi.fn(async () => [
        { className: "Grade 8", sectionName: "A", branchId: "br-1", academicSessionId: "as-1", _count: { _all: 40 } },
        { className: "Grade 8", sectionName: "B", branchId: "br-1", academicSessionId: "as-1", _count: { _all: 38 } },
      ]),
      findMany: vi.fn(async () => [
        {
          id: "enr-1",
          studentId: "44444444-4444-4444-8444-444444444401",
          branchId: "br-1",
          academicSessionId: "as-1",
          className: "Grade 8",
          sectionName: "B",
          rollNumber: "02",
          student: { id: "44444444-4444-4444-8444-444444444401", preferredDisplayName: "Riya Verma", admissionNumber: "ADM-8B-02" },
        },
      ]),
      findFirst: vi.fn(async () => null),
    },
    studentDailyAttendance: {
      groupBy: vi.fn(async () => [
        { studentId: "44444444-4444-4444-8444-444444444401", status: "PRESENT", _count: { _all: 18 } },
        { studentId: "44444444-4444-4444-8444-444444444401", status: "APPROVED_LEAVE", _count: { _all: 2 } },
      ]),
      findMany: vi.fn(async () => []),
    },
    digitalClassroom: {
      findMany: vi.fn(async () => []),
    },
    timetable: { findMany: vi.fn(async () => []) },
    timetableEntry: { findMany: vi.fn(async () => []) },
    timetableOverride: { findMany: vi.fn(async () => []) },
    periodSlot: { findMany: vi.fn(async () => []) },
    timetablePeriodSlot: { findMany: vi.fn(async () => []) },
    substituteTeacherAssignment: { findMany: vi.fn(async () => []) },
    academicHoliday: { findMany: vi.fn(async () => []) },
    workingDayConfig: { findMany: vi.fn(async () => []) },
    examinationSchedule: { findMany: vi.fn(async () => []) },
    schoolEvent: { findMany: vi.fn(async () => []) },
    assignmentSubmission: { findMany: vi.fn(async () => []) },
    studentExaminationResult: { findMany: vi.fn(async () => []) },
    studentAssessmentRemark: { findMany: vi.fn(async () => []) },
  };
  return { ...base, ...overrides };
}

describe("Teacher Portal Phase 2 server services & security", () => {
  beforeEach(() => {
    state.actor = { userId: "user-t1", schoolId: "sch-1", membershipId: "mem-t1" };
    state.roleKeys = ["TEACHER", "CLASS_TEACHER"];
    state.tx = createDefaultMockTx();
  });

  it("groups Grade 8 A Math & Science into one class card without double-counting and separates Grade 8 B", async () => {
    const res = await getTeacherAssignedClassesOverview();
    expect(res.classes).toHaveLength(2);
    expect(res.classes[0]!.sectionName).toBe("A");
    expect(res.classes[0]!.subjects).toHaveLength(2);
    expect(res.classes[0]!.studentCount).toBe(40);
    expect(res.classes[0]!.isClassTeacher).toBe(true);

    expect(res.classes[1]!.sectionName).toBe("B");
    expect(res.classes[1]!.subjects).toHaveLength(1);
    expect(res.classes[1]!.studentCount).toBe(38);
    expect(res.classes[1]!.isClassTeacher).toBe(false);

    expect(res.summary).toEqual({
      assignedClassesCount: 2,
      totalStudentsCount: 78,
      assignedSubjectsCount: 2,
      homeroomClassesCount: 1,
    });
  });

  it("resolves exact section detail for Grade 8 B, handles ambiguous sections, and rejects unassigned class with 403", async () => {
    const secB = await getTeacherAssignedClassesOverview({
      classId: "11111111-1111-4111-8111-111111111101",
      sectionId: "22222222-2222-4222-8222-222222222202",
    });
    expect(secB.selectedClass?.sectionName).toBe("B");
    expect(secB.selectedClass?.students[0]?.name).toBe("Riya Verma");
    expect(secB.ambiguousSections).toEqual([]);

    const ambiguous = await getTeacherAssignedClassesOverview({
      classId: "11111111-1111-4111-8111-111111111101",
    });
    expect(ambiguous.selectedClass).toBeNull();
    expect(ambiguous.ambiguousSections).toHaveLength(2);

    await expect(
      getTeacherAssignedClassesOverview({
        classId: "99999999-9999-4999-8999-999999999999",
      }),
    ).rejects.toMatchObject({ status: 403, code: "CLASS_NOT_ASSIGNED" });
  });

  it("paginates large-school (>600 students) directories cleanly using DB count instead of capped slices", async () => {
    state.tx = createDefaultMockTx({
      studentEnrollment: {
        count: vi.fn(async () => 650),
        groupBy: vi.fn(async () => []),
        findMany: vi.fn(async (args: { skip: number; take: number; where: unknown }) => {
          expect(args.skip).toBe(25);
          expect(args.take).toBe(25);
          return [
            {
              id: "enr-26",
              studentId: "44444444-4444-4444-8444-444444444426",
              branchId: "br-1",
              academicSessionId: "as-1",
              className: "Grade 8",
              sectionName: "A",
              rollNumber: "26",
              branch: { name: "Main Branch" },
              student: { id: "44444444-4444-4444-8444-444444444426", preferredDisplayName: "Student 26", admissionNumber: "ADM-026" },
            },
          ];
        }),
      },
    });

    const res = await getTeacherScopedStudents({ q: "26", page: 2, pageSize: 25 });
    expect(res.pagination.totalCount).toBe(650);
    expect(res.pagination.totalPages).toBe(26);
    expect(res.pagination.hasMore).toBe(true);
    expect(res.students[0]!.rollNumber).toBe("26");
    expect(res.students[0]!.attendancePercentage).toBeNull();
  });

  it("enforces subject-teacher isolation even when assignedSubjectIds is empty and filters out draft remarks", async () => {
    const hwSpy = vi.fn(async () => []);
    const examSpy = vi.fn(async () => []);
    const remarkSpy = vi.fn(async () => []);

    // Homeroom teacher on Section A, subject teacher with NO matching subject on Section B? Or pure Class Teacher?
    // Test a non-homeroom teacher whose Section B subject assignment was removed from that subject list:
    state.roleKeys = ["SUBJECT_TEACHER"];
    state.tx = createDefaultMockTx({
      classTeacherAssignment: { findMany: vi.fn(async () => []) },
      teacherAcademicAssignment: {
        findMany: vi.fn(async () => [
          {
            id: "ta-other",
            branchId: "br-1",
            academicSessionId: "as-1",
            academicClassId: "11111111-1111-4111-8111-111111111109",
            sectionId: "22222222-2222-4222-8222-222222222209",
            subjectId: "33333333-3333-4333-8333-333333333309",
            academicClass: { id: "11111111-1111-4111-8111-111111111109", name: "Grade 9", code: "CLS-9" },
            section: { id: "22222222-2222-4222-8222-222222222209", name: "A", code: "A" },
            subject: { id: "33333333-3333-4333-8333-333333333309", name: "History", code: "HIST" },
          },
        ]),
      },
      studentEnrollment: {
        findFirst: vi.fn(async () => ({
          id: "enr-secA",
          studentId: "44444444-4444-4444-8444-444444444401",
          branchId: "br-1",
          academicSessionId: "as-1",
          className: "Grade 8",
          sectionName: "A",
          rollNumber: "01",
          branch: { id: "br-1", name: "Main Branch" },
          academicSession: { name: "2026-2027" },
          student: { id: "44444444-4444-4444-8444-444444444401", preferredDisplayName: "Aarav", admissionNumber: "ADM-1", status: "ACTIVE" },
        })),
      },
      assignmentSubmission: { findMany: hwSpy },
      studentExaminationResult: { findMany: examSpy },
      studentAssessmentRemark: { findMany: remarkSpy },
    });

    const profile = await getTeacherScopedStudentProfile("44444444-4444-4444-8444-444444444401");
    expect(profile.isClassTeacherForStudent).toBe(false);
    expect(profile.student.authorizedSubjects).toEqual([]);
    // CRITICAL SECURITY ASSERTION: when assignedSubjectIds is empty & not class teacher,
    // submission & exam result queries MUST NOT run with an unrestricted {} filter!
    expect(hwSpy).not.toHaveBeenCalled();
    expect(examSpy).not.toHaveBeenCalled();
    expect(remarkSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ["APPROVED", "PUBLISHED"] },
        }),
      }),
    );
  });

  it("rejects non-teacher (student/parent) roles and invalid calendar dates with explicit HTTP codes", async () => {
    await expect(getTeacherScheduleOverview("2026-02-30")).rejects.toMatchObject({
      status: 400,
      code: "INVALID_DATE",
    });
    await expect(getTeacherCalendarOverview("2026-13")).rejects.toMatchObject({
      status: 400,
      code: "INVALID_INPUT",
    });

    state.roleKeys = ["STUDENT"];
    await expect(getTeacherAssignedClassesOverview()).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("reconciles substitute assignments, branch holidays, working-day overrides, and break slots", async () => {
    const mockSchedTx = createDefaultMockTx({
      timetable: {
        findMany: vi.fn(async () => [
          {
            id: "tt-1",
            branchId: "br-1",
            shiftId: "sh-1",
            publishedVersionId: "ver-1",
            effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
            effectiveTo: new Date("2027-03-31T00:00:00.000Z"),
          },
        ]),
      },
      timetableEntry: {
        findMany: vi.fn(async () => [
          {
            id: "ent-1",
            timetableId: "tt-1",
            versionId: "ver-1",
            branchId: "br-1",
            effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
            effectiveTo: new Date("2027-03-31T00:00:00.000Z"),
            weekday: 0, // Sunday working override!
            periodSlotId: "slot-1",
            academicClassId: "c-8",
            sectionId: "sec-a",
            subjectId: "math",
            teacherEmployeeId: "emp-1",
            startTime: "09:00",
            endTime: "09:45",
            startMinute: 540,
            endMinute: 585,
            academicClass: { id: "c-8", name: "Grade 8", status: "ACTIVE", archivedAt: null },
            section: { id: "sec-a", name: "A", status: "ACTIVE" },
            subject: { id: "math", name: "Mathematics", code: "MATH" },
            classroom: { code: "204", name: "Room 204" },
            periodSlot: { id: "slot-1", periodOrder: 1, label: "Period 1", startTime: "09:00", endTime: "09:45", startMinute: 540, endMinute: 585 },
          },
        ]),
      },
      periodSlot: {
        findMany: vi.fn(async () => [
          { id: "slot-1", shiftId: "sh-1", template: { branchId: "br-1" }, periodOrder: 1, slotType: "TEACHING", isSchedulableTeaching: true, label: "Period 1", startTime: "09:00", endTime: "09:45", startMinute: 540, endMinute: 585 },
          { id: "slot-lunch", shiftId: "sh-1", template: { branchId: "br-1" }, periodOrder: 2, slotType: "LUNCH", isSchedulableTeaching: false, label: "Lunch Break", startTime: "12:00", endTime: "12:30", startMinute: 720, endMinute: 750 },
          { id: "slot-3", shiftId: "sh-1", template: { branchId: "br-1" }, periodOrder: 3, slotType: "TEACHING", isSchedulableTeaching: true, label: "Period 3", startTime: "12:30", endTime: "13:15", startMinute: 750, endMinute: 795 },
        ]),
      },
      timetablePeriodSlot: {
        findMany: vi.fn(async () => [
          { id: "slot-1", shiftId: "sh-1", periodOrder: 1, slotType: "TEACHING", label: "Period 1", startTime: "09:00", endTime: "09:45", startMinute: 540, endMinute: 585 },
          { id: "slot-lunch", shiftId: "sh-1", periodOrder: 2, slotType: "LUNCH", label: "Lunch Break", startTime: "12:00", endTime: "12:30", startMinute: 720, endMinute: 750 },
          { id: "slot-3", shiftId: "sh-1", periodOrder: 3, slotType: "TEACHING", label: "Period 3", startTime: "12:30", endTime: "13:15", startMinute: 750, endMinute: 795 },
        ]),
      },
      workingDayConfig: {
        findMany: vi.fn(async () => [
          { branchId: "br-1", weekday: 0, isWorkingDay: false },
          { branchId: "br-1", weekday: 1, isWorkingDay: true },
        ]),
      },
      academicHoliday: {
        findMany: vi.fn(async () => [
          {
            title: "Special Foundation Working Sunday",
            branchId: "br-1",
            startDate: new Date("2026-12-27T00:00:00.000Z"),
            endDate: new Date("2026-12-27T00:00:00.000Z"),
            isWorkingOverride: true,
          },
        ]),
      },
      substituteTeacherAssignment: {
        findMany: vi.fn(async (args: { where: { substituteTeacherEmployeeId?: unknown; absentTeacherEmployeeId?: string } }) => {
          // Suppose Teacher A is reassigned away on ent-1 AND acts as substitute on sub-1 at Period 3
          if (typeof args.where.substituteTeacherEmployeeId === "string") {
            return [
              {
                id: "sub-assign-1",
                branchId: "br-1",
                baseEntryId: "ent-sub",
                substituteDate: new Date("2026-12-27T00:00:00.000Z"),
                startTime: "12:30",
                endTime: "13:15",
                startMinute: 750,
                endMinute: 795,
                unavailabilityReason: "Faculty workshop",
                subjectId: "sci",
                subject: { id: "sci", name: "Science", code: "SCI" },
                override: {
                  overrideType: "SUBSTITUTE",
                  newStartTime: null,
                  newEndTime: null,
                  newStartMinute: null,
                  newEndMinute: null,
                  newClassroom: { code: "LAB-2", name: "Science Lab" },
                },
                baseEntry: {
                  id: "ent-sub",
                  versionId: "ver-1",
                  periodSlotId: "slot-3",
                  academicClassId: "c-8",
                  sectionId: "sec-b",
                  startTime: "12:30",
                  endTime: "13:15",
                  startMinute: 750,
                  endMinute: 795,
                  academicClass: { id: "c-8", name: "Grade 8", status: "ACTIVE", archivedAt: null },
                  section: { id: "sec-b", name: "B", status: "ACTIVE" },
                  classroom: { code: "101", name: "Room 101" },
                  periodSlot: { periodOrder: 3, label: "Period 3" },
                },
              },
            ];
          }
          if (args.where.absentTeacherEmployeeId) {
            return [
              {
                id: "reassigned-1",
                baseEntryId: "ent-1",
                substituteDate: new Date("2026-12-27T00:00:00.000Z"),
                unavailabilityReason: "Medical leave",
                substituteTeacher: { id: "emp-2", displayName: "Meera Nair" },
              },
            ];
          }
          return [];
        }),
      },
    });

    const sched = await resolveTeacherScheduleForDates(mockSchedTx as never, {
      schoolId: "sch-1",
      employeeId: "emp-1",
      branchIds: ["br-1"],
      primaryBranchId: "br-1",
      activeAcademicSessionId: "as-1",
      timezone: "Asia/Kolkata",
      dates: ["2026-12-27"],
    });

    const sunday = sched.days[0]!;
    expect(sunday.isHoliday).toBe(false);
    expect(sunday.isWorkingOverride).toBe(true);
    expect(sunday.periods).toHaveLength(2);
    // Period 1 was reassigned away -> marked REASSIGNED and excluded from activePeriods!
    expect(sunday.periods[0]!.kind).toBe("REASSIGNED");
    expect(sunday.periods[0]!.substituteTeacherName).toBe("Meera Nair");
    expect(sunday.activePeriods).toHaveLength(1);
    expect(sunday.activePeriods[0]!.kind).toBe("SUBSTITUTE");
    expect(sunday.activePeriods[0]!.roomCode).toBe("LAB-2");
    // Lunch break is separated into breakSlots and NOT counted as free teaching period
    expect(sunday.breakSlots).toHaveLength(1);
    expect(sunday.freePeriods).toHaveLength(1);
    expect(sunday.freePeriods[0]!.label).toBe("Period 1");
  });
});
