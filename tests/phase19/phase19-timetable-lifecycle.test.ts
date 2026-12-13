import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase19Mocks, __setMockTx, recordedAuditEvents } from "./db-mock";
import { getStorageRoot } from "@arclivo/storage";
import {
  createTimetableOverrideAndSubstitute,
  publishTimetableVersion,
  saveTimetableVersionEntries,
} from "@/server/academics/academics-timetable.service";

vi.mock("@/server/authorization-context", () => import("./db-mock"));
vi.mock("@/server/workspace/workspace.service", () => import("./db-mock"));

const schoolId = "00000000-0000-4000-8000-000000000010";
const branchId = "00000000-0000-4000-8000-000000000101";
const sessionId = "00000000-0000-4000-8000-000000000201";
const timetableId = randomUUID();
const versionId = randomUUID();
const slotId = randomUUID();
const tmplId = randomUUID();
const shiftId = randomUUID();
const classId = randomUUID();
const secAId = randomUUID();
const secBId = randomUUID();
const subId = randomUUID();
const teacher1Id = randomUUID();
const teacher2Id = randomUUID();
const roomId = randomUUID();

describe("Phase 19 Timetable Optimistic Locking, Publication Gate, Immutable Snapshots & Substitutes", () => {
  beforeEach(() => {
    __resetPhase19Mocks();
  });

  afterAll(async () => {
    await rm(join(getStorageRoot(), "private", "schools", schoolId), { recursive: true, force: true });
  });

  it("blocks stale lockVersion edits and direct mutations to immutable published versions", async () => {
    __setMockTx({
      $queryRaw: async () => [
        {
          id: versionId,
          timetable_id: timetableId,
          branch_id: branchId,
          academic_session_id: sessionId,
          status: "PUBLISHED",
          is_immutable: true,
          lock_version: 2,
        },
      ],
    });

    await expect(
      saveTimetableVersionEntries(timetableId, {
        versionId,
        expectedLockVersion: 2,
        entries: [],
      }),
    ).rejects.toMatchObject({ code: "IMMUTABLE_VERSION", status: 409 });

    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        return [
          {
            id: versionId,
            timetable_id: timetableId,
            branch_id: branchId,
            academic_session_id: sessionId,
            status: "DRAFT",
            is_immutable: false,
            lock_version: 5,
          },
        ];
      },
    });

    await expect(
      saveTimetableVersionEntries(timetableId, {
        versionId,
        expectedLockVersion: 4,
        entries: [],
      }),
    ).rejects.toMatchObject({ code: "STALE_LOCK_VERSION", status: 409 });
  });

  it("rejects publication when unresolved hard conflicts exist and succeeds with PDF archival when conflict-free", async () => {
    // Case A: Teacher double-booked across secA and secB in same period -> HARD_CONFLICTS_EXIST
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "timetables" t')) {
          return [{
            id: timetableId, school_id: schoolId, branch_id: branchId, branch_name: "Main",
            academic_session_id: sessionId, session_name: "2026-27", shift_id: shiftId,
            name: "Master Timetable", school_name: "St. Xavier Academy",
            effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
          }];
        }
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "timetable_versions"')) {
          return [{ id: versionId, version_number: 1, status: "APPROVED" }];
        }
        if (sql.includes('FROM "timetable_entries"')) {
          return [
            {
              id: randomUUID(), branch_id: branchId, shift_id: shiftId, period_template_id: tmplId, period_slot_id: slotId,
              weekday: 1, start_time: "08:15", end_time: "09:00", start_minute: 495, end_minute: 540,
              academic_class_id: classId, section_id: secAId, teaching_group_id: null,
              subject_id: subId, subject_code: "MATH", subject_name: "Math",
              primary_teacher_employee_id: teacher1Id, co_teacher_employee_ids: [],
              classroom_id: roomId, room_policy: "FIXED_HOMEROOM", activity_type: "THEORY",
              effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
              is_locked: false, slot_type: "TEACHING", is_schedulable_teaching: true, period_order: 1,
            },
            {
              id: randomUUID(), branch_id: branchId, shift_id: shiftId, period_template_id: tmplId, period_slot_id: slotId,
              weekday: 1, start_time: "08:15", end_time: "09:00", start_minute: 495, end_minute: 540,
              academic_class_id: classId, section_id: secBId, teaching_group_id: null,
              subject_id: subId, subject_code: "MATH", subject_name: "Math",
              primary_teacher_employee_id: teacher1Id, co_teacher_employee_ids: [],
              classroom_id: roomId, room_policy: "FIXED_HOMEROOM", activity_type: "THEORY",
              effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
              is_locked: false, slot_type: "TEACHING", is_schedulable_teaching: true, period_order: 1,
            },
          ];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    await expect(publishTimetableVersion(timetableId, versionId)).rejects.toMatchObject({
      code: "HARD_CONFLICTS_EXIST",
      status: 422,
    });

    // Case B: Clean single conflict-free entry -> publishes & creates VPS PDF asset!
    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "timetables" t')) {
          return [{
            id: timetableId, school_id: schoolId, branch_id: branchId, branch_name: "Main",
            academic_session_id: sessionId, session_name: "2026-27", shift_id: shiftId,
            name: "Master Timetable", school_name: "St. Xavier Academy",
            effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
          }];
        }
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "timetable_versions"')) {
          return [{ id: versionId, version_number: 1, status: "APPROVED" }];
        }
        if (sql.includes('FROM "timetable_entries"')) {
          return [
            {
              id: randomUUID(), branch_id: branchId, shift_id: shiftId, period_template_id: tmplId, period_slot_id: slotId,
              weekday: 1, start_time: "08:15", end_time: "09:00", start_minute: 495, end_minute: 540,
              academic_class_id: classId, section_id: secAId, teaching_group_id: null,
              subject_id: subId, subject_code: "MATH", subject_name: "Math",
              primary_teacher_employee_id: teacher1Id, co_teacher_employee_ids: [],
              classroom_id: roomId, room_policy: "FIXED_HOMEROOM", activity_type: "THEORY",
              effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
              is_locked: false, slot_type: "TEACHING", is_schedulable_teaching: true, period_order: 1,
            },
          ];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    const pub = await publishTimetableVersion(timetableId, versionId, "Approved Term 1");
    expect(pub.pdfFileAssetId).toMatch(/^[0-9a-f-]{36}$/);
    expect(pub.snapshotHash).toHaveLength(64);
    expect(recordedAuditEvents.some((e) => e.action === "academics.timetable_published")).toBe(true);
  });

  it("blocks unavailable substitute teachers while preserving immutable base entries for valid date overrides", async () => {
    const entryId = randomUUID();
    const unavailableSubId = teacher2Id;
    const freeSubId = randomUUID();

    __setMockTx({
      $queryRaw: async (strings: TemplateStringsArray) => {
        const sql = strings.join(" ");
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: sessionId, name: "2026-27", status: "ACTIVE", is_locked: false }];
        }
        if (sql.includes('FROM "employees"')) {
          return [
            { id: teacher1Id, display_name: "Regular Teacher", status: "ACTIVE" },
            { id: unavailableSubId, display_name: "Busy/Blocked Sub", status: "ACTIVE" },
            { id: freeSubId, display_name: "Free Qualified Sub", status: "ACTIVE" },
          ];
        }
        if (sql.includes('FROM "teacher_availabilities"')) {
          return [
            {
              employee_id: unavailableSubId,
              branch_id: branchId,
              weekday: 1,
              start_minute: 495,
              end_minute: 540,
              availability_type: "UNAVAILABLE",
              is_hard_constraint: true,
            },
          ];
        }
        if (sql.includes('FROM "timetable_entries"') && sql.includes('te."id"')) {
          return [];
        }
        if (sql.includes('FROM "timetable_entries"')) {
          return [
            {
              id: entryId, branch_id: branchId, academic_session_id: sessionId, shift_id: shiftId,
              period_template_id: tmplId, period_slot_id: slotId, weekday: 1, start_time: "08:15", end_time: "09:00",
              start_minute: 495, end_minute: 540, academic_class_id: classId, section_id: secAId,
              subject_id: subId, primary_teacher_employee_id: teacher1Id, classroom_id: roomId,
              effective_from: new Date("2026-04-01"), effective_to: new Date("2027-03-31"),
            },
          ];
        }
        return [];
      },
      $executeRaw: async () => 1,
    });

    await expect(
      createTimetableOverrideAndSubstitute({
        timetableId,
        versionId,
        baseEntryId: entryId,
        overrideDate: "2026-05-04",
        overrideType: "SUBSTITUTE_TEACHER",
        substituteTeacherEmployeeId: unavailableSubId,
        reason: "Faculty workshop cover",
      }),
    ).rejects.toMatchObject({ code: "SUBSTITUTE_TEACHER_UNAVAILABLE", status: 422 });

    const validOverride = await createTimetableOverrideAndSubstitute({
      timetableId,
      versionId,
      baseEntryId: entryId,
      overrideDate: "2026-05-04",
      overrideType: "SUBSTITUTE_TEACHER",
      substituteTeacherEmployeeId: freeSubId,
      reason: "Faculty workshop cover",
    });
    expect(validOverride.baseEntryPreserved).toBe(true);
    expect(validOverride.substituteAssignmentId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
