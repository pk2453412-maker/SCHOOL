import { beforeEach, describe, expect, it, vi } from "vitest";

const day = new Date("2026-12-28T00:00:00Z");
const effective = { effectiveFrom: day, effectiveTo: day, weekday: 1, versionId: "ver-1" };

const state = vi.hoisted(() => ({
  actor: {
    userId: "user-t1",
    schoolId: "sch-1",
    membershipId: "mem-t1",
  } as { userId: string; schoolId: string; membershipId: string } | null,
  workspace: {
    status: "READY",
    context: {
      schoolId: "sch-1",
      userId: "user-t1",
      membershipId: "mem-t1",
      roleKeys: ["TEACHER"],
      permissions: ["attendance.mark", "school.exams.view", "marks.enter", "homework.review"],
      scopedPermissions: [],
      enabledFeatures: ["attendance", "homework", "examinations"],
      branchScopeMode: "SINGLE_BRANCH",
      branchId: "br-1",
      authorizedBranchIds: ["br-1"],
      hasSchoolWideAccess: false,
      academicSessionId: "as-1",
      timezone: "UTC",
    },
    authorizedBranches: [{ id: "br-1", name: "Main Campus" }],
    branding: { schoolName: "Sunrise Public School", logoUrl: null },
  },
  empLink: { employeeId: "emp-1", employee: { displayName: "Kavita Rao" } } as {
    employeeId: string;
    employee: { displayName: string };
  } | null,
  teachingAssignments: [] as Array<Record<string, unknown>>,
  classTeacherAssigns: [] as Array<Record<string, unknown>>,
  directSections: [] as Array<Record<string, unknown>>,
  publishedTimetables: [] as Array<Record<string, unknown>>,
  regularPeriods: [] as Array<Record<string, unknown>>,
  todayOverrides: [] as Array<Record<string, unknown>>,
  substitutePeriods: [] as Array<Record<string, unknown>>,
  absentSubstitutes: [] as Array<Record<string, unknown>>,
  todayHolidays: [] as Array<Record<string, unknown>>,
  workingDays: [] as Array<Record<string, unknown>>,
  subClassrooms: [] as Array<{ id: string; code: string }>,
  attendanceCount: 0,
  reviewsCount: 0,
  marksCount: 0,
  meetingsCount: 0,
  upcomingExams: [] as Array<Record<string, unknown>>,
  announcements: [] as Array<Record<string, unknown>>,
  throwInSection: null as string | null,
  lastCapturedQueries: {} as Record<string, unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/lms/assignments", () => ({ isStudentInAssignmentAudience: vi.fn(() => true) }));
vi.mock("@/server/workspace/student-portal.service", () => ({}));
vi.mock("@/server/workspace/parent-portal.service", () => ({}));
vi.mock("@/server/workspace/parent-notices", () => ({ schoolNoticesForChild: vi.fn() }));
vi.mock("@arclivo/operations/transport", () => ({ classifyVehicleLocationStatus: vi.fn() }));
vi.mock("@arclivo/library", () => ({ canRenewLoan: vi.fn() }));
vi.mock("@/server/lms/lms-operations.service", () => ({ getLmsAnalyticsAndProgress: vi.fn(), getLmsOverviewSummary: vi.fn() }));
vi.mock("@/server/lms/lms-auth", () => ({ saveLmsPrivateFile: vi.fn() }));
vi.mock("@/server/attendance/attendance-employee.service", () => ({ listEmployeeAttendanceRegister: vi.fn() }));
vi.mock("@/server/attendance/leave.service", () => ({ getAttendanceAndLeaveReportSummary: vi.fn() }));
vi.mock("@/server/academics/academics-timetable.service", () => ({ getDailyTimetableSchedule: vi.fn(), listTimetables: vi.fn() }));
vi.mock("@/server/academics/academics-faculty-calendar.service", () => ({ getTeacherWorkloadSummary: vi.fn(), listAcademicCalendar: vi.fn(), listTeacherAssignments: vi.fn() }));
vi.mock("@/server/academics/academics-structure.service", () => ({ listAcademicClasses: vi.fn(), listClassSections: vi.fn(), listFacilityAndTimingConfig: vi.fn(), listSubjectsAndGroups: vi.fn() }));
vi.mock("@/server/communication/inbox-announcements.service", () => ({ listSchoolAnnouncements: vi.fn() }));
vi.mock("@/server/dashboard/dashboard.service", () => ({ getAuthorizedDashboardPayload: vi.fn() }));
vi.mock("@/server/examinations/exams-setup-schedule.service", () => ({ listExaminations: vi.fn() }));
vi.mock("@/server/finance/fees.service", () => ({ getFinanceDashboardSummary: vi.fn(), getStudentFinancialLedger: vi.fn() }));
vi.mock("@/server/students/student-core.service", () => ({ listSchoolStudents: vi.fn() }));
vi.mock("@/server/operations/transport-dashboard-enricher", () => ({ countAvailableTransportDrivers: vi.fn(), loadExtendedTransportDashboardExtras: vi.fn(), loadLatestVehicleLocationEvents: vi.fn(), loadTransportAllocationMetrics: vi.fn() }));
vi.mock("@/server/examinations/marks-results.service", () => ({ listVerifiedGuardianStudentResults: vi.fn() }));
vi.mock("@/server/payroll/payroll.service", () => ({ listOwnEmployeePayslips: vi.fn() }));
vi.mock("@/server/workspace/self-service.service", () => ({ getOwnEmployeeAttendance: vi.fn(), getOwnEmployeeLeaveOverview: vi.fn(), getSelfServiceHome: vi.fn() }));
vi.mock("@/server/workspace/personal-profile.service", () => ({ getOwnEmployeeProfile: vi.fn() }));
vi.mock("@/server/workspace/employee-self-service.service", () => ({ listOwnEmployeeTasks: vi.fn() }));
vi.mock("@/server/workspace/parent-meetings.service", () => ({ getParentTeacherMeetingOverview: vi.fn() }));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActorWithSession: vi.fn(async () =>
    state.actor ? { actor: state.actor, rawSessionToken: "tok" } : null,
  ),
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: vi.fn(async () => state.workspace),
  WorkspaceError: class WorkspaceError extends Error {},
}));
vi.mock("@/server/workspace/portal-time", () => ({
  getLocalClockInTimezone: vi.fn(() => ({
    dateIso: "2026-12-28",
    weekday: 1,
    minutesOfDay: 550, // 09:10
  })),
}));
vi.mock("@/server/lms/lms-content.service", () => ({
  listDigitalClassrooms: vi.fn(async () => [{ id: "dc-1" }]),
  listLessonPlans: vi.fn(async () => []),
  listSyllabuses: vi.fn(async () => []),
  listTeacherLessonPlans: vi.fn(async () => []),
}));
vi.mock("@/server/lms/lms-assignments-quizzes.service", () => ({
  listAssignments: vi.fn(async () => []),
  listOwnStudentAssignments: vi.fn(async () => []),
  listVerifiedGuardianAssignments: vi.fn(async () => []),
}));
vi.mock("@/server/school/school-erp.service", () => ({
  getSchoolPendingTasks: vi.fn(async () => []),
  listSchoolNotifications: vi.fn(async () => ({ items: [], unreadCount: 2, total: 2, page: 0, pageSize: 1 })),
}));
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: vi.fn(() => ({})),
}));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: vi.fn(async (_db: unknown, _meta: unknown, fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      employeeAccountLink: { findFirst: async () => state.empLink },
      school: { findFirstOrThrow: async () => ({ defaultTimezone: "UTC" }) },
      academicSession: { findFirst: async () => ({ name: "2026-2027" }) },
      teacherAcademicAssignment: { findMany: async () => state.teachingAssignments },
      classTeacherAssignment: { findMany: async () => state.classTeacherAssigns },
      classSection: { findMany: async () => state.directSections },
      timetable: {
        findMany: async () => {
          if (state.throwInSection === "timetable") throw new Error("DB error");
          return state.publishedTimetables.map(t => ({ ...effective, branchId: "br-1", ...t }));
        },
      },
      timetableEntry: { findMany: async () => state.regularPeriods.map(p=>({...effective,...p})) },
      timetableOverride: { findMany: async () => state.todayOverrides.map(o=>({...effective,overrideDate:day,...o})) },
      substituteTeacherAssignment: {
        findMany: async (args: { where: { substituteTeacherEmployeeId?: unknown } }) => {
          if (typeof args.where.substituteTeacherEmployeeId === "string") {
            return state.substitutePeriods.map(s=>({substituteDate:day,...s}));
          }
          return state.absentSubstitutes.map(s=>({substituteDate:day,...s}));
        },
      },
      academicHoliday: { findMany: async () => state.todayHolidays.map(h=>({startDate:day,endDate:day,...h})) },
      periodSlot: { findMany: async () => [] },
      workingDayConfig: { findMany: async () => state.workingDays },
      classroom: { findMany: async () => state.subClassrooms },
      studentAttendanceSession: {
        count: async () => {
          if (state.throwInSection === "attendance") throw new Error("DB timeout");
          return state.attendanceCount;
        },
      },
      assignmentSubmission: {
        count: async (args: unknown) => {
          state.lastCapturedQueries.reviews = args;
          if (state.throwInSection === "reviews") throw new Error("DB error");
          return state.reviewsCount;
        },
      },
      marksSubmission: {
        count: async (args: unknown) => {
          state.lastCapturedQueries.marks = args;
          return state.marksCount;
        },
      },
      examination: { findMany: async () => state.upcomingExams },
      parentTeacherMeetingBooking: {
        count: async (args: unknown) => {
          state.lastCapturedQueries.meetings = args;
          return state.meetingsCount;
        },
      },
      schoolAnnouncement: {
        findMany: async () => {
          if (state.throwInSection === "announcements") throw new Error("Announcement failure");
          return state.announcements;
        },
      },
    }),
  ),
}));

import { getMobileTeacherDashboard } from "./mobile-dashboards.service";

describe("Teacher dashboard backend Phase 1 invariants", () => {
  beforeEach(() => {
    state.actor = { userId: "user-t1", schoolId: "sch-1", membershipId: "mem-t1" };
    state.workspace.context.roleKeys = ["TEACHER"];
    state.workspace.context.permissions = ["attendance.mark", "school.exams.view", "marks.enter", "homework.review"];
    state.empLink = { employeeId: "emp-1", employee: { displayName: "Kavita Rao" } };
    state.teachingAssignments = [
      {
        id: "ta-1",
        branchId: "br-1",
        academicSessionId: "as-1",
        academicClassId: "cls-8",
        sectionId: "sec-a",
        subjectId: "sub-math",
        academicClass: { id: "cls-8", name: "Grade 8" },
        section: { id: "sec-a", name: "A" },
        subject: { id: "sub-math", name: "Mathematics", code: "MATH" },
      },
    ];
    state.classTeacherAssigns = [];
    state.directSections = [];
    state.publishedTimetables = [{ publishedVersionId: "ver-1" }];
    state.regularPeriods = [];
    state.todayOverrides = [];
    state.substitutePeriods = [];
    state.absentSubstitutes = [];
    state.todayHolidays = [];
    state.workingDays = [{ weekday: 1, branchId: "br-1", isWorkingDay: true }];
    state.subClassrooms = [];
    state.attendanceCount = 2;
    state.reviewsCount = 4;
    state.marksCount = 1;
    state.meetingsCount = 3;
    state.upcomingExams = [];
    state.announcements = [];
    state.throwInSection = null;
    state.lastCapturedQueries = {};
  });

  it("blocks unauthenticated, non-teacher roles, and unlinked employees cleanly", async () => {
    state.actor = null;
    await expect(getMobileTeacherDashboard()).rejects.toMatchObject({ status: 401 });

    state.actor = { userId: "u-stu", schoolId: "sch-1", membershipId: "m-stu" };
    state.workspace.context.roleKeys = ["STUDENT"];
    await expect(getMobileTeacherDashboard()).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    state.workspace.context.roleKeys = ["EMPLOYEE"];
    await expect(getMobileTeacherDashboard()).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    state.workspace.context.roleKeys = ["TEACHER"];
    state.empLink = null;
    await expect(getMobileTeacherDashboard()).rejects.toMatchObject({
      status: 403,
      code: "TEACHER_EMPLOYEE_REQUIRED",
    });
  });

  it("filters cancelled/reassigned periods, includes substitutes with room override, and sorts periods", async () => {
    state.regularPeriods = [
      {
        id: "per-next",
        branchId: "br-1",
        academicClassId: "cls-8",
        sectionId: "sec-a",
        subjectId: "sub-math",
        primaryTeacherEmployeeId: "emp-1",
        startTime: "10:00",
        endTime: "10:45",
        startMinute: 600,
        endMinute: 645,
        subject: { name: "Physics" },
        academicClass: { name: "Grade 8" },
        section: { name: "A" },
        classroom: { code: "R-201" },
      },
      {
        id: "per-cancelled",
        branchId: "br-1",
        academicClassId: "cls-8",
        sectionId: "sec-a",
        subjectId: "sub-math",
        primaryTeacherEmployeeId: "emp-1",
        startTime: "08:00",
        endTime: "08:45",
        startMinute: 480,
        endMinute: 525,
        subject: { name: "Chemistry" },
        academicClass: { name: "Grade 8" },
        section: { name: "A" },
        classroom: { code: "R-102" },
      },
      {
        id: "per-reassigned",
        branchId: "br-1",
        academicClassId: "cls-8",
        sectionId: "sec-a",
        subjectId: "sub-math",
        primaryTeacherEmployeeId: "emp-1",
        startTime: "09:00",
        endTime: "09:45",
        startMinute: 540,
        endMinute: 585,
        subject: { name: "Hindi" },
        academicClass: { name: "Grade 8" },
        section: { name: "A" },
        classroom: { code: "R-103" },
      },
    ];
    state.todayOverrides = [
      { baseEntryId: "per-cancelled", overrideType: "CANCELLED", substituteTeacherEmployeeId: null, newClassroom: null },
      { baseEntryId: "per-next", overrideType: "ROOM_CHANGE", substituteTeacherEmployeeId: null, newClassroom: { code: "LAB-3" } },
    ];
    state.absentSubstitutes = [{ baseEntryId: "per-reassigned" }];
    state.subClassrooms = [{ id: "room-sub-9", code: "SUB-404" }];
    state.substitutePeriods = [
      {
        id: "sub-1",
        baseEntryId: "per-other",
        branchId: "br-1",
        subjectId: "sub-eng",
        classroomId: "room-sub-9",
        startTime: "09:00",
        endTime: "09:45",
        startMinute: 540,
        endMinute: 585,
        subject: { name: "Mathematics (Sub)" },
        override: { newClassroom: null },
        baseEntry: {
          versionId: "ver-1",
          academicClassId: "cls-8",
          sectionId: "sec-a",
          academicClass: { name: "Grade 8", status: "ACTIVE", archivedAt: null },
          section: { name: "A", status: "ACTIVE" },
          classroom: { code: "R-100" },
        },
      },
    ];

    const res = await getMobileTeacherDashboard();
    expect(res.todayPeriods.map((p) => p.id)).toEqual(["sub:sub-1", "per-next"]);
    expect(res.currentPeriod?.isSubstitute).toBe(true);
    expect(res.currentPeriod?.roomCode).toBe("SUB-404");
    expect(res.nextPeriod?.roomCode).toBe("LAB-3");
    expect(res.scheduleState).toBe("CURRENT");
    expect(res.meetingRequestsCount).toBeNull();
    expect(res.unreadNotificationsCount).toBe(2);
  });

  it("handles branch holidays, working-day overrides, no-assignment state, and partial failures without fake zeros", async () => {
    state.todayHolidays = [{ title: "Founder Day", branchId: "br-1", isWorkingOverride: false }];
    const hol = await getMobileTeacherDashboard();
    expect(hol.holiday).toBe("Founder Day");
    expect(hol.scheduleState).toBe("HOLIDAY");

    state.todayHolidays = [{ title: "Compensatory Working Day", branchId: "br-1", isWorkingOverride: true }];
    state.teachingAssignments = [];
    const noAssign = await getMobileTeacherDashboard();
    expect(noAssign.holiday).toBeNull();
    expect(noAssign.hasTeachingAssignment).toBe(false);
    expect(noAssign.scheduleState).toBe("NO_ASSIGNMENT");

    state.throwInSection = "timetable";
    const ttFail = await getMobileTeacherDashboard();
    expect(ttFail.unavailableSections).toContain("timetable");
    expect(ttFail.scheduleState).toBe("UNAVAILABLE");

    state.throwInSection = "reviews";
    state.teachingAssignments = [
      {
        id: "ta-1",
        branchId: "br-1",
        academicSessionId: "as-1",
        academicClassId: "cls-8",
        sectionId: "sec-a",
        subjectId: "sub-math",
        academicClass: { id: "cls-8", name: "Grade 8" },
        section: { id: "sec-a", name: "A" },
        subject: { id: "sub-math", name: "Mathematics", code: "MATH" },
      },
    ];
    const partial = await getMobileTeacherDashboard();
    expect(partial.unavailableSections).toContain("reviews");
    expect(partial.pendingHomeworkReviews).toBeNull();
    expect(partial.pendingAttendanceDrafts).toBe(2);
  });
});
