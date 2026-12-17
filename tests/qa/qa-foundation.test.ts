import { describe, expect, it } from "vitest";
import {
  QA_ACKNOWLEDGEMENT,
  QA_DATABASE_MARKER,
  discoverRoleRegistry,
  normalizeVitestStatus,
  routeFromAppFile,
  routePatternMatches,
  stableRouteFeatureId,
  validateQaEnvironment,
  verifyPostgresIsolation,
} from "../../scripts/qa/core.mjs";

const safeBase = {
  QA_ENVIRONMENT: "isolated-test",
  QA_ACKNOWLEDGEMENT,
  QA_EXTERNAL_SERVICES: "disabled",
  QA_EMAIL_MODE: "record",
  QA_PAYMENT_MODE: "sandbox",
  QA_PUBLISH_MODE: "dry-run",
  QA_DATABASE_MARKER,
  QA_STORAGE_ROOT: "storage/qa",
};

describe("QA environment safety", () => {
  it("QA-SAFETY-001 accepts an explicitly isolated, side-effect-disabled environment", () => {
    expect(validateQaEnvironment(safeBase).safe).toBe(true);
  });

  it("QA-SAFETY-002 rejects an absent environment marker even when NODE_ENV is test", () => {
    const result = validateQaEnvironment({
      ...safeBase,
      QA_ENVIRONMENT: undefined,
      NODE_ENV: "test",
    });
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("QA_ENVIRONMENT");
  });

  it("QA-SAFETY-003 rejects production-style or unallowlisted database targets", () => {
    const result = validateQaEnvironment(
      {
        ...safeBase,
        QA_DATABASE_NAME: "arclivo_qa",
        QA_DATABASE_PORT: "55433",
        QA_DATABASE_ALLOWED_HOSTS: "127.0.0.1",
        QA_DATABASE_INSTANCE_ID: "arclivo-qa-local",
        QA_DATABASE_URL: "postgresql://arclivo_app_runtime:test@prod.db.example:55433/arclivo_qa",
      },
      { requireDatabase: true },
    );
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("host is not on QA_DATABASE_ALLOWED_HOSTS");
  });

  it("QA-SAFETY-004 rejects ambiguous database configuration and live delivery credentials", () => {
    const result = validateQaEnvironment({
      ...safeBase,
      DATABASE_URL: "postgresql://app:secret@127.0.0.1:55432/arclivo_school",
      RESEND_API_KEY: "configured",
    });
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("Default database variable DATABASE_URL");
    expect(result.errors.join(" ")).toContain("provider credential is set");
  });

  it("QA-SAFETY-005 rejects storage paths outside the approved QA root", () => {
    const result = validateQaEnvironment({
      ...safeBase,
      QA_STORAGE_ROOT: "../../private-documents",
    });
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("inside storage/qa");
  });

  it("QA-SAFETY-006 requires a real QA marker when database suites are requested", () => {
    const result = validateQaEnvironment(safeBase, { requireDatabase: true });
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("QA_DATABASE_URL is required for database-backed QA");
  });

  it("QA-SAFETY-007 refuses an unapproved target before opening a database connection", async () => {
    const result = await verifyPostgresIsolation({
      ...safeBase,
      QA_DATABASE_NAME: "arclivo_qa",
      QA_DATABASE_PORT: "55433",
      QA_DATABASE_ALLOWED_HOSTS: "127.0.0.1",
      QA_DATABASE_INSTANCE_ID: "arclivo-qa-local",
      QA_DATABASE_URL: "postgresql://arclivo_app_runtime:test@prod.db.example:55433/arclivo_qa",
    });
    expect(result.safe).toBe(false);
    expect(result.errors?.join(" ")).toContain("host is not on QA_DATABASE_ALLOWED_HOSTS");
  });

  it("QA-SAFETY-008 rejects a non-loopback application target", () => {
    const result = validateQaEnvironment(
      {
        ...safeBase,
        QA_APP_ORIGIN: "https://school.example",
        QA_APP_ALLOWED_ORIGINS: "https://school.example",
        QA_AUTH_SECRET: "local-test-secret-that-is-at-least-thirty-two-characters",
      },
      { requireApplication: true },
    );
    expect(result.safe).toBe(false);
    expect(result.errors.join(" ")).toContain("loopback origin on port 3001");
  });
});

describe("route and role discovery helpers", () => {
  it("QA-DISCOVERY-001 removes route groups and normalizes dynamic segments", () => {
    const route = routeFromAppFile(
      "C:/workspace/apps/web/src/app/(school)/portal/students/[studentId]/page.tsx",
      "C:/workspace/apps/web/src/app",
    );
    expect(route?.route).toBe("/portal/students/:studentId");
    expect(route?.routeGroups).toEqual(["(school)"]);
  });

  it("QA-DISCOVERY-002 generates stable identifiers from route paths", () => {
    expect(stableRouteFeatureId({ route: "/portal/students/:studentId", kind: "PAGE" })).toBe(
      "WEB_PORTAL__STUDENTS__PARAM_STUDENT_ID",
    );
    expect(stableRouteFeatureId({ route: "/api/v1/students/:studentId", kind: "API" })).toBe(
      "API_API__V1__STUDENTS__PARAM_STUDENT_ID",
    );
  });

  it("QA-DISCOVERY-003 keeps different slash and hyphen routes distinct", () => {
    const attendanceReports = stableRouteFeatureId({
      route: "/portal/attendance-reports",
      kind: "PAGE",
    });
    const nestedAttendanceReports = stableRouteFeatureId({
      route: "/portal/attendance/reports",
      kind: "PAGE",
    });
    expect(attendanceReports).not.toBe(nestedAttendanceReports);
    expect(stableRouteFeatureId({ route: "/portal/employee-attendance", kind: "PAGE" })).not.toBe(
      stableRouteFeatureId({ route: "/portal/employee/attendance", kind: "PAGE" }),
    );
  });

  it("QA-DISCOVERY-004 matches dynamic and optional catch-all page routes", () => {
    expect(
      routePatternMatches("/portal/reports/builder/:reportId", "/portal/reports/builder/new"),
    ).toBe(true);
    expect(routePatternMatches("/portal/website/cms/*section?", "/portal/website/cms")).toBe(true);
    expect(
      routePatternMatches("/portal/website/cms/*section?", "/portal/website/cms/notices"),
    ).toBe(true);
    expect(routePatternMatches("/portal/reports/builder/:reportId", "/portal/reports")).toBe(false);
  });

  it("QA-ROLE-001 discovers supported roles from the authorization source", async () => {
    const roles = await discoverRoleRegistry();
    expect(roles.length).toBeGreaterThan(0);
    expect(roles.some((role) => role.key === "SUPER_ADMIN" && role.context === "PLATFORM")).toBe(
      true,
    );
    expect(roles.some((role) => role.key === "PARENT" && role.context === "SCHOOL")).toBe(true);
    expect(roles.find((role) => role.key === "SUPER_ADMIN")?.grants.length).toBeGreaterThan(0);
  });
});

describe("QA result status normalization", () => {
  it("QA-REPORT-001 preserves pass, failure, and skipped outcomes from Vitest", () => {
    expect(normalizeVitestStatus("passed")).toBe("passed");
    expect(normalizeVitestStatus("failed")).toBe("failed");
    expect(normalizeVitestStatus("skipped")).toBe("skipped");
    expect(normalizeVitestStatus("pending")).toBe("skipped");
  });
});
