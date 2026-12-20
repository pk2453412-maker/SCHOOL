import { describe, expect, it } from "vitest";
import { dashboardPresetRegistry } from "@/features/dashboard-widgets/dashboard-presets";
import {
  ALL_LIBRARIAN_NAV_GROUPS,
  formatLibraryDate,
  getLibraryGreetingKey,
  isLibrarianNavItemActive,
  isLibrarianOnlyActor,
  LIBRARIAN_HINDI_LABELS,
  resolveLibrarianPageTitle,
} from "@/features/librarian-portal/librarian-portal-config";
import { isParentOnlyActor } from "@/features/parent-portal/parent-portal-config";
import { isStudentOnlyActor } from "@/features/student-portal/student-portal-config";

describe("Librarian Portal V2 — Arclivo Library Desk Phase 1", () => {
  it("identifies librarian-only actors without capturing admins, principals, HR, finance, teachers-with-admin, students, or parents", () => {
    expect(isLibrarianOnlyActor(["LIBRARIAN"])).toBe(true);
    expect(isLibrarianOnlyActor(["LIBRARIAN", "TEACHER"])).toBe(true);
    expect(isLibrarianOnlyActor(["LIBRARIAN", "SCHOOL_ADMIN"])).toBe(false);
    expect(isLibrarianOnlyActor(["LIBRARIAN", "PRINCIPAL"])).toBe(false);
    expect(isLibrarianOnlyActor(["HR_MANAGER"])).toBe(false);
    expect(isLibrarianOnlyActor(["ACCOUNTANT"])).toBe(false);
    expect(isLibrarianOnlyActor(["STUDENT"])).toBe(false);
    expect(isLibrarianOnlyActor(["PARENT"])).toBe(false);
    // Regression protection
    expect(isStudentOnlyActor(["LIBRARIAN"], "STAFF")).toBe(false);
    expect(isParentOnlyActor(["LIBRARIAN"], "STAFF")).toBe(false);
  });

  it("updates LIBRARIAN dashboard preset to Arclivo Library Desk without generic planned text", () => {
    const preset = dashboardPresetRegistry.find((p) => p.key === "LIBRARIAN");
    expect(preset).toBeDefined();
    expect(preset?.label).toBe("Arclivo Library Desk");
    expect(preset?.description).toContain("/portal/library");
    expect(preset?.description.toLowerCase()).not.toContain("planned");
  });

  it("exposes functional Library Desk navigation + Employee Self-Service and zero admin entries", () => {
    const keys = ALL_LIBRARIAN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    expect(keys).toContain("dashboard");
    expect(keys).toContain("catalog");
    expect(keys).toContain("copies");
    expect(keys).toContain("issue");
    expect(keys).toContain("reservations");
    expect(keys).toContain("members");
    expect(keys).toContain("policies");
    expect(keys).toContain("employee");
    expect(keys).toContain("profile");
    expect(keys).toContain("settings");

    for (const forbidden of ["setup", "branding", "billing", "users", "roles", "website", "hr", "admissions"]) {
      expect(keys.some((k) => k.includes(forbidden))).toBe(false);
    }
  });

  it("handles active route matching, page titles, greetings, dates, and Hindi labels", () => {
    const desk = ALL_LIBRARIAN_NAV_GROUPS[0]!.items[0]!;
    expect(isLibrarianNavItemActive(desk, "/portal/library")).toBe(true);
    expect(isLibrarianNavItemActive(desk, "/portal/library/catalog")).toBe(false);

    const settings = ALL_LIBRARIAN_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === "settings")!;
    expect(isLibrarianNavItemActive(settings, "/portal/account/preferences/notifications")).toBe(true);
    expect(isLibrarianNavItemActive(settings, "/portal/account/security")).toBe(true);

    expect(resolveLibrarianPageTitle("/portal/library")).toBe("Library Desk");
    expect(resolveLibrarianPageTitle("/portal/library/catalog")).toBe("Book Catalog");
    expect(resolveLibrarianPageTitle("/portal/library/issue")).toBe("Issue & Return");
    expect(resolveLibrarianPageTitle("/portal/employee")).toBe("Employee Self-Service");

    expect(getLibraryGreetingKey("Asia/Kolkata", new Date("2026-12-20T03:00:00Z"))).toBe("Good morning");
    expect(getLibraryGreetingKey("Asia/Kolkata", new Date("2026-12-20T08:00:00Z"))).toBe("Good afternoon");
    expect(getLibraryGreetingKey("Asia/Kolkata", new Date("2026-12-20T14:00:00Z"))).toBe("Good evening");
    expect(formatLibraryDate("2026-12-20")).toContain("20");
    expect(LIBRARIAN_HINDI_LABELS["Library Desk"]).toBe("पुस्तकालय डेस्क");
    expect(LIBRARIAN_HINDI_LABELS["Issue Book"]).toBe("पुस्तक निर्गमित करें");
  });
});
