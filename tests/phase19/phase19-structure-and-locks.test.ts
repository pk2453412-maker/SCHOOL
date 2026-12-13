import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase19Mocks, __setMockTx, recordedAuditEvents } from "./db-mock";
import { createPeriodTemplateSchema } from "@arclivo/academics/schemas";
import {
  bulkAllocateStudentSections,
  copyAcademicSessionConfiguration,
  createAcademicClass,
} from "@/server/academics/academics-structure.service";
import { enrollStudentSubjects } from "@/server/academics/academics-faculty-calendar.service";

vi.mock("@/server/authorization-context", () => import("./db-mock"));
vi.mock("@/server/workspace/workspace.service", () => import("./db-mock"));

const branchId = "00000000-0000-4000-8000-000000000101";
const lockedSessionId = "00000000-0000-4000-8000-000000000299";
const activeSessionId = "00000000-0000-4000-8000-000000000201";
const gradeId = randomUUID();
const classId = randomUUID();
const secAId = randomUUID();
const secBId = randomUUID();

describe("Phase 19 Structure, Session Locks, Allocation Capacity & Group Validation", () => {
  beforeEach(() => {
    __resetPhase19Mocks();
  });

  it("blocks academic mutations inside locked or archived academic sessions", async () => {
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: lockedSessionId, name: "2024-25 (Locked)", status: "COMPLETED", is_locked: true }];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    await expect(
      createAcademicClass({
        branchId,
        academicSessionId: lockedSessionId,
        gradeLevelId: gradeId,
        code: "VIII",
        name: "Class VIII",
      }),
    ).rejects.toMatchObject({ code: "SESSION_LOCKED", status: 409 });
  });

  it("rejects section allocation beyond capacity and assigns roll numbers cleanly under balanced allocation", async () => {
    const enr1 = randomUUID();
    const enr2 = randomUUID();
    const enr3 = randomUUID();
    const executedSql: string[] = [];

    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray, ...vals: unknown[]) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: activeSessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "academic_classes"')) {
          return [{ id: classId, name: "Class VIII" }];
        }
        if (sql.includes('FROM "class_sections"')) {
          return [
            { id: secAId, code: "A", name: "Section A", max_capacity: 2 },
            { id: secBId, code: "B", name: "Section B", max_capacity: 2 },
          ];
        }
        if (sql.includes('FROM "student_enrollments"')) {
          const secName = vals[4];
          return [{ cnt: secName === "Section A" ? 2n : 1n }]; // A is full (2/2), B has 1/2
        }
        if (sql.includes('UPDATE "student_enrollments"')) {
          return [{ id: enr1, student_id: randomUUID(), class_name: "Class VIII", section_name: "Section B" }];
        }
        return [];
      },
      $executeRaw: async (strings: TemplateStringsArray) => {
        executedSql.push(strings.join(" "));
        return 1;
      },
    });

    // Placing 1 student should choose Section B automatically (1/2 -> 2/2)
    const okRes = await bulkAllocateStudentSections({
      branchId,
      academicSessionId: activeSessionId,
      academicClassId: classId,
      mode: "AUTO_BALANCED_CAPACITY",
      studentEnrollmentIdsForAuto: [enr1],
    });
    expect("allocatedCount" in okRes && okRes.allocatedCount).toBe(1);
    expect(okRes.allocations[0]?.sectionName).toBe("Section B");
    expect(okRes.allocations[0]?.rollNumber).toBe("02");

    // Trying to auto-place 2 students into 1 remaining seat must reject cleanly!
    await expect(
      bulkAllocateStudentSections({
        branchId,
        academicSessionId: activeSessionId,
        academicClassId: classId,
        mode: "AUTO_BALANCED_CAPACITY",
        studentEnrollmentIdsForAuto: [enr2, enr3],
      }),
    ).rejects.toMatchObject({ code: "SECTION_CAPACITY_EXCEEDED", status: 409 });
  });

  it("enforces subject group min/max and incompatible combination rules server-side", async () => {
    const subBio = randomUUID();
    const subEco = randomUUID();
    const subCs = randomUUID();

    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: activeSessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "subject_groups"')) {
          return [
            {
              id: randomUUID(),
              name: "Senior Elective Group",
              min_selections: 1,
              max_selections: 2,
              subject_ids: [subBio, subEco, subCs],
              incompatible_pairs: [[subBio, subCs]],
            },
          ];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    await expect(
      enrollStudentSubjects({
        branchId,
        academicSessionId: activeSessionId,
        studentId: randomUUID(),
        studentEnrollmentId: randomUUID(),
        subjectIds: [subBio, subCs],
      }),
    ).rejects.toMatchObject({ code: "INCOMPATIBLE_SUBJECT_COMBINATION", status: 422 });
  });

  it("rejects overlapping period template intervals and never copies historical student enrollments across sessions", async () => {
    expect(() =>
      createPeriodTemplateSchema.parse({
        branchId,
        academicSessionId: activeSessionId,
        shiftId: randomUUID(),
        name: "Invalid Overlapping Template",
        slots: [
          { periodOrder: 1, code: "P1", label: "P1", startTime: "08:00", endTime: "08:45", slotType: "TEACHING" },
          { periodOrder: 2, code: "P2", label: "P2", startTime: "08:30", endTime: "09:15", slotType: "TEACHING" },
        ],
      }),
    ).toThrow(/Overlapping period intervals/);

    const copyQueries: string[] = [];
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        copyQueries.push(sql);
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: activeSessionId, name: "2027-28", status: "PLANNED", is_locked: false }];
        }
        if (sql.includes('FROM "academic_classes"')) {
          return [{ id: classId, branch_id: branchId, grade_level_id: gradeId, stream_id: null, shift_id: null, code: "VIII", name: "Class VIII", display_order: 1, max_capacity: 120 }];
        }
        if (sql.includes('INSERT INTO "academic_classes"')) {
          return [{ id: randomUUID() }];
        }
        return [];
      },
      $executeRaw: async (strings: TemplateStringsArray) => {
        copyQueries.push(strings.join(" "));
        return 1;
      },
    });

    const summary = await copyAcademicSessionConfiguration({
      sourceSessionId: randomUUID(),
      targetSessionId: activeSessionId,
      copyClassesAndSections: true,
      copyCurriculums: true,
      copyPeriodTemplates: true,
    });
    expect(summary.copiedClasses).toBe(1);
    expect(copyQueries.some((q) => q.includes("student_enrollments"))).toBe(false);
    expect(recordedAuditEvents.some((e) => e.action === "academics.session_config_copied")).toBe(true);
  });
});
