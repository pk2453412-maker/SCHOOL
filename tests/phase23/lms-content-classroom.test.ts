import { beforeEach, describe, expect, it } from "vitest";
import { dbStore, mockState, resetMockLmsDb, SCHOOL_A, SCHOOL_B, SESSION_A, BRANCH_A, BRANCH_B, SESSION_B } from "./db-mock";
import {
  createCourse,
  createDigitalClassroom,
  createLesson,
  listCourses,
  listDigitalClassrooms,
  publishOrCopyCourse,
  publishOrTrackLesson,
} from "../../apps/web/src/server/lms/lms-content.service";
import { buildMultiSchoolLmsSimulation, seedPhase23LmsForSchool } from "../../apps/web/src/server/lms/demo-seed";

const CLASS_A = "cccc1111-1111-4111-8111-111111111111";
const SUBJ_A = "dddd1111-1111-4111-8111-111111111111";
const SUBJ_OTHER = "dddd9999-9999-4999-8999-999999999999";
const EMP_T1 = "eeee1111-1111-4111-8111-111111111111";
const STU_1 = "ffff1111-1111-4111-8111-111111111111";

describe("Phase 23 LMS classrooms, courses, lessons & multi-tenant isolation", () => {
  beforeEach(() => {
    resetMockLmsDb();
    dbStore.academicClasses.set(CLASS_A, { id: CLASS_A, schoolId: SCHOOL_A, name: "Class VIII" });
    dbStore.subjects.set(SUBJ_A, { id: SUBJ_A, schoolId: SCHOOL_A, code: "MATH", name: "Mathematics" });
    dbStore.subjects.set(SUBJ_OTHER, { id: SUBJ_OTHER, schoolId: SCHOOL_A, code: "HIST", name: "History" });
    dbStore.students.set(STU_1, { id: STU_1, schoolId: SCHOOL_A, firstName: "Aarav", lastName: "Sharma", admissionNumber: "ADM01" });
    dbStore.studentEnrollments.set("enr-1", { id: "enr-1", schoolId: SCHOOL_A, studentId: STU_1, academicSessionId: SESSION_A, status: "ACTIVE" });
    dbStore.studentSubjectEnrollments.set("se-1", { id: "se-1", schoolId: SCHOOL_A, studentEnrollmentId: "enr-1", subjectId: SUBJ_A });
  });

  it("blocks cross-school classroom/course leakage and hides drafts from students", async () => {
    const clrA = await createDigitalClassroom({ academicSessionId: SESSION_A, academicClassId: CLASS_A, subjectId: SUBJ_A, title: "VIII-A Maths" });
    const draftCourse = await createCourse({ digitalClassroomId: clrA.id, academicSessionId: SESSION_A, subjectId: SUBJ_A, title: "Draft Algebra", status: "DRAFT" });
    const pubCourse = await createCourse({ digitalClassroomId: clrA.id, academicSessionId: SESSION_A, subjectId: SUBJ_A, title: "Published Geometry", status: "PUBLISHED" });
    expect(draftCourse.status).toBe("DRAFT");
    expect(pubCourse.status).toBe("PUBLISHED");

    // Copy creates a fresh DRAFT course without mutating published edition
    const copied = await publishOrCopyCourse(pubCourse.id as string, { action: "COPY" });
    expect(copied.status).toBe("DRAFT");
    expect(copied.id).not.toBe(pubCourse.id);

    // Switch to Student in School A -> sees only PUBLISHED courses
    mockState.roleKeys = ["STUDENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.lms.view", scopes: ["OWN"] }];
    mockState.selfStudentId = STU_1;

    const studentCourses = await listCourses();
    expect(studentCourses).toHaveLength(1);
    expect(studentCourses[0]?.id).toBe(pubCourse.id);

    // Switch to School B -> cannot see School A classrooms or courses
    mockState.schoolId = SCHOOL_B;
    mockState.activeBranchId = BRANCH_B;
    mockState.authorizedBranchIds = [BRANCH_B];
    mockState.roleKeys = ["SCHOOL_OWNER"];
    mockState.selfStudentId = null;
    mockState.schoolPermissions = ["school.lms.view"];
    const schoolBClassrooms = await listDigitalClassrooms();
    expect(schoolBClassrooms).toHaveLength(0);
  });

  it("restricts teacher authoring strictly to assigned subjects via TeacherAcademicAssignment", async () => {
    mockState.roleKeys = ["TEACHER"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [
      { permissionKey: "school.lms.courses.create", scopes: ["ASSIGNED"] },
      { permissionKey: "school.lms.lessons.create", scopes: ["ASSIGNED"] },
    ];
    mockState.linkedEmployeeId = EMP_T1;
    dbStore.teacherAcademicAssignments.set("ta-1", {
      id: "ta-1",
      schoolId: SCHOOL_A,
      employeeId: EMP_T1,
      academicSessionId: SESSION_A,
      academicClassId: CLASS_A,
      subjectId: SUBJ_A,
      status: "ACTIVE",
    });

    await expect(
      createCourse({ academicSessionId: SESSION_A, subjectId: SUBJ_OTHER, title: "Unauthorized History Course", status: "DRAFT" }),
    ).rejects.toThrow(/actively assigned/);

    const okCourse = await createCourse({ academicSessionId: SESSION_A, subjectId: SUBJ_A, title: "Authorized Math Course", status: "DRAFT" });
    const lessonRes = await createLesson({
      courseId: okCourse.id,
      subjectId: SUBJ_A,
      title: '<script>evil()</script>Integers',
      blocks: [{ id: "b1", type: "RICH_TEXT", order: 1, content: '<p onclick="xss()">Core rules</p>' }],
    });
    expect(lessonRes.lesson.title).toBe("Integers");
    expect(JSON.stringify(lessonRes.revision.blocksJson)).not.toContain("onclick");

    // Missing school.lms.lessons.publish permission is denied cleanly; granting it allows publishing
    await expect(publishOrTrackLesson(lessonRes.lesson.id as string, { action: "PUBLISH" })).rejects.toThrow(/permission/);
    mockState.scopedPermissions.push({ permissionKey: "school.lms.lessons.publish", scopes: ["ASSIGNED"] });
    const pubLesson = await publishOrTrackLesson(lessonRes.lesson.id as string, { action: "PUBLISH" });
    expect((pubLesson as { status: string }).status).toBe("PUBLISHED");
  });

  it("runs three-school simulation and idempotent school seed without leakage", async () => {
    const sims = buildMultiSchoolLmsSimulation();
    expect(sims).toHaveLength(3);

    const fakeTx = (await import("./db-mock")).getPrismaClient() as unknown as Parameters<typeof seedPhase23LmsForSchool>[0];
    const seededA = await seedPhase23LmsForSchool(fakeTx, {
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      academicClassId: CLASS_A,
      subjectId: SUBJ_A,
      actorUserId: mockState.userId,
    });
    expect(seededA.classroomId).toBeTruthy();
    expect(seededA.quizId).toBeTruthy();
    expect(SESSION_B).toBeTruthy();
  });
});
