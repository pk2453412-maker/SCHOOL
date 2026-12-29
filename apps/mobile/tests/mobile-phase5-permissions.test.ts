import { describe, expect, it } from "vitest";
import { MOBILE_ENDPOINTS, type MobileBootstrapPayload } from "@arclivo/api-client";
import { resolveMobileCapabilities } from "@/permissions/role-capabilities";
import { mapDeepLinkToRoute } from "@/security/deep-link";
import { writeSafeOfflineCache } from "@/offline/safe-cache";

function mockBootstrap(role: "PARENT" | "TEACHER", isClassTeacher = false): MobileBootstrapPayload {
  return {
    user: { id: "u1", fullName: "Test User", email: "t@sunrise-demo.local", initials: "TU" },
    school: { id: "s1", name: "Sunrise Public School", code: "SPS-DEMO-001", slug: "sunrise-demo", status: "ACTIVE", currency: "INR", timezone: "Asia/Kolkata", defaultLanguage: "en" },
    branch: { currentBranch: { id: "b1", name: "Main", code: "MAIN" }, authorizedBranches: [], canSwitchBranch: false, canViewAllBranches: false },
    academicSession: { currentSession: { id: "as1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
    workspaces: {
      schools: [],
      availableRoles: [role],
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false },
      identities: {
        student: null,
        employee: role === "TEACHER" ? { id: "emp1", employeeCode: "T01", isTeacher: true, isClassTeacher } : null,
        children: role === "PARENT" ? [{ id: "c1", fullName: "Aarav", admissionNumber: "A1", can_access_academics: true, can_access_attendance: true, can_access_fees: true, can_access_documents: true, can_receive_notices: true, is_primary: true }] : [],
      },
    },
    enabledFeatures: ["attendance", "fees", "lms", "examinations"],
    permissions: [],
    effectiveSchoolPermissions: [],
    platformPermissions: [],
    branding: {},
    appVersionPolicy: { minSupportedVersion: "1.0.0", recommendedVersion: "2.0.0", forceUpdate: false },
    featureFlags: {},
  } as unknown as MobileBootstrapPayload;
}

describe("Phase 5 permissions, deep links, and privacy safeguards", () => {
  it("requires a teacher profile and attendance permission for the attendance tab", () => {
    const teacher = mockBootstrap("TEACHER");
    expect(resolveMobileCapabilities(teacher, "TEACHER").canMarkTeacherAttendance).toBe(false);
    for (const grant of ["attendance.view", "attendance.mark", "attendance.submit"]) {
      const allowed = { ...teacher, effectiveSchoolPermissions: [grant] };
      expect(resolveMobileCapabilities(allowed, "TEACHER").canMarkTeacherAttendance).toBe(true);
    }
  });

  it("grants Class Teacher flag only when employee record marks class teacher", () => {
    const subCaps = resolveMobileCapabilities(mockBootstrap("TEACHER", false), "TEACHER");
    const ctCaps = resolveMobileCapabilities(mockBootstrap("TEACHER", true), "TEACHER");
    expect(subCaps.isClassTeacherProfile).toBe(false);
    expect(subCaps.canManageTeacherMeetings).toBe(false);
    expect(ctCaps.isClassTeacherProfile).toBe(true);
    expect(subCaps.canViewAdminApprovals).toBe(false);
    const revoker = mockBootstrap("TEACHER", false);
    (revoker as unknown as { workspaces: { roleKeys?: string[] } }).workspaces.roleKeys = ["CLASS_TEACHER"];
    expect(resolveMobileCapabilities(revoker, "TEACHER").isClassTeacherProfile).toBe(false);
  });

  it("never grants Teacher/Admin capabilities to Parent role", () => {
    const parentCaps = resolveMobileCapabilities(mockBootstrap("PARENT"), "PARENT");
    expect(parentCaps.hasLinkedGuardianRecord).toBe(true);
    expect(parentCaps.canMarkTeacherAttendance).toBe(false);
    expect(parentCaps.canEnterTeacherMarks).toBe(false);
    expect(parentCaps.canViewAdminApprovals).toBe(false);
  });

  it("rejects unsafe deep links and routes allowed Parent/Teacher links cleanly", () => {
    expect(mapDeepLinkToRoute("arclivo://admin/users", "PARENT")).toBeNull();
    expect(mapDeepLinkToRoute("arclivo://parent/fees?token=secret", "PARENT")).toBeNull();
    expect(mapDeepLinkToRoute("https://evil.example/parent/fees", "PARENT")).toBeNull();
    expect(mapDeepLinkToRoute("arclivo://parent/homework/hw-1", "PARENT")).toBe("/(parent)/homework/hw-1");
    expect(mapDeepLinkToRoute("arclivo://teacher/attendance", "TEACHER")).toBe("/(teacher)/attendance");
  });

  it("refuses offline persistence of sensitive finance, payroll, medical, and guardian records", async () => {
    for (const forbidden of ["payslip", "salary", "fee_ledger", "medical", "guardian_restricted", "quiz_answers"]) {
      await expect(
        writeSafeOfflineCache({
          category: forbidden,
          schoolId: "s1",
          userId: "u1",
          data: { sensitive: true },
        }),
      ).rejects.toThrow();
    }
  });

  it("exposes all required Parent and Teacher API endpoints in @arclivo/api-client", () => {
    expect(MOBILE_ENDPOINTS.parentProfile).toBe("/api/v1/school/self-service/parent/profile");
    expect(MOBILE_ENDPOINTS.parentFeeSandbox).toBe("/api/v1/school/payments/sandbox");
    expect(MOBILE_ENDPOINTS.parentLibrary).toBe("/api/v1/school/self-service/parent/library");
    expect(MOBILE_ENDPOINTS.teacherSchedule).toBe("/api/v1/school/self-service/teacher/schedule");
    expect(MOBILE_ENDPOINTS.teacherClassTeacher).toBe("/api/v1/school/self-service/teacher/class-teacher");
    expect(MOBILE_ENDPOINTS.teacherTasks).toBe("/api/v1/school/self-service/teacher/tasks");
    expect(MOBILE_ENDPOINTS.teacherAnnouncements).toBe("/api/v1/school/self-service/teacher/announcements");
  });
});
