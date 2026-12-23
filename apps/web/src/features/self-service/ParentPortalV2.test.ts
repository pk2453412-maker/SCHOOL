import { describe, expect, it } from "vitest";
import { dashboardPresetRegistry } from "@/features/dashboard-widgets/dashboard-presets";
import {
  ALL_PARENT_NAV_GROUPS,
  formatParentMoney,
  getParentGreetingKey,
  isParentNavItemActive,
  isParentOnlyActor,
  resolveParentNavigationGroups,
  resolveParentPageTitle,
  type ParentLinkedChild,
} from "@/features/parent-portal/parent-portal-config";
import { isStudentOnlyActor } from "@/features/student-portal/student-portal-config";

const baseChild: ParentLinkedChild = {
  id: "child-1",
  relationshipId: "rel-1",
  relationshipType: "MOTHER",
  isPrimaryContact: true,
  name: "Aarav Sharma",
  admissionNumber: "ADM-2026-001",
  rollNumber: "14",
  className: "8",
  sectionName: "A",
  branchName: "Main Campus",
  academicSessionId: "sess-2026",
  academicSessionName: "2026–27",
  enrollmentStatus: "ACTIVE",
  photoUrl: null,
  permissions: {
    academics: true,
    attendance: true,
    fees: true,
    documents: true,
    notifications: true,
  },
};

describe("Parent Portal V2 Phase 1", () => {
  it("identifies parent-only actors without capturing staff, admin, teacher, or student actors", () => {
    expect(isParentOnlyActor(["PARENT"], "PARENT")).toBe(true);
    expect(isParentOnlyActor([], "GUARDIAN")).toBe(true);
    expect(isParentOnlyActor(["PARENT", "TEACHER"], "STAFF")).toBe(false);
    expect(isParentOnlyActor(["PARENT", "SCHOOL_ADMIN"], "PARENT")).toBe(false);
    expect(isParentOnlyActor(["STUDENT"], "STUDENT")).toBe(false);
    expect(isParentOnlyActor(["PRINCIPAL"], "STAFF")).toBe(false);
    // Regression check: student-only helper remains independent
    expect(isStudentOnlyActor(["STUDENT"], "STUDENT")).toBe(true);
    expect(isStudentOnlyActor(["PARENT"], "PARENT")).toBe(false);
  });

  it("replaces Parent preview preset with dedicated Parent Family Workspace without school.profile_overview", () => {
    const preset = dashboardPresetRegistry.find((p) => p.key === "PARENT");
    expect(preset).toBeDefined();
    expect(preset?.label).toBe("Parent Family Workspace");
    expect(preset?.label.toLowerCase()).not.toContain("preview");
    expect(preset?.description).toContain("/portal/parent");
    expect(preset?.widgets.some((w) => w.widgetKey === "school.profile_overview")).toBe(false);
  });

  it("gates navigation strictly by per-child guardian permissions and hides empty groups", () => {
    const fullGroups = resolveParentNavigationGroups(baseChild);
    const fullKeys = fullGroups.flatMap((g) => g.items.map((i) => i.key));
    expect(fullKeys).toContain("dashboard");
    expect(fullKeys).toContain("children");
    expect(fullKeys).toContain("calendar");
    expect(fullKeys).toContain("timetable");
    expect(fullKeys).toContain("attendance");
    expect(fullKeys).toContain("subjects");
    expect(fullKeys).toContain("homework");
    expect(fullKeys).toContain("learning");
    expect(fullKeys).toContain("examinations");
    expect(fullKeys).toContain("fees");
    expect(fullKeys).toContain("payments");
    expect(fullKeys).toContain("documents");
    expect(fullKeys).toContain("messages");
    expect(fullKeys).toContain("meetings");
    expect(fullKeys).toContain("announcements");

    expect(fullKeys).not.toContain("transport");
    expect(fullKeys).not.toContain("library");
    expect(fullKeys).not.toContain("hostel");

    const serviceChild: ParentLinkedChild = {
      ...baseChild,
      hasTransport: true,
      hasLibrary: true,
      hasHostel: false,
    };
    const serviceKeys = resolveParentNavigationGroups(serviceChild).flatMap((g) => g.items.map((i) => i.key));
    expect(serviceKeys).toContain("transport");
    expect(serviceKeys).toContain("library");
    expect(serviceKeys).not.toContain("hostel");

    const hostelChild: ParentLinkedChild = {
      ...baseChild,
      hasTransport: false,
      hasLibrary: false,
      hasHostel: true,
    };
    const hostelKeys = resolveParentNavigationGroups(hostelChild).flatMap((g) => g.items.map((i) => i.key));
    expect(hostelKeys).toContain("hostel");
    expect(hostelKeys).not.toContain("transport");
    expect(hostelKeys).not.toContain("library");

    // No administrative items leaked into parent nav
    for (const forbidden of ["setup", "branding", "billing", "staff", "users", "audit"]) {
      expect(fullKeys.some((k) => k.includes(forbidden))).toBe(false);
    }

    const restrictedChild: ParentLinkedChild = {
      ...baseChild,
      permissions: {
        academics: false,
        attendance: true,
        fees: false,
        documents: false,
        notifications: false,
      },
    };
    const restrictedGroups = resolveParentNavigationGroups(restrictedChild);
    const restrictedKeys = restrictedGroups.flatMap((g) => g.items.map((i) => i.key));
    expect(restrictedKeys).toContain("attendance");
    expect(restrictedKeys).toContain("leave");
    expect(restrictedKeys).not.toContain("timetable");
    expect(restrictedKeys).not.toContain("subjects");
    expect(restrictedKeys).not.toContain("homework");
    expect(restrictedKeys).not.toContain("learning");
    expect(restrictedKeys).not.toContain("examinations");
    expect(restrictedKeys).not.toContain("fees");
    expect(restrictedKeys).not.toContain("payments");
    expect(restrictedKeys).not.toContain("documents");
    expect(restrictedKeys).not.toContain("messages");
    expect(restrictedKeys).not.toContain("meetings");
    expect(restrictedKeys).not.toContain("announcements");
    // Empty communication group is hidden automatically
    expect(restrictedGroups.some((g) => g.key === "communication")).toBe(false);

    // No linked child hides all permission-gated items
    const noChildKeys = resolveParentNavigationGroups(null).flatMap((g) => g.items.map((i) => i.key));
    expect(noChildKeys).toContain("dashboard");
    expect(noChildKeys).toContain("children");
    expect(noChildKeys).toContain("help");
    expect(noChildKeys).not.toContain("fees");
    expect(noChildKeys).not.toContain("academics");
  });

  it("handles active navigation matching and page title resolution", () => {
    const dashboardItem = ALL_PARENT_NAV_GROUPS[0]!.items[0]!;
    expect(isParentNavItemActive(dashboardItem, "/portal/parent")).toBe(true);
    expect(isParentNavItemActive(dashboardItem, "/portal/parent/children")).toBe(false);

    const settingsItem = ALL_PARENT_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === "settings")!;
    expect(isParentNavItemActive(settingsItem, "/portal/parent/settings")).toBe(true);
    expect(isParentNavItemActive(settingsItem, "/portal/account/security")).toBe(true);
    expect(isParentNavItemActive(settingsItem, "/portal/account/preferences/notifications")).toBe(true);

    expect(resolveParentPageTitle("/portal/parent")).toBe("Dashboard");
    expect(resolveParentPageTitle("/portal/parent/children")).toBe("My Children");
    expect(resolveParentPageTitle("/portal/parent/calendar")).toBe("Calendar");
    expect(resolveParentPageTitle("/portal/parent/timetable")).toBe("Timetable");
    expect(resolveParentPageTitle("/portal/parent/attendance")).toBe("Attendance");
    expect(resolveParentPageTitle("/portal/parent/subjects")).toBe("Subjects & Syllabus");
    expect(resolveParentPageTitle("/portal/parent/homework")).toBe("Homework & Assignments");
    expect(resolveParentPageTitle("/portal/parent/learning")).toBe("Learning Resources");
    expect(resolveParentPageTitle("/portal/parent/examinations")).toBe("Examinations & Results");
    expect(resolveParentPageTitle("/portal/parent/messages")).toBe("Teacher Communication");
    expect(resolveParentPageTitle("/portal/parent/meetings")).toBe("Parent-Teacher Meetings");
    expect(resolveParentPageTitle("/portal/parent/announcements")).toBe("School Announcements");
    expect(resolveParentPageTitle("/portal/parent/profile")).toBe("My Profile");
    expect(resolveParentPageTitle("/portal/parent/settings")).toBe("Settings");
    expect(resolveParentPageTitle("/portal/parent/help")).toBe("Help & Support");
  });

  it("formats parent currency and time-of-day greetings cleanly", () => {
    expect(formatParentMoney(1250000, "INR")).toContain("12,500");
    expect(getParentGreetingKey("Asia/Kolkata", new Date("2026-12-20T03:00:00Z"))).toBe("Good morning");
    expect(getParentGreetingKey("Asia/Kolkata", new Date("2026-12-20T08:00:00Z"))).toBe("Good afternoon");
    expect(getParentGreetingKey("Asia/Kolkata", new Date("2026-12-20T14:00:00Z"))).toBe("Good evening");
  });
});
