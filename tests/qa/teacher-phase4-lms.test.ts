import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const outboxCalls = vi.hoisted(() => [] as Array<Record<string, unknown>>);
const classSectionsMap = vi.hoisted(() => new Map<string, Record<string, unknown>>());

const tenantMock = vi.hoisted(() => ({
  wrap: async () => {
    const base = await import("../phase23/db-mock");
    return {
      ...base,
      withTenantTransaction: async (
        prisma: unknown,
        ctx: { schoolId: string },
        op: (tx: Record<string, unknown>) => Promise<unknown>,
      ) =>
        base.withTenantTransaction(prisma, ctx, async (rawTx) => {
          const tx = rawTx as Record<string, unknown>;
          tx.classSection = {
            findFirst: async (args?: { where?: Record<string, unknown> }) => {
              for (const row of classSectionsMap.values()) {
                if (row.schoolId !== ctx.schoolId) continue;
                if (args?.where?.id && row.id !== args.where.id) continue;
                if (args?.where?.academicClassId && row.academicClassId !== args.where.academicClassId) {
                  continue;
                }
                return { ...row };
              }
              return null;
            },
            findMany: async () => [...classSectionsMap.values()],
          };
          tx.classTeacherAssignment = {
            findMany: async () => [],
            findFirst: async () => null,
          };
          const attachBulkOps = (
            delegateName:
              | "assignment"
              | "assignmentVersion"
              | "assignmentAttachment"
              | "assignmentAudience"
              | "submissionAttachment",
            mapRef: Map<string, Record<string, unknown>>,
          ) => {
            const del = tx[delegateName] as Record<string, (...a: unknown[]) => Promise<unknown>>;
            const matchesWhere = (row: Record<string, unknown>, where: Record<string, unknown> = {}) => {
              for (const [k, v] of Object.entries(where)) {
                if (v === undefined) continue;
                if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
                  const ops = v as Record<string, unknown>;
                  if ("lte" in ops && ops.lte instanceof Date) {
                    if (!(row[k] instanceof Date) || (row[k] as Date) > ops.lte) return false;
                  } else if ("not" in ops) {
                    if (ops.not === null && row[k] === null) return false;
                    if (ops.not !== null && row[k] === ops.not) return false;
                  }
                } else if (row[k] !== v) {
                  return false;
                }
              }
              return true;
            };
            del.updateMany = async (args: { where?: Record<string, unknown>; data?: Record<string, unknown> }) => {
              let count = 0;
              for (const [id, row] of mapRef.entries()) {
                if (matchesWhere(row, args?.where)) {
                  mapRef.set(id, { ...row, ...(args?.data ?? {}) });
                  count += 1;
                }
              }
              return { count };
            };
            del.deleteMany = async (args: { where?: Record<string, unknown> }) => {
              let count = 0;
              for (const [id, row] of mapRef.entries()) {
                if (matchesWhere(row, args?.where)) {
                  mapRef.delete(id);
                  count += 1;
                }
              }
              return { count };
            };
            del.delete = async (args: { where?: { id?: string; id_schoolId?: { id: string } } }) => {
              const id = args?.where?.id_schoolId?.id ?? args?.where?.id ?? "";
              const existing = mapRef.get(id) ?? null;
              mapRef.delete(id);
              return existing;
            };
          };
          attachBulkOps("assignment", base.dbStore.assignments);
          attachBulkOps("assignmentVersion", base.dbStore.assignmentVersions);
          attachBulkOps("assignmentAttachment", base.dbStore.assignmentAttachments);
          attachBulkOps("assignmentAudience", base.dbStore.assignmentAudiences);
          const wrapReadWithHydration = (
            delegateName: "digitalClassroom" | "assignment" | "assignmentSubmission" | "submissionAttachment",
            hydrator: (row: Record<string, unknown>) => Record<string, unknown>,
            customFindFirst?: (args?: Record<string, unknown>) => Promise<Record<string, unknown> | null>,
          ) => {
            const del = tx[delegateName] as Record<string, (...a: unknown[]) => Promise<unknown>>;
            const origFindMany = del.findMany;
            const origFindFirst = del.findFirst;
            const origFindFirstOrThrow = del.findFirstOrThrow;
            del.findMany = async (args?: unknown) => {
              const rows = ((await origFindMany(args)) as Array<Record<string, unknown>>) ?? [];
              return rows.map(hydrator);
            };
            del.findFirst = async (args?: Record<string, unknown>) => {
              if (customFindFirst) {
                const customRes = await customFindFirst(args);
                if (customRes !== undefined) return customRes;
              }
              const row = (await origFindFirst(args)) as Record<string, unknown> | null;
              return row ? hydrator(row) : null;
            };
            if (origFindFirstOrThrow) {
              del.findFirstOrThrow = async (args?: unknown) => {
                const row = (await origFindFirstOrThrow(args)) as Record<string, unknown>;
                return hydrator(row);
              };
            }
          };

          wrapReadWithHydration("digitalClassroom", (row) => {
            if (row.isActive === undefined) row.isActive = true;
            const sec = row.classSectionId
              ? classSectionsMap.get(String(row.classSectionId)) ?? null
              : null;
            return {
              ...row,
              classSection: sec ? { id: sec.id, name: sec.name } : null,
            };
          });

          const hydrateAssignmentRow = (row: Record<string, unknown>) => {
            const clr = row.classroomId
              ? base.dbStore.digitalClassrooms.get(String(row.classroomId)) ?? null
              : null;
            const clrSec = clr?.classSectionId
              ? classSectionsMap.get(String(clr.classSectionId)) ?? null
              : null;
            const audiences = [...base.dbStore.assignmentAudiences.values()].filter(
              (a) => a.assignmentId === row.id,
            );
            const attachments = [...base.dbStore.assignmentAttachments.values()].filter(
              (a) => a.assignmentId === row.id,
            );
            const subs = [...base.dbStore.assignmentSubmissions.values()].filter(
              (s) => s.assignmentId === row.id,
            );
            const rubricRow = row.rubricId
              ? base.dbStore.gradingRubrics.get(String(row.rubricId)) ?? null
              : null;
            const criteria = rubricRow
              ? [...base.dbStore.rubricCriteria.values()].filter((c) => c.rubricId === rubricRow.id)
              : [];
            return {
              ...row,
              school: { defaultTimezone: "Asia/Kolkata" },
              audiences,
              attachments,
              submissions: subs.map((s) => ({ id: s.id, status: s.status })),
              _count: { submissions: subs.length },
              rubric: rubricRow ? { ...rubricRow, criteria } : null,
              classroom: clr
                ? {
                    id: clr.id,
                    title: clr.title,
                    classSectionId: clr.classSectionId ?? null,
                    classSection: clrSec ? { id: clrSec.id, name: clrSec.name } : null,
                  }
                : null,
            };
          };

          wrapReadWithHydration("assignment", hydrateAssignmentRow);

          wrapReadWithHydration("assignmentSubmission", (row) => {
            const asg = row.assignmentId
              ? base.dbStore.assignments.get(String(row.assignmentId)) ?? null
              : null;
            return {
              ...row,
              assignment: asg ? hydrateAssignmentRow(asg) : row.assignment,
            };
          });

          wrapReadWithHydration(
            "submissionAttachment",
            (row) => row,
            async (args) => {
              const where = (args?.where ?? {}) as Record<string, unknown>;
              const stuIds = (
                ((where.submission as Record<string, unknown> | undefined)?.studentId as
                  | { in?: string[] }
                  | undefined)?.in ?? []
              );
              for (const att of base.dbStore.submissionAttachments.values()) {
                if (where.fileAssetId && att.fileAssetId !== where.fileAssetId) continue;
                const sub = base.dbStore.assignmentSubmissions.get(String(att.submissionId));
                if (stuIds.length > 0 && (!sub || !stuIds.includes(String(sub.studentId)))) {
                  continue;
                }
                return { ...att };
              }
              return null;
            },
          );

          // Respect student/course/classroom material scoping & hydrate courseEnrollments accurately
          const ceDel = tx.courseEnrollment as Record<string, (...a: unknown[]) => Promise<unknown>>;
          ceDel.findMany = async (args?: { where?: { studentId?: { in?: string[] } } }) => {
            const stuIds = args?.where?.studentId?.in ?? [];
            const out: Array<Record<string, unknown>> = [];
            for (const row of base.dbStore.courseEnrollments.values()) {
              if (row.schoolId !== ctx.schoolId || row.status !== "ACTIVE") continue;
              if (stuIds.length > 0 && !stuIds.includes(String(row.studentId))) continue;
              const course = base.dbStore.learningCourses.get(String(row.courseId));
              if (!course || course.status !== "PUBLISHED") continue;
              out.push({
                ...row,
                course: {
                  id: course.id,
                  branchId: course.branchId,
                  subjectId: course.subjectId,
                  classroomId: course.classroomId ?? null,
                },
              });
            }
            return out;
          };

          const afDel = tx.assignmentFeedback as Record<string, (...a: unknown[]) => Promise<unknown>>;
          const origAfFindFirst = afDel.findFirst;
          afDel.findFirst = async (args?: Record<string, unknown>) => {
            const where = (args?.where ?? {}) as Record<string, unknown>;
            if (where.fileAssetId) {
              for (const fb of base.dbStore.assignmentFeedbacks.values()) {
                if (fb.fileAssetId !== where.fileAssetId) continue;
                if (where.isPublished !== undefined && fb.isPublished !== where.isPublished) continue;
                return { ...fb };
              }
              return null;
            }
            return origAfFindFirst(args);
          };

          const lmDel = tx.learningMaterial as Record<string, (...a: unknown[]) => Promise<unknown>>;
          const origLmFindFirst = lmDel.findFirst;
          lmDel.findFirst = async (args?: Record<string, unknown>) => {
            const where = (args?.where ?? {}) as Record<string, unknown>;
            const idFilter = where.id as { in?: string[] } | undefined;
            if (idFilter && Array.isArray(idFilter.in) && idFilter.in.length === 0) {
              return null;
            }
            if (where.fileAssetId && Array.isArray(where.OR)) {
              const branches = where.OR as Array<{ branchId: string; subjectId: string; classroomId: string | null }>;
              for (const m of base.dbStore.learningMaterials.values()) {
                if (m.schoolId !== ctx.schoolId) continue;
                if (m.fileAssetId !== where.fileAssetId) continue;
                if (where.status && m.status !== where.status) continue;
                const matched = branches.some(
                  (b) =>
                    b.branchId === m.branchId &&
                    b.subjectId === m.subjectId &&
                    (b.classroomId ?? null) === (m.classroomId ?? null),
                );
                if (matched) return { ...m };
              }
              return null;
            }
            return origLmFindFirst(args);
          };

          // Auto-mark newly created digitalClassrooms active in mock store
          const dcDel = tx.digitalClassroom as Record<string, (...a: unknown[]) => Promise<unknown>>;
          const origDcCreate = dcDel.create;
          dcDel.create = async (args: { data?: Record<string, unknown> }) => {
            const created = (await origDcCreate({
              ...args,
              data: { isActive: true, ...(args?.data ?? {}) },
            })) as Record<string, unknown>;
            base.dbStore.digitalClassrooms.set(String(created.id), {
              ...created,
              isActive: true,
            });
            return { ...created, isActive: true };
          };
          return op(tx);
        }),
    };
  },
}));

vi.mock("@arclivo/database/client", () => import("../phase23/db-mock"));
vi.mock("../../packages/database/src/client", () => import("../phase23/db-mock"));
vi.mock("@arclivo/database/tenant", () => tenantMock.wrap());
vi.mock("../../packages/database/src/tenant", () => tenantMock.wrap());
vi.mock("../../packages/database/src/tenant/index", () => tenantMock.wrap());
vi.mock("@arclivo/database/audit", () => import("../phase23/db-mock"));
vi.mock("../../packages/database/src/audit/audit-service", () => import("../phase23/db-mock"));
vi.mock("@arclivo/database/features", () => import("../phase23/db-mock"));
vi.mock("../../packages/database/src/features/feature-entitlements", () => import("../phase23/db-mock"));
vi.mock("@arclivo/database/numbering", () => import("../phase23/db-mock"));
vi.mock("../../packages/database/src/numbering/number-series", () => import("../phase23/db-mock"));
vi.mock("@arclivo/permissions/server", () => import("../phase23/db-mock"));
vi.mock("../../packages/permissions/src/server", () => import("../phase23/db-mock"));
vi.mock("../../packages/permissions/src/index", () => import("../phase23/db-mock"));
vi.mock("@/server/authorization-context", () => import("../phase23/db-mock"));
vi.mock("@/server/workspace/workspace.service", () => import("../phase23/db-mock"));
vi.mock("@/server/communication/outbox-writer", () => ({
  enqueueCommunicationOutboxEventInTx: async (_tx: unknown, payload: Record<string, unknown>) => {
    outboxCalls.push(payload);
    return { id: `obx-${outboxCalls.length}` };
  },
}));
vi.mock("@arclivo/cache", () => ({
  invalidateSchoolDashboardCache: async () => undefined,
  invalidateSchoolLmsCache: async () => undefined,
}));
vi.mock("@arclivo/storage", () => import("../../packages/storage/src/index"));

import {
  ALL_LMS_OWNER_PERMISSIONS,
  BRANCH_A,
  SCHOOL_A,
  SESSION_A,
  dbStore,
  mockState,
  resetMockLmsDb,
} from "../phase23/db-mock";
import {
  createAssignmentOrHomework,
  deleteAssignmentDraft,
  gradeAndReleaseQuizAttempts,
  gradeOrReviewSubmission,
  listAndCreateQuestionBank,
  listAndCreateQuestionBanks,
  listAndCreateRubric,
  listAndManageQuizzes,
  listAssignments,
  publishHomeworkAssignment,
  publishQuiz,
  submitStudentAssignment,
  updateAssignmentDraftOrSettings,
} from "@/server/lms/lms-assignments-quizzes.service";
import {
  createDigitalClassroom,
  createLearningMaterial,
  recordSyllabusProgress,
  streamAuthorizedLmsFileAsset,
  updateOrArchiveLearningMaterial,
} from "@/server/lms/lms-content.service";
import { getStorageRoot } from "../../packages/storage/src/index";

const CLS_1 = "10000000-0000-4000-8000-000000000101";
const SEC_A = "10000000-0000-4000-8000-000000000201";
const SEC_B = "10000000-0000-4000-8000-000000000202";
const SUB_MATH = "10000000-0000-4000-8000-000000000301";
const STU_A = "10000000-0000-4000-8000-000000000401";
const STU_OTHER_SEC = "10000000-0000-4000-8000-000000000402";
const EMP_T1 = "10000000-0000-4000-8000-000000000501";
const USER_T1 = "user-teacher-1";
const USER_S1 = "user-student-1";
const USER_S_OTHER = "user-student-other";

async function writeTempStorageAsset(storageKey: string, content: string) {
  const fullPath = path.resolve(getStorageRoot(), storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, "utf8");
  return fullPath;
}

describe("Phase 4 Teacher Portal LMS Server Contracts & Security", () => {
  const createdTempFiles: string[] = [];

  beforeEach(() => {
    resetMockLmsDb();
    outboxCalls.length = 0;
    classSectionsMap.clear();

    mockState.userId = USER_T1;
    mockState.schoolId = SCHOOL_A;
    mockState.membershipId = "mem-teacher-1";
    mockState.linkedEmployeeId = EMP_T1;
    mockState.selfStudentId = null;
    mockState.roleKeys = ["TEACHER"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = ALL_LMS_OWNER_PERMISSIONS.map((permissionKey) => ({
      permissionKey,
      scopes: ["ASSIGNED"],
    }));

    dbStore.subjects.set(SUB_MATH, {
      id: SUB_MATH,
      schoolId: SCHOOL_A,
      name: "Mathematics",
      code: "MATH",
    });
    dbStore.academicClasses.set(CLS_1, {
      id: CLS_1,
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      name: "Grade 8",
    });
    classSectionsMap.set(SEC_A, {
      id: SEC_A,
      schoolId: SCHOOL_A,
      academicClassId: CLS_1,
      name: "Section A",
    });
    classSectionsMap.set(SEC_B, {
      id: SEC_B,
      schoolId: SCHOOL_A,
      academicClassId: CLS_1,
      name: "Section B",
    });
    dbStore.students.set(STU_A, {
      id: STU_A,
      schoolId: SCHOOL_A,
      firstName: "Aarav",
      lastName: "Sharma",
      admissionNumber: "ADM-101",
    });
    dbStore.students.set(STU_OTHER_SEC, {
      id: STU_OTHER_SEC,
      schoolId: SCHOOL_A,
      firstName: "Rohan",
      lastName: "Mehta",
      admissionNumber: "ADM-202",
    });
    dbStore.studentEnrollments.set("enr-a", {
      id: "enr-a",
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      className: "Grade 8",
      sectionId: SEC_A,
      sectionName: "Section A",
      studentId: STU_A,
      status: "ACTIVE",
    });
    dbStore.studentEnrollments.set("enr-b", {
      id: "enr-b",
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      className: "Grade 8",
      sectionId: SEC_B,
      sectionName: "Section B",
      studentId: STU_OTHER_SEC,
      status: "ACTIVE",
    });
    dbStore.teacherAcademicAssignments.set("ta-1", {
      id: "ta-1",
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      employeeId: EMP_T1,
      academicClassId: CLS_1,
      sectionId: SEC_A,
      subjectId: SUB_MATH,
      status: "ACTIVE",
      isActive: true,
    });
  });

  it("enforces scheduled assignment release, rubric total validation, student targeting scope, and attachment persistence", async () => {
    const clr = await createDigitalClassroom({
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      classSectionId: SEC_A,
      subjectId: SUB_MATH,
      title: "Grade 8 A Math",
    });

    const assetTeacherId = "10000000-0000-4000-8000-000000000901";
    dbStore.fileAssets.set(assetTeacherId, {
      id: assetTeacherId,
      schoolId: SCHOOL_A,
      category: "LMS",
      lifecycleStatus: "ACTIVE",
      storageKey: `private/schools/${SCHOOL_A}/lms/assignments/worksheet.pdf`,
      originalFilename: "worksheet.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1200,
    });

    const futureDueIso = new Date(Date.now() + 72 * 3_600_000).toISOString();
    const pastAvailIso = new Date(Date.now() - 60_000).toISOString();
    const assignedAtIso = new Date().toISOString();

    await expect(
      createAssignmentOrHomework({
        digitalClassroomId: clr.id,
        subjectId: SUB_MATH,
        academicSessionId: SESSION_A,
        assignmentType: "HOMEWORK",
        title: "Missing release date",
        instructions: "Test",
        submissionMode: "PDF",
        maxMarks: 10,
        assignedAtIso,
        dueAtIso: futureDueIso,
        status: "SCHEDULED",
      }),
    ).rejects.toThrow(/Select when the scheduled homework/i);

    await expect(
      createAssignmentOrHomework({
        digitalClassroomId: clr.id,
        subjectId: SUB_MATH,
        academicSessionId: SESSION_A,
        assignmentType: "HOMEWORK",
        title: "Bad dates",
        instructions: "Test",
        submissionMode: "PDF",
        maxMarks: 10,
        assignedAtIso,
        availableFromIso: new Date(Date.now() + 100 * 3_600_000).toISOString(),
        dueAtIso: futureDueIso,
        status: "SCHEDULED",
      }),
    ).rejects.toThrow(/earlier than/i);

    await expect(
      createAssignmentOrHomework({
        digitalClassroomId: clr.id,
        subjectId: SUB_MATH,
        academicSessionId: SESSION_A,
        assignmentType: "HOMEWORK",
        title: "Cross-section target",
        instructions: "Complete Q1-5",
        submissionMode: "TEXT",
        maxMarks: 10,
        assignedAtIso,
        dueAtIso: futureDueIso,
        audienceStudentIds: [STU_OTHER_SEC],
      }),
    ).rejects.toThrow(/active enrollment in this classroom/i);

    const rubric = await listAndCreateRubric({
      title: "Problem Solving",
      totalMaxMarks: 10,
      criteria: [
        { title: "Method", maxMarks: 6 },
        { title: "Accuracy", maxMarks: 4 },
      ],
    });
    await expect(
      createAssignmentOrHomework({
        digitalClassroomId: clr.id,
        subjectId: SUB_MATH,
        academicSessionId: SESSION_A,
        assignmentType: "HOMEWORK",
        title: "Mismatch rubric",
        instructions: "Solve problems",
        submissionMode: "TEXT",
        maxMarks: 25,
        rubricId: rubric.id,
        assignedAtIso,
        dueAtIso: futureDueIso,
      }),
    ).rejects.toThrow(/must match rubric total/i);

    const futureReleaseIso = new Date(Date.now() + 24 * 3_600_000).toISOString();
    const scheduledFuture = await createAssignmentOrHomework({
      digitalClassroomId: clr.id,
      subjectId: SUB_MATH,
      academicSessionId: SESSION_A,
      assignmentType: "HOMEWORK",
      title: "Future Quadratic Worksheet",
      instructions: "Download PDF and solve.",
      submissionMode: "PDF",
      maxMarks: 10,
      rubricId: rubric.id,
      assignedAtIso,
      availableFromIso: futureReleaseIso,
      dueAtIso: futureDueIso,
      status: "SCHEDULED",
      audienceStudentIds: [STU_A],
      attachmentAssetIds: [assetTeacherId],
    });
    expect(scheduledFuture.status).toBe("SCHEDULED");
    expect([...dbStore.assignmentAttachments.values()]).toHaveLength(1);
    expect(outboxCalls).toHaveLength(0);

    await updateAssignmentDraftOrSettings(String(scheduledFuture.id), {
      title: "Updated Quadratic Worksheet",
      maxMarks: 10,
    });
    expect(dbStore.assignments.get(String(scheduledFuture.id))?.title).toBe(
      "Updated Quadratic Worksheet",
    );

    const dueScheduled = await createAssignmentOrHomework({
      digitalClassroomId: clr.id,
      subjectId: SUB_MATH,
      academicSessionId: SESSION_A,
      assignmentType: "HOMEWORK",
      title: "Due Now Scheduled HW",
      instructions: "Solve immediately.",
      submissionMode: "TEXT",
      maxMarks: 10,
      assignedAtIso,
      availableFromIso: pastAvailIso,
      dueAtIso: futureDueIso,
      status: "SCHEDULED",
    });

    mockState.userId = USER_S1;
    mockState.roleKeys = ["STUDENT"];
    mockState.selfStudentId = STU_A;
    mockState.linkedEmployeeId = null;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.lms.view", scopes: ["OWN"] }];

    const studentVisible = await listAssignments(undefined, { mode: "OWN_STUDENT" });
    const ids = studentVisible.map((a) => a.id);
    expect(ids).toContain(dueScheduled.id);
    expect(ids).not.toContain(scheduledFuture.id);

    mockState.userId = USER_T1;
    mockState.roleKeys = ["TEACHER"];
    mockState.selfStudentId = null;
    mockState.linkedEmployeeId = EMP_T1;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = ALL_LMS_OWNER_PERMISSIONS.map((permissionKey) => ({
      permissionKey,
      scopes: ["ASSIGNED"],
    }));

    await expect(deleteAssignmentDraft(String(dueScheduled.id))).rejects.toThrow(
      /Published assignments cannot be deleted permanently/i,
    );
    const delRes = await deleteAssignmentDraft(String(scheduledFuture.id));
    expect(delRes.deletedId).toBe(scheduledFuture.id);
  });

  it("handles submission attachments, return/resubmission revisions, canonical pending counts, ungraded 0-mark guard, and feedback publication", async () => {
    const clr = await createDigitalClassroom({
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      classSectionId: SEC_A,
      subjectId: SUB_MATH,
      title: "Grade 8 A Math",
    });
    const futureDueIso = new Date(Date.now() + 48 * 3_600_000).toISOString();

    const ungradedTask = await createAssignmentOrHomework({
      digitalClassroomId: clr.id,
      subjectId: SUB_MATH,
      academicSessionId: SESSION_A,
      assignmentType: "CLASSWORK",
      title: "Reading Reflection",
      instructions: "Upload notebook photo.",
      submissionMode: "PHOTO",
      maxMarks: 0,
      assignedAtIso: new Date().toISOString(),
      dueAtIso: futureDueIso,
      allowResubmission: true,
    });
    await publishHomeworkAssignment(String(ungradedTask.id));

    const stuAssetId = "10000000-0000-4000-8000-000000000902";
    dbStore.fileAssets.set(stuAssetId, {
      id: stuAssetId,
      schoolId: SCHOOL_A,
      category: "LMS",
      lifecycleStatus: "ACTIVE",
      storageKey: `private/schools/${SCHOOL_A}/lms/submissions/notebook.jpg`,
      originalFilename: "notebook.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 2400,
    });
    const foreignAssetId = "10000000-0000-4000-8000-000000000903";
    dbStore.fileAssets.set(foreignAssetId, {
      id: foreignAssetId,
      schoolId: SCHOOL_A,
      category: "PAYROLL",
      lifecycleStatus: "ACTIVE",
      storageKey: `payroll/${SCHOOL_A}/secret.pdf`,
      originalFilename: "secret.pdf",
      mimeType: "application/pdf",
      sizeBytes: 500,
    });

    mockState.userId = USER_S1;
    mockState.roleKeys = ["STUDENT"];
    mockState.selfStudentId = STU_A;
    mockState.linkedEmployeeId = null;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [
      { permissionKey: "school.lms.view", scopes: ["OWN"] },
      { permissionKey: "school.lms.assignments.submit", scopes: ["OWN"] },
    ];

    await expect(
      submitStudentAssignment(String(ungradedTask.id), {
        submissionIdempotencyKey: "sub-bad-asset-1",
        action: "SUBMIT",
        attachmentAssetIds: [foreignAssetId],
      }),
    ).rejects.toThrow(/missing or belong to another tenant/i);

    const sub1 = await submitStudentAssignment(String(ungradedTask.id), {
      submissionIdempotencyKey: "sub-ok-1",
      action: "SUBMIT",
      responseText: "Completed first draft notes",
      attachmentAssetIds: [stuAssetId],
    });
    expect(sub1.status).toBe("SUBMITTED");
    expect([...dbStore.submissionAttachments.values()]).toHaveLength(1);

    mockState.userId = USER_T1;
    mockState.roleKeys = ["TEACHER"];
    mockState.selfStudentId = null;
    mockState.linkedEmployeeId = EMP_T1;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = ALL_LMS_OWNER_PERMISSIONS.map((permissionKey) => ({
      permissionKey,
      scopes: ["ASSIGNED"],
    }));

    const teacherList = await listAssignments(undefined, { mode: "TEACHER_ASSIGNED" });
    expect(teacherList[0]?.pendingReviewCount).toBe(1);

    await expect(
      gradeOrReviewSubmission(String(sub1.id), {
        action: "GRADE_DRAFT",
        obtainedMarks: 5,
        feedbackText: "Looks good",
      }),
    ).rejects.toThrow(/ungraded/i);

    await gradeOrReviewSubmission(String(sub1.id), {
      action: "GRADE_DRAFT",
      feedbackText: "Draft note only",
    });
    expect(outboxCalls.filter((e) => e.eventKey === "lms.feedback.published")).toHaveLength(0);

    await expect(
      gradeOrReviewSubmission(String(sub1.id), {
        action: "RETURN_FOR_CORRECTION",
        feedbackText: "",
      }),
    ).rejects.toThrow(/Feedback/i);

    await gradeOrReviewSubmission(String(sub1.id), {
      action: "RETURN_FOR_CORRECTION",
      feedbackText: "Show step-by-step derivation",
    });

    mockState.userId = USER_S1;
    mockState.roleKeys = ["STUDENT"];
    mockState.selfStudentId = STU_A;
    mockState.linkedEmployeeId = null;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [
      { permissionKey: "school.lms.view", scopes: ["OWN"] },
      { permissionKey: "school.lms.assignments.submit", scopes: ["OWN"] },
    ];
    const sub2 = await submitStudentAssignment(String(ungradedTask.id), {
      submissionIdempotencyKey: "sub-ok-2",
      action: "RESUBMIT",
      responseText: "Updated derivation steps",
      attachmentAssetIds: [stuAssetId],
    });
    expect(sub2.status).toBe("RESUBMITTED");
    expect(sub2.revisionNumber).toBe(2);

    mockState.userId = USER_T1;
    mockState.roleKeys = ["TEACHER"];
    mockState.selfStudentId = null;
    mockState.linkedEmployeeId = EMP_T1;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = ALL_LMS_OWNER_PERMISSIONS.map((permissionKey) => ({
      permissionKey,
      scopes: ["ASSIGNED"],
    }));

    await gradeOrReviewSubmission(String(sub2.id), {
      action: "PUBLISH_FEEDBACK",
      feedbackText: "Excellent revision!",
    });
    expect(outboxCalls.filter((e) => e.eventName === "lms.feedback.published")).toHaveLength(1);
  });

  it("enforces syllabus bounds, material upload/link requirement, private FileAsset range streaming authorization (P0-12), and quiz grading/release", async () => {
    const clr = await createDigitalClassroom({
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      classSectionId: SEC_A,
      subjectId: SUB_MATH,
      title: "Grade 8 A Math",
    });

    dbStore.syllabuses.set("syl-1", {
      id: "syl-1",
      schoolId: SCHOOL_A,
      academicSessionId: SESSION_A,
      academicClassId: CLS_1,
      subjectId: SUB_MATH,
      title: "Math CBSE",
      status: "PUBLISHED",
    });
    dbStore.syllabusVersions.set("sv-1", {
      id: "sv-1",
      schoolId: SCHOOL_A,
      syllabusId: "syl-1",
      versionNumber: 1,
    });
    const chapId = "10000000-0000-4000-8000-000000000601";
    dbStore.syllabusChapters.set(chapId, {
      id: chapId,
      schoolId: SCHOOL_A,
      syllabusVersionId: "sv-1",
      chapterNumber: 1,
      title: "Algebra",
    });
    dbStore.syllabusTopics.set("top-1", {
      id: "top-1",
      schoolId: SCHOOL_A,
      chapterId: chapId,
      syllabusChapterId: chapId,
      title: "A",
    });
    dbStore.syllabusTopics.set("top-2", {
      id: "top-2",
      schoolId: SCHOOL_A,
      chapterId: chapId,
      syllabusChapterId: chapId,
      title: "B",
    });

    await expect(
      recordSyllabusProgress({
        syllabusChapterId: chapId,
        status: "IN_PROGRESS",
        completedTopicsCount: 5,
        totalTopicsCount: 5,
      }),
    ).rejects.toThrow(/Completed topics must be between 0 and 2/i);

    const prog = await recordSyllabusProgress({
      syllabusChapterId: chapId,
      status: "REVIEW_REQUIRED",
      completedTopicsCount: 2,
      totalTopicsCount: 2,
      notes: "Revision pending",
    });
    expect(prog.status).toBe("REVIEW_REQUIRED");

    await expect(
      createLearningMaterial({
        subjectId: SUB_MATH,
        digitalClassroomId: clr.id,
        category: "NOTE",
        title: "Empty material",
      }),
    ).rejects.toThrow(/Attach a file or provide a valid resource link/i);

    const noteAssetId = "10000000-0000-4000-8000-000000000904";
    const storageKey = `private/schools/${SCHOOL_A}/lms/notes/${noteAssetId}`;
    const writtenPath = await writeTempStorageAsset(storageKey, "0123456789ABCDEF");
    createdTempFiles.push(writtenPath);

    dbStore.fileAssets.set(noteAssetId, {
      id: noteAssetId,
      schoolId: SCHOOL_A,
      category: "LMS",
      lifecycleStatus: "ACTIVE",
      storageKey,
      originalFilename: "notes-phase4.txt",
      mimeType: "text/plain",
      sizeBytes: 16,
    });

    const mat = await createLearningMaterial({
      subjectId: SUB_MATH,
      digitalClassroomId: clr.id,
      category: "NOTE",
      title: "Algebra Summary Notes",
      fileAssetId: noteAssetId,
      storageSubcategory: "notes",
      mimeType: "text/plain",
      sizeBytes: 16,
    });
    const archived = await updateOrArchiveLearningMaterial(String(mat.id), { status: "ARCHIVED" });
    expect(archived.status).toBe("ARCHIVED");

    await updateOrArchiveLearningMaterial(String(mat.id), { status: "PUBLISHED" });
    // Seed active course enrollment for STU_A only (STU_OTHER_SEC has none)
    dbStore.learningCourses.set("crs-1", {
      id: "crs-1",
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      subjectId: SUB_MATH,
      classroomId: clr.id,
      status: "PUBLISHED",
    });
    dbStore.courseEnrollments.set("ce-stu-a", {
      id: "ce-stu-a",
      schoolId: SCHOOL_A,
      courseId: "crs-1",
      studentId: STU_A,
      status: "ACTIVE",
    });

    const slice = await streamAuthorizedLmsFileAsset(noteAssetId, "bytes=0-3");
    expect(slice.isPartial).toBe(true);
    expect(slice.chunk.toString("utf8")).toBe("0123");

    mockState.userId = USER_S_OTHER;
    mockState.roleKeys = ["STUDENT"];
    mockState.selfStudentId = STU_OTHER_SEC;
    mockState.linkedEmployeeId = null;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.lms.view", scopes: ["OWN"] }];

    await expect(streamAuthorizedLmsFileAsset(noteAssetId, null)).rejects.toThrow(/not authorized/i);

    mockState.userId = USER_S1;
    mockState.selfStudentId = STU_A;
    const stuStream = await streamAuthorizedLmsFileAsset(noteAssetId, null);
    expect(stuStream.isPartial).toBe(false);
    expect(stuStream.chunk.toString("utf8")).toBe("0123456789ABCDEF");

    mockState.userId = USER_T1;
    mockState.roleKeys = ["TEACHER"];
    mockState.selfStudentId = null;
    mockState.linkedEmployeeId = EMP_T1;
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = ALL_LMS_OWNER_PERMISSIONS.map((permissionKey) => ({
      permissionKey,
      scopes: ["ASSIGNED"],
    }));

    const bank = await listAndCreateQuestionBanks({
      academicClassId: CLS_1,
      subjectId: SUB_MATH,
      title: "Unit 1 Bank",
    });
    await expect(
      listAndCreateQuestionBank({
        questionBankId: bank.id,
        subjectId: SUB_MATH,
        questionType: "SINGLE_CHOICE_MCQ",
        difficulty: "MEDIUM",
        promptText: "What is 2+2?",
        maxMarks: 2,
        options: [
          { key: "A", text: "3", isCorrect: false },
          { key: "B", text: "5", isCorrect: false },
        ],
      }),
    ).rejects.toThrow(/correct option/i);

    const q = await listAndCreateQuestionBank({
      questionBankId: bank.id,
      subjectId: SUB_MATH,
      questionType: "SHORT_ANSWER",
      difficulty: "EASY",
      promptText: "Define prime number.",
      maxMarks: 4,
      options: [],
    });
    const qVerId =
      (q as { version?: { id: string }; versions?: Array<{ id: string }> }).version?.id ??
      (q as { versions: Array<{ id: string }> }).versions[0]!.id;

    const qzRes = (await listAndManageQuizzes({
      digitalClassroomId: clr.id,
      subjectId: SUB_MATH,
      academicSessionId: SESSION_A,
      quizType: "GRADED",
      title: "Prime Check Quiz",
      availableFromIso: new Date(Date.now() - 60_000).toISOString(),
      availableUntilIso: new Date(Date.now() + 86_400_000).toISOString(),
      durationMinutes: 15,
      maxAttempts: 1,
      feedbackReleasePolicy: "AFTER_TEACHER_PUBLISH",
      questionVersionIds: [qVerId],
    })) as { quiz: { id: string } };
    await publishQuiz(qzRes.quiz.id);

    const ATT_1 = "10000000-0000-4000-8000-000000000701";
    const AQ_1 = "10000000-0000-4000-8000-000000000702";
    dbStore.quizAttempts.set(ATT_1, {
      id: ATT_1,
      schoolId: SCHOOL_A,
      quizId: qzRes.quiz.id,
      studentId: STU_A,
      attemptNumber: 1,
      status: "SUBMITTED",
      startedAt: new Date(Date.now() - 600_000),
      submittedAt: new Date(),
    });
    dbStore.quizAttemptQuestions.set(AQ_1, {
      id: AQ_1,
      schoolId: SCHOOL_A,
      attemptId: ATT_1,
      questionVersionId: qVerId,
      displayOrder: 1,
      maxMarks: 4,
    });
    dbStore.quizAnswers.set("ans-1", {
      id: "ans-1",
      schoolId: SCHOOL_A,
      attemptQuestionId: AQ_1,
      isAutoGraded: false,
      awardedMarks: null,
      answerPayloadJson: { textResponse: "Only divisible by 1 and itself" },
    });
    dbStore.quizResults.set("res-1", {
      id: "res-1",
      schoolId: SCHOOL_A,
      attemptId: ATT_1,
      objectiveMarks: 0,
      subjectiveMarks: 0,
      totalMarks: 0,
      maxMarks: 4,
      percentage: 0,
      passed: false,
      pendingManualReview: true,
      resultPublished: false,
    });

    const released = await gradeAndReleaseQuizAttempts(qzRes.quiz.id, {
      attemptId: ATT_1,
      grades: [{ attemptQuestionId: AQ_1, awardedMarks: 4, teacherComment: "Exact definition" }],
      publishResults: true,
    });
    expect(released.resultPublished).toBe(true);
    expect(Number(released.totalMarks)).toBe(4);

    for (const f of createdTempFiles) {
      await fs.unlink(f).catch(() => undefined);
    }
  });
});
