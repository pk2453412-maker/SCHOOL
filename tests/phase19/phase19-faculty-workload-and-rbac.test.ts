import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase19Mocks, __setMockActor, __setMockTx } from "./db-mock";
import { defaultRoleTemplates, getPermissionDefinition } from "@arclivo/permissions";
import { erpModuleRegistry, evaluateERPModuleAccess } from "@/features/navigation/erp-module-registry";
import {
  assignClassTeacher,
  stageAcademicImport,
  upsertTeacherAssignment,
} from "@/server/academics/academics-faculty-calendar.service";
import { listAcademicClasses } from "@/server/academics/academics-structure.service";

vi.mock("@/server/authorization-context", () => import("./db-mock"));
vi.mock("@/server/workspace/workspace.service", () => import("./db-mock"));

const authorizedBranch = "00000000-0000-4000-8000-000000000101";
const unauthorizedBranch = "00000000-0000-4000-8000-000000000999";
const sessionId = "00000000-0000-4000-8000-000000000201";

describe("Phase 19 Faculty Governance, RBAC Boundaries, Branch Isolation & Safe Imports", () => {
  beforeEach(() => {
    __resetPhase19Mocks();
  });

  it("activates Phase 19 modules (and Phase 20 attendance) while leaving Fees, Homework, Exams, and Payroll strictly PLANNED", () => {
    expect(getPermissionDefinition("classes.view")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("timetable.generate")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("academics.allocate_students")?.status).toBe("IMPLEMENTED");

    expect(getPermissionDefinition("attendance.view")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("fees.view")?.status).toBe("PLANNED");
    expect(getPermissionDefinition("examinations.view")?.status).toBe("PLANNED");
    expect(getPermissionDefinition("homework.view")?.status).toBe("PLANNED");
    expect(getPermissionDefinition("payroll.view")?.status).toBe("PLANNED");

    const ttMod = erpModuleRegistry.find((m) => m.key === "academics.timetable")!;
    const hwMod = erpModuleRegistry.find((m) => m.key === "academics.homework")!;
    expect(ttMod.implementationStatus).toBe("AVAILABLE");
    expect(hwMod.implementationStatus).toBe("PLANNED");

    const branchAdmin = defaultRoleTemplates.find((r) => r.key === "BRANCH_ADMIN")!;
    expect(branchAdmin.permissions.every((p) => !p.scopes.includes("SCHOOL"))).toBe(true);

    const noSubTt = evaluateERPModuleAccess(ttMod, {
      schoolStatus: "ACTIVE",
      permissions: new Set(["timetable.view"]),
      enabledFeatures: new Set(),
    });
    expect(noSubTt.availability).toBe("SUBSCRIPTION_RESTRICTED");
  });

  it("blocks branch-scoped users from reading or mutating unassigned branches", async () => {
    __setMockActor({
      hasSchoolWideAccess: false,
      authorizedBranchIds: [authorizedBranch],
    });
    __setMockTx({});

    await expect(listAcademicClasses({ branchId: unauthorizedBranch })).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("rejects inactive teachers on assignment and keeps class-teacher assignments free of RBAC escalation", async () => {
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "employees"')) {
          return [{ id: randomUUID(), status: "RESIGNED" }];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    await expect(
      upsertTeacherAssignment({
        branchId: authorizedBranch,
        academicSessionId: sessionId,
        employeeId: randomUUID(),
        academicClassId: randomUUID(),
        sectionId: randomUUID(),
        subjectId: randomUUID(),
        requiredWeeklyPeriods: 4,
        effectiveFrom: "2026-04-01",
      }),
    ).rejects.toMatchObject({ code: "EMPLOYEE_INACTIVE", status: 422 });

    const roleSqlExecuted: string[] = [];
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        return [];
      },
      $executeRaw: async (strings: TemplateStringsArray) => {
        roleSqlExecuted.push(strings.join(" "));
        return 1;
      },
    });

    const res = await assignClassTeacher({
      branchId: authorizedBranch,
      academicSessionId: sessionId,
      sectionId: randomUUID(),
      employeeId: randomUUID(),
      role: "PRIMARY",
      effectiveFrom: "2026-04-01",
      reason: "Assigned for 2026-27 academic homeroom",
    });
    expect(res.rbacEscalationApplied).toBe(false);
    expect(roleSqlExecuted.some((q) => q.includes("school_role_assignments"))).toBe(false);
  });

  it("stages CSV bulk imports accurately while rejecting missing required columns", async () => {
    __setMockTx({
      $executeRaw: async () => 1,
    });

    const csvContent = "subject_code,subject_name,short_name\nMATH,Mathematics,Math\n,MissingCode,MC";
    const batch = await stageAcademicImport({
      scope: "SUBJECTS",
      fileName: "subjects.csv",
      fileType: "csv",
      contentBytes: Buffer.from(csvContent, "utf8"),
      branchId: authorizedBranch,
      academicSessionId: sessionId,
    });
    expect(batch.totalRows).toBe(2);
    expect(batch.validRows).toBe(1);
    expect(batch.invalidRows).toBe(1);
  });
});
