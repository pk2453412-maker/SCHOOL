import { describe, expect, it } from "vitest";
import { getQaFeatureKeyForModule, planQaChanges } from "./change-selection";
import { QA_PROFILE_IDS } from "./profile-registry";

describe("reviewed QA changed-file selection", () => {
  it("selects website source suites and reports browser gaps", () => {
    const plan = planQaChanges(["packages/website-builder/src/renderer.tsx"]);
    expect(plan.selectedProfileIds).toEqual([
      "website-builder",
      "accessibility-source",
      "visual-primitives",
    ]);
    expect(plan.affectedModules).toContain("website.templates");
    expect(plan.unavailableSuites).toContain("browser-template-screenshots");
    expect(plan.confidence).toBe("REVIEWED_RULES");
  });

  it("broadens unknown and database changes to all approved source suites", () => {
    const unknown = planQaChanges(["apps/web/src/server/new-area/index.ts"]);
    expect(unknown.broadenedToAllRegisteredProfiles).toBe(true);
    expect(unknown.selectedProfileIds).toEqual(QA_PROFILE_IDS);
    expect(unknown.unavailableSuites).toContain("changed-file-module-map");

    const database = planQaChanges(["packages/database/prisma/schema.prisma"]);
    expect(database.selectedProfileIds).toEqual(QA_PROFILE_IDS);
    expect(database.unavailableSuites).toContain("isolated-migration-chain");
  });

  it("selects the mobile foundation and student profiles for mobile and contract changes", () => {
    const mobilePlan = planQaChanges(["apps/mobile/src/api/session-client.ts"]);
    expect(mobilePlan.selectedProfileIds).toEqual(["mobile-foundation"]);
    expect(mobilePlan.confidence).toBe("REVIEWED_RULES");

    const studentPlan = planQaChanges(["apps/mobile/app/(student)/index.tsx"]);
    expect(studentPlan.selectedProfileIds).toEqual(["mobile-student", "mobile-foundation"]);
    expect(studentPlan.confidence).toBe("REVIEWED_RULES");

    const parentPlan = planQaChanges(["apps/mobile/app/(parent)/fees.tsx"]);
    expect(parentPlan.selectedProfileIds).toEqual(["mobile-parent", "mobile-foundation"]);

    const teacherPlan = planQaChanges(["apps/mobile/app/(teacher)/attendance.tsx"]);
    expect(teacherPlan.selectedProfileIds).toEqual(["mobile-teacher", "mobile-foundation"]);
  });

  it("selects library contracts while retaining mobile, parent and browser coverage boundaries", () => {
    const library = planQaChanges(["packages/library/src/circulation/index.ts"]);
    expect(library.selectedProfileIds).toEqual(["librarian"]);
    expect(library.unavailableSuites).toContain("library-erp-integration");
    expect(library.unavailableSuites).toContain("library-browser-journey");
    expect(getQaFeatureKeyForModule("library")).toBe("library");
    expect(planQaChanges(["apps/mobile/app/(librarian)/scan.tsx"]).selectedProfileIds).toEqual([
      "librarian",
      "mobile-foundation",
    ]);
    expect(
      planQaChanges(["apps/web/src/app/api/v1/school/self-service/parent/library/route.ts"])
        .selectedProfileIds,
    ).toEqual(["librarian", "mobile-parent"]);
  });

  it("does not queue unregistered levels as if implemented", () => {
    const plan = planQaChanges(["packages/students/src/index.ts"], "QUICK_SMOKE");
    expect(plan.levelAvailable).toBe(false);
    expect(plan.unavailableSuites).toContain("application-startup-smoke");
    expect(plan.executionRequiresVerifiedQaEnvironment).toBe(true);
  });

  it("rejects traversal and absolute paths from selection input", () => {
    const plan = planQaChanges(["../.env", "C:/secret.env", "packages/students/src/index.ts"]);
    expect(plan.changedFiles).toEqual(["packages/students/src/index.ts"]);
  });

  it("maps only reviewed module keys to feature coverage", () => {
    expect(getQaFeatureKeyForModule("website.pages")).toBe("website-builder");
    expect(getQaFeatureKeyForModule("administration")).toBeNull();
    expect(getQaFeatureKeyForModule(null)).toBeNull();
  });
});
