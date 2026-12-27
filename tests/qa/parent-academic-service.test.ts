import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getVerifiedGuardianThreadDetail,
  getVerifiedGuardianTeachersAndThreads,
  getVerifiedGuardianUnifiedDocuments,
  downloadVerifiedGuardianIdCardOrCertPdf,
  getVerifiedGuardianLibraryOverview,
  getVerifiedGuardianTransportAndHostel,
  submitVerifiedGuardianHostelLeave,
  getVerifiedGuardianHomeworkDetail,
  getVerifiedGuardianAttendanceDetail,
  getVerifiedGuardianExaminationsOverview,
  getVerifiedGuardianChildTimetable,
  getVerifiedGuardianSchoolCalendar,
} from "@/server/workspace/parent-portal.service";

const { tx } = vi.hoisted(() => ({
  tx: {
    studentTransportAllocation: { findFirst: vi.fn() },
    hostelAllocation: { findFirst: vi.fn() },
    studentIdentityCard: { findMany: vi.fn() },
    studentCertificate: { findMany: vi.fn() },
    studentDocument: { findMany: vi.fn() },
    libraryMember: { findMany: vi.fn() },
    libraryLoan: { findMany: vi.fn() },
    libraryPolicy: { findMany: vi.fn() },
    libraryReservation: { findMany: vi.fn() },
    guardianAccountLink: { findFirst: vi.fn() },
    studentGuardianRelationship: { findMany: vi.fn() },
    school: { findFirstOrThrow: vi.fn() },
    studentEnrollment: { findMany: vi.fn() },
    academicSession: { findMany: vi.fn() },
    academicClass: { findFirst: vi.fn() },
    classSection: { findFirst: vi.fn() },
    studentDailyAttendance: { findMany: vi.fn(), findFirst: vi.fn() },
    assignment: { findFirst: vi.fn() },
    assignmentSubmission: { findFirst: vi.fn() },
    examination: { findMany: vi.fn() },
    reportCard: { findMany: vi.fn() },
    timetable: { findMany: vi.fn() },
    timetableEntry: { findMany: vi.fn() },
    timetableOverride: { findMany: vi.fn() },
    academicHoliday: { findMany: vi.fn() },
    periodSlot: { findMany: vi.fn() },
    workingDayConfig: { findMany: vi.fn() },
    schoolEvent: { findMany: vi.fn() },
    parentTeacherMeeting: { findMany: vi.fn() },
  },
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => ({
    schoolId: "school",
    membershipId: "member",
    userId: "user",
  }),
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: async () => ({
    status: "READY",
    context: { academicSessionId: "current" },
  }),
  WorkspaceError: class extends Error {},
}));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/tenant", () => ({
  withTenantTransaction: (_: unknown, scope: unknown, callback: (input: typeof tx) => unknown) =>
    callback(tx),
}));
vi.mock("../../packages/database/src/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@/server/attendance/attendance-auth", () => ({
  resolveEffectiveAttendancePolicyInTx: async () => ({
    presentWeightForLateHundredths: 100,
    halfDayWeightHundredths: 50,
    countApprovedLeaveAsPresent: false,
    countExcusedAsPresent: false,
  }),
}));

const assignmentId = "12345678-1234-4123-8123-123456789012";
const audience = {
  audienceType: "SELECTED_STUDENTS",
  targetId: "room",
  studentIdsJson: ["child"],
  extendedDueAt: new Date("2026-05-05"),
};
const assignment = {
  id: assignmentId,
  classroomId: "room",
  audiences: [audience],
  dueAt: new Date("2026-05-01"),
  assignedDate: new Date("2026-04-20"),
  attachments: [],
};
describe("Guardian academic service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.guardianAccountLink.findFirst.mockResolvedValue({
      guardian: { id: "guardian" },
      guardianId: "guardian",
    });
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { student: { id: "child" }, canAccessAcademics: true, canAccessAttendance: true },
    ]);
    tx.school.findFirstOrThrow.mockResolvedValue({ id: "school", defaultTimezone: "Asia/Kolkata" });
    tx.studentEnrollment.findMany.mockResolvedValue([
      {
        branch: { name: "Main" },
        branchId: "main",
        academicSessionId: "current",
        status: "ACTIVE",
        academicSession: { name: "Year" },
        className: "8",
        sectionName: "A",
      },
    ]);
    tx.academicSession.findMany.mockResolvedValue([{ id: "current" }, { id: "other" }]);
    tx.academicClass.findFirst.mockResolvedValue({ id: "class" });
    tx.classSection.findFirst.mockResolvedValue({ id: "section" });
    for (const model of [
      tx.examination,
      tx.reportCard,
      tx.academicHoliday,
      tx.periodSlot,
      tx.workingDayConfig,
      tx.timetableOverride,
      tx.parentTeacherMeeting,
    ])
      model.findMany.mockResolvedValue([]);
  });
  it("uses the child's extension and keeps unpublished grade data private", async () => {
    tx.assignment.findFirst.mockResolvedValue(assignment);
    tx.assignmentSubmission.findFirst.mockResolvedValue({
      status: "SUBMITTED",
      attachments: [],
      feedbacks: [],
      grade: { isFeedbackPublished: true, gradeStatus: "DRAFT", obtainedMarks: 14 },
    });
    const detail = await getVerifiedGuardianHomeworkDetail("child", assignmentId);
    expect(detail.dueAt).toBe("2026-05-05T00:00:00.000Z");
    expect(detail.submission?.publishedGrade).toBeNull();
    expect(tx.assignment.findFirst.mock.calls[0]?.[0].where).toMatchObject({
      academicSessionId: "current",
      status: "PUBLISHED",
      classroom: { isActive: true, OR: [{ classSectionId: null }, { classSectionId: "section" }] },
    });
  });
  it("rejects homework intended for a different student before loading submissions", async () => {
    tx.assignment.findFirst.mockResolvedValue({
      ...assignment,
      audiences: [{ ...audience, studentIdsJson: ["other"] }],
    });
    await expect(getVerifiedGuardianHomeworkDetail("child", assignmentId)).rejects.toThrow(
      "not found",
    );
    expect(tx.assignmentSubmission.findFirst).not.toHaveBeenCalled();
  });
  it("does not silently substitute another session or attach a superseded result's PDF", async () => {
    await expect(getVerifiedGuardianExaminationsOverview("child", "other")).rejects.toThrow(
      "not enrolled",
    );
    expect(tx.examination.findMany).not.toHaveBeenCalled();
    tx.examination.findMany.mockResolvedValue([
      {
        id: "exam",
        startDate: new Date(),
        endDate: new Date(),
        schedules: [],
        admitCards: [],
        studentResults: [{ id: "current-result", subjectResults: [] }],
      },
    ]);
    tx.reportCard.findMany.mockResolvedValue([
      { id: "old", examinationId: "exam", studentResultId: "old-result" },
    ]);
    const summary = await getVerifiedGuardianExaminationsOverview("child", "current");
    expect(summary.availableSessions).toEqual([{ id: "current" }]);
    expect(summary.examinations[0]?.reportCard).toBeNull();
    expect(tx.examination.findMany.mock.calls[0]?.[0].include.studentResults.where).toMatchObject({
      studentId: "child",
      isPublished: true,
      status: { not: "WITHHELD" },
      resultVersion: { isPublished: true },
    });
  });
  it("applies timetable changes midweek and honors working Sundays", async () => {
    tx.timetable.findMany.mockResolvedValue([
      {
        publishedVersionId: "new",
        effectiveFrom: new Date("2026-04-01"),
        effectiveTo: new Date("2026-04-30"),
      },
    ]);
    tx.timetableEntry.findMany.mockResolvedValue(
      [1, 3, 0].map((weekday) => ({
        id: String(weekday),
        weekday,
        versionId: "new",
        subject: { name: "Math" },
        primaryTeacher: { displayName: "Teacher" },
      })),
    );
    tx.academicHoliday.findMany.mockResolvedValue([
      {
        startDate: new Date("2026-04-05"),
        endDate: new Date("2026-04-05"),
        isWorkingOverride: true,
      },
    ]);
    const timetable = await getVerifiedGuardianChildTimetable("child", "2026-04-01");
    expect(timetable.weekDays[0]?.slots).toHaveLength(0);
    expect(timetable.weekDays[2]?.slots).toHaveLength(1);
    expect(timetable.weekDays[6]?.slots).toHaveLength(1);
  });
  it("uses school-local month boundaries for events without an end time", async () => {
    tx.schoolEvent.findMany.mockResolvedValue([
      { id: "in", startAt: new Date("2026-03-31T20:00:00Z") },
      { id: "out", startAt: new Date("2026-04-30T20:00:00Z") },
    ]);
    const calendar = await getVerifiedGuardianSchoolCalendar("child", "2026-04");
    expect(calendar.items).toHaveLength(1);
    expect(calendar.items[0]).toMatchObject({
      id: "evt:in",
      startDate: "2026-04-01",
      endDate: "2026-04-01",
    });
  });

  it("separates full and half days while keeping policy-weighted percentages", async () => {
    const records = ["PRESENT", "HALF_DAY", "ABSENT", "NOT_MARKED"].map((status, index) => ({
      status,
      attendanceDate: new Date("2025-01-0" + (index + 1)),
    }));
    tx.studentDailyAttendance.findMany.mockResolvedValue(records);
    const detail = await getVerifiedGuardianAttendanceDetail("child", "2025-01");
    expect(detail.monthSummary).toMatchObject({
      present: 1,
      halfDay: 1,
      absent: 1,
      unmarked: 1,
      percentage: 50,
    });
    expect(
      tx.studentDailyAttendance.findMany.mock.calls[0]?.[0].where.attendanceDate.lte,
    ).toBeInstanceOf(Date);
    await expect(getVerifiedGuardianAttendanceDetail("child", "2025-01", "other")).rejects.toThrow(
      "not enrolled",
    );
  });

  it("denies restricted threads, directory, document lists and direct card reads", async () => {
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { student: { id: "child" }, canAccessAcademics: false, canAccessDocuments: false },
    ]);
    for (const work of [
      () => getVerifiedGuardianTeachersAndThreads("child"),
      () => getVerifiedGuardianThreadDetail("child", assignmentId),
      () => getVerifiedGuardianUnifiedDocuments("child"),
      () => downloadVerifiedGuardianIdCardOrCertPdf("child", "ID_CARD"),
    ])
      await expect(work()).rejects.toThrow(/permission/);
  });
  it("does not return non-issued certificates, academic files or fee data with document-only access", async () => {
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { student: { id: "child" }, canAccessDocuments: true },
    ]);
    for (const table of [tx.studentIdentityCard, tx.studentCertificate, tx.studentDocument])
      table.findMany.mockResolvedValue([]);
    const result = await getVerifiedGuardianUnifiedDocuments("child");
    expect(result.feeReceipts).toEqual([]);
    expect(tx.reportCard.findMany).not.toHaveBeenCalled();
    expect(tx.studentCertificate.findMany.mock.calls[0][0].where.status).toBe("ISSUED");
    expect(tx.studentDocument.findMany.mock.calls[0][0].where).toMatchObject({
      category: { in: ["TRANSFER_CERTIFICATE", "CERTIFICATE"] },
      fileAsset: { visibility: "PRIVATE", lifecycleStatus: "ACTIVE" },
    });
  });
  it("disables renewal when another reader reserved the edition", async () => {
    tx.libraryMember.findMany.mockResolvedValue([{ id: "member", libraryId: "lib" }]);
    tx.libraryLoan.findMany.mockResolvedValue([
      {
        id: "loan",
        status: "ACTIVE",
        libraryId: "lib",
        issuedAt: new Date(),
        dueAt: new Date(Date.now() + 86400000),
        copy: { editionId: "ed", edition: { title: { title: "Book" } } },
        renewals: [],
      },
    ]);
    tx.libraryPolicy.findMany.mockResolvedValue([{ libraryId: "lib", maxRenewals: 2 }]);
    tx.libraryReservation.findMany.mockResolvedValue([{ libraryId: "lib", editionId: "ed" }]);
    expect((await getVerifiedGuardianLibraryOverview("child")).loans[0]).toMatchObject({
      canRenew: false,
      isOverdue: false,
    });
  });
  it("limits transport and hostel to effective assignments and rejects past departures", async () => {
    await expect(getVerifiedGuardianTransportAndHostel("child")).resolves.toMatchObject({
      transport: null,
      hostel: null,
    });
    for (const table of [tx.studentTransportAllocation, tx.hostelAllocation])
      expect(table.findFirst.mock.calls[0][0].where).toMatchObject({
        studentId: "child",
        effectiveFrom: { lte: expect.any(Date) },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: expect.any(Date) } }],
      });
    await expect(
      submitVerifiedGuardianHostelLeave("child", {
        destination: "Home",
        reason: "Visit",
        departureAt: "2000-01-01T00:00:00Z",
        returnBy: "2001-01-01T00:00:00Z",
      }),
    ).rejects.toThrow(/future/);
  });
});
