import { beforeEach, describe, expect, it } from "vitest";
import { MOBILE_ENDPOINTS, buildQueryPath, type MobileBootstrapPayload } from "@arclivo/api-client";
import { mobileTabNavigation, translatePortalText } from "@arclivo/portal-core";
import { evaluateMobileCapabilities } from "@/permissions/role-capabilities";
import {
  clearLocalHomeworkDraft,
  homeworkDraftKey,
  readLocalHomeworkDraft,
  readPersonalPlannerTasks,
  saveLocalHomeworkDraft,
  savePersonalPlannerTasks,
  clearStudentLocalWorkspaceData,
} from "@/features/student/student-storage";

function makeStudentBootstrap(overrides?: {
  permissions?: string[];
  scopedPermissions?: string[];
  enabledFeatures?: string[];
  studentId?: string | null;
}): MobileBootstrapPayload {
  return {
    user: {
      id: "user-stu-1",
      fullName: "Aarav Sharma",
      email: "aarav.sharma@sunrise-demo.local",
      initials: "AS",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-stu-1",
      sessionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    },
    school: {
      id: "school-sps-001",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-public",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1D4ED8",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "branch-main", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "branch-main", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "sess-2026", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "sess-2026", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["STUDENT"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student:
          overrides?.studentId === null
            ? null
            : {
                id: overrides?.studentId ?? "student-aarav-1",
                admissionNumber: "SPS-STU-001",
                className: "Grade 8",
                sectionName: "A",
              },
        employee: null,
        children: [],
      },
      roleNames: ["Student"],
      roleKeys: ["STUDENT"],
    },
    capabilities: {
      permissions: overrides?.permissions ?? [
        "school.dashboard.view",
        "school.calendar.view",
        "school.notifications.view",
        "school.search.use",
      ],
      scopedPermissions: overrides?.scopedPermissions ?? [
        "students.view",
        "timetable.view",
        "homework.view",
        "school.lms.assignments.submit",
        "school.lms.view",
        "school.lms.quizzes.attempt",
        "school.lms.discussions.participate",
        "attendance.view",
        "school.exams.view",
        "results.view",
        "report_cards.view",
      ],
      enabledFeatures: overrides?.enabledFeatures ?? [
        "student-management",
        "homework",
        "attendance",
        "examinations",
        "lms",
        "mobile-app",
      ],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 2,
  };
}

describe("Phase 4 Student application workflows, API contracts, and drafts", () => {
  beforeEach(async () => {
    await clearStudentLocalWorkspaceData();
  });

  it("exposes the 5-tab Student navigation architecture (Home, Schedule, Tasks, Results, More)", () => {
    expect(mobileTabNavigation.STUDENT).toHaveLength(5);
    expect(mobileTabNavigation.STUDENT.map((t) => t.label)).toEqual([
      "Home",
      "Schedule",
      "Tasks",
      "Results",
      "More",
    ]);
    expect(mobileTabNavigation.STUDENT.map((t) => t.route)).toEqual([
      "/(student)",
      "/(student)/calendar",
      "/(student)/homework",
      "/(student)/results",
      "/(student)/profile",
    ]);
  });

  it("builds valid relative API endpoints across all Student modules without embedding tokens", () => {
    const paths = [
      MOBILE_ENDPOINTS.studentProfile,
      MOBILE_ENDPOINTS.studentTimetable,
      MOBILE_ENDPOINTS.studentAcademics,
      MOBILE_ENDPOINTS.studentLessonDetail("lesson-123"),
      MOBILE_ENDPOINTS.studentLessonProgress("lesson-123"),
      MOBILE_ENDPOINTS.studentHomework,
      MOBILE_ENDPOINTS.studentHomeworkSubmit("hw-123"),
      MOBILE_ENDPOINTS.studentAttendance,
      MOBILE_ENDPOINTS.studentAttendanceCorrection,
      MOBILE_ENDPOINTS.studentExaminations,
      MOBILE_ENDPOINTS.studentAdmitCardPdf("adm-123"),
      MOBILE_ENDPOINTS.studentResults,
      MOBILE_ENDPOINTS.studentIdCard,
      MOBILE_ENDPOINTS.studentIdCardPdf,
      MOBILE_ENDPOINTS.studentCertificatePdf("cert-123"),
      MOBILE_ENDPOINTS.studentCampus,
      MOBILE_ENDPOINTS.studentLibraryReserve,
      MOBILE_ENDPOINTS.studentLibraryRenew("loan-123"),
      MOBILE_ENDPOINTS.studentNotices,
      MOBILE_ENDPOINTS.studentFees,
      MOBILE_ENDPOINTS.studentSearch,
      MOBILE_ENDPOINTS.studentRequests,
      buildQueryPath(MOBILE_ENDPOINTS.studentAttendance, { yearMonth: "2026-12" }),
    ];

    for (const p of paths) {
      expect(p.startsWith("/api/v1/")).toBe(true);
      expect(p).not.toContain("token=");
      expect(p).not.toContain("http://");
      expect(p).not.toContain("https://");
    }
  });

  it("isolates Student local homework drafts and personal planner tasks by schoolId + userId", async () => {
    const keyA = homeworkDraftKey("school-sps-001", "user-stu-1", "hw-1");
    const keyB = homeworkDraftKey("school-other", "user-stu-2", "hw-1");
    expect(keyA).not.toBe(keyB);

    await saveLocalHomeworkDraft({
      assignmentId: "hw-1",
      userId: "user-stu-1",
      schoolId: "school-sps-001",
      responseText: "Quadratic formula solution steps",
      externalRefUrl: "",
      attachmentAssetIds: ["asset-1"],
      attachmentNames: [{ id: "asset-1", name: "solution.pdf" }],
      updatedAt: new Date().toISOString(),
      pendingSync: false,
    });

    const ownDraft = await readLocalHomeworkDraft({
      schoolId: "school-sps-001",
      userId: "user-stu-1",
      assignmentId: "hw-1",
    });
    expect(ownDraft?.responseText).toBe("Quadratic formula solution steps");

    // Cross-user/school draft read must never return another user's draft
    const otherDraft = await readLocalHomeworkDraft({
      schoolId: "school-other",
      userId: "user-stu-1",
      assignmentId: "hw-1",
    });
    expect(otherDraft).toBeNull();

    // Personal tasks are kept separate from school assignments and isolated per identity
    await savePersonalPlannerTasks("school-sps-001", "user-stu-1", [
      {
        id: "task-1",
        userId: "user-stu-1",
        schoolId: "school-sps-001",
        title: "Revise Ch 3 Notes",
        dueDate: "2026-12-20",
        completed: false,
        createdAt: new Date().toISOString(),
      },
    ]);
    expect(await readPersonalPlannerTasks("school-sps-001", "user-stu-1")).toHaveLength(1);
    expect(await readPersonalPlannerTasks("school-sps-001", "user-other")).toHaveLength(0);

    await clearLocalHomeworkDraft({ schoolId: "school-sps-001", userId: "user-stu-1", assignmentId: "hw-1" });
    expect(
      await readLocalHomeworkDraft({ schoolId: "school-sps-001", userId: "user-stu-1", assignmentId: "hw-1" }),
    ).toBeNull();

    await clearStudentLocalWorkspaceData();
    expect(await readPersonalPlannerTasks("school-sps-001", "user-stu-1")).toHaveLength(0);
  });

  it("evaluates Student capabilities strictly against linked student identity and policy flags", () => {
    const normalBoot = makeStudentBootstrap();
    const caps = evaluateMobileCapabilities(normalBoot);
    expect(caps.canViewOwnStudentProfile).toBe(true);
    expect(caps.canViewOwnTimetable).toBe(true);
    expect(caps.canViewOwnHomework).toBe(true);
    expect(caps.canSubmitOwnAssignments).toBe(true);
    expect(caps.canViewOwnLms).toBe(true);
    expect(caps.canViewOwnExaminations).toBe(true);
    expect(caps.canViewOwnResults).toBe(true);
    expect(caps.canViewOwnReportCards).toBe(true);
    // Fees & admin controls disabled for default Student role
    expect(caps.canViewOwnFeesReadOnly).toBe(false);
    expect(caps.canApplyStudentLeave).toBe(false);
    expect(caps.canViewFinanceDashboard).toBe(false);
    expect(caps.canCollectFees).toBe(false);
    expect(caps.canViewStudents).toBe(false);

    // Unlinked student record loses self-service academic capabilities even if permission strings exist
    const unlinkedCaps = evaluateMobileCapabilities(makeStudentBootstrap({ studentId: null }));
    expect(unlinkedCaps.canViewOwnTimetable).toBe(false);
    expect(unlinkedCaps.canViewOwnHomework).toBe(false);
    expect(unlinkedCaps.canViewOwnResults).toBe(false);

    // Explicitly verify OWN-scoped grants in scopedPermissions unlock self-service without elevating school-wide permissions
    const scopedCaps = evaluateMobileCapabilities(
      makeStudentBootstrap({
        permissions: ["school.dashboard.view"],
        scopedPermissions: ["students.view", "homework.view", "school.lms.assignments.submit", "results.view"],
      }),
    );
    expect(scopedCaps.canViewStudents).toBe(false);
    expect(scopedCaps.canViewOwnHomework).toBe(true);
    expect(scopedCaps.canSubmitOwnAssignments).toBe(true);
    expect(scopedCaps.canViewOwnResults).toBe(true);
    expect(scopedCaps.canViewOwnReportCards).toBe(false);
  });

  it("translates all Phase 4 Student UI terms cleanly into Hindi without untranslated leftovers", () => {
    const studentStrings = [
      "Home",
      "Classes",
      "Tasks",
      "Results",
      "Profile",
      "Profile & Services",
      "Today's Schedule",
      "Weekly Timetable",
      "Homework",
      "Study Materials",
      "Due today",
      "Overdue",
      "Submitted",
      "Returned for correction",
      "Submit Assignment",
      "Teacher Feedback",
      "Attendance Calendar",
      "Request Attendance Correction",
      "Examinations",
      "Admit Card",
      "Report Cards",
      "Digital ID Card",
      "Certificates",
      "Document Center",
      "Library",
      "Transport",
      "Hostel",
      "Assigned Teachers",
      "Archived records",
      "Sign Out",
    ];
    for (const label of studentStrings) {
      const hi = translatePortalText("hi", label);
      expect(hi).toBeTruthy();
      expect(hi).not.toBe(label);
    }
  });
});
