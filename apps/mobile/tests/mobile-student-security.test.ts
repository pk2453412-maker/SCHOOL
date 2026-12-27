import { describe, expect, it } from "vitest";
import { scopedStudentKey, studentKeys } from "@/features/student/student-queries";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAuthStore } from "@/stores/auth.store";
import {
  readLocalHomeworkDraft,
  readPersonalPlannerTasks,
  saveLocalHomeworkDraft,
  savePersonalPlannerTasks,
} from "@/features/student/student-storage";

function studentSession(extraPerms: string[] = [], extraFeatures: string[] = []): MobileBootstrapPayload {
  return {
    user: {
      id: "user-stu-sec",
      fullName: "Aarav Sharma",
      email: "aarav.sharma@sunrise-demo.local",
      initials: "AS",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-sec-1",
      sessionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    },
    school: {
      id: "school-sps-001",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1D4ED8",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "branch-1", name: "Main", code: "MAIN" },
      authorizedBranches: [{ id: "branch-1", name: "Main", code: "MAIN" }],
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
        student: { id: "stu-aarav", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A" },
        employee: null,
        children: [],
      },
      roleNames: ["Student"],
      roleKeys: ["STUDENT"],
    },
    capabilities: {
      permissions: ["homework.view", "attendance.view", "results.view", "examinations.view", ...extraPerms],
      enabledFeatures: ["student-management", "homework", "attendance", "examinations", ...extraFeatures],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 0,
  };
}

describe("Phase 4 Student security boundaries, safeguarding, and session teardown", () => {
  it("keeps cached school data separate when the school, account, linked student or login changes", () => {
    for (const key of [studentKeys.homework(), studentKeys.timetable(), studentKeys.results(), studentKeys.dashboard()]) {
      const original = scopedStudentKey(key, "school", "user", "student", 1);
      expect(original.slice(0, key.length)).toEqual(key);
      expect(original).not.toEqual(scopedStudentKey(key, "other", "user", "student", 1));
      expect(original).not.toEqual(scopedStudentKey(key, "school", "other", "student", 1));
      expect(original).not.toEqual(scopedStudentKey(key, "school", "user", "other", 1));
      expect(original).not.toEqual(scopedStudentKey(key, "school", "user", "student", 2));
    }
  });

  it("applies student permissions to tabs and direct links, including nested assignments", () => {
    const limited = studentSession();
    limited.capabilities.permissions = ["attendance.view"];
    for (const route of ["homework", "homework/assignment", "results", "examinations/exam"]) {
      expect(isRouteAuthorizedForSession(`/(student)/${route}`, limited, "STUDENT")).toBe(false);
    }
    expect(isRouteAuthorizedForSession("/(student)/calendar", limited, "STUDENT")).toBe(true);
    limited.capabilities.scopedPermissions = ["homework.view"];
    expect(isRouteAuthorizedForSession("/(student)/homework/assignment", limited, "STUDENT")).toBe(true);
    limited.capabilities.enabledFeatures = ["attendance"];
    expect(isRouteAuthorizedForSession("/(student)/homework/assignment", limited, "STUDENT")).toBe(false);
  });

  it("enforces strict Student route authorization across every non-student role group", () => {
    const boot = studentSession();

    // Allowed Student screens
    expect(isRouteAuthorizedForSession("/(student)", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/learning", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/homework", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/results", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/profile", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/id-card", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/certificates", boot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(student)/examinations", boot, "STUDENT")).toBe(true);

    // Fee screen blocked by default unless explicitly permitted
    expect(isRouteAuthorizedForSession("/(student)/fees", boot, "STUDENT")).toBe(false);

    // Administrative, leadership, finance, HR, parent, teacher, and platform routes must reject Students
    expect(isRouteAuthorizedForSession("/(admin)", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/people", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(principal)", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/academics/timetable", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/finance", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(teacher)", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(employee)", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(parent)", boot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(platform)/overview", boot, "STUDENT")).toBe(false);
  });

  it("permits student fee route only when explicit policy permission AND feature are granted", () => {
    const bootWithFees = studentSession(["fees.view"], ["fees"]);
    expect(isRouteAuthorizedForSession("/(student)/fees", bootWithFees, "STUDENT")).toBe(true);
  });

  it("validates Student deep links strictly and rejects untrusted origins or credential parameters", () => {
    expect(parseAndValidateDeepLink("https://portal.school.arclivolabs.com/student/homework/assign_001")).toEqual({
      accepted: true,
      targetPath: "/(student)/homework/assign_001",
    });
    expect(parseAndValidateDeepLink("arclivoschool://student/id-card")).toEqual({
      accepted: true,
      targetPath: "/(student)/id-card",
    });
    expect(parseAndValidateDeepLink("arclivoschool://student/examinations")).toEqual({
      accepted: true,
      targetPath: "/(student)/examinations",
    });

    // Reject external hosts & token-smuggling query params
    expect(parseAndValidateDeepLink("https://evil.example.com/student/results").accepted).toBe(false);
    expect(
      parseAndValidateDeepLink("https://portal.school.arclivolabs.com/student/results?access_token=leak").accepted,
    ).toBe(false);
    expect(
      parseAndValidateDeepLink("https://portal.school.arclivolabs.com/admin/students").accepted,
    ).toBe(false);
  });

  it("scrubs Student drafts, personal tasks, and auth store cleanly on performSecureLogout", async () => {
    const boot = studentSession();
    useAuthStore.getState().setBootstrap(boot);
    const epochBefore = useAuthStore.getState().workspaceEpoch;

    await saveLocalHomeworkDraft({
      assignmentId: "hw-secret",
      userId: boot.user.id,
      schoolId: boot.school.id,
      responseText: "Confidential draft text",
      externalRefUrl: "",
      attachmentAssetIds: [],
      attachmentNames: [],
      updatedAt: new Date().toISOString(),
      pendingSync: false,
    });
    await savePersonalPlannerTasks(boot.school.id, boot.user.id, [
      {
        id: "p-1",
        userId: boot.user.id,
        schoolId: boot.school.id,
        title: "Exam prep",
        dueDate: "2026-12-21",
        completed: false,
        createdAt: new Date().toISOString(),
      },
    ]);

    await performSecureLogout({ allDevices: false, preserveSelectedSchool: true });

    expect(useAuthStore.getState().authState).toBe("unauthenticated");
    expect(useAuthStore.getState().bootstrap).toBeNull();
    expect(useAuthStore.getState().workspaceEpoch).toBeGreaterThan(epochBefore);
    expect(
      await readLocalHomeworkDraft({
        schoolId: boot.school.id,
        userId: boot.user.id,
        assignmentId: "hw-secret",
      }),
    ).toBeNull();
    expect(await readPersonalPlannerTasks(boot.school.id, boot.user.id)).toHaveLength(0);
  });
});
