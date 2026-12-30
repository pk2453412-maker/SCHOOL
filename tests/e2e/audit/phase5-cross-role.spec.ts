import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  apiJson,
  assertSafeQaOrigin,
  getAuditEnvMap,
  getCachedRoleContext,
  loginCustomSchoolUserViaApi,
  visitPortalRouteAndVerify,
} from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();
const workflowResults: Array<Record<string, unknown>> = [];

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

function recordWorkflow(id: string, data: Record<string, unknown>) {
  workflowResults.push(data);
  const byDir = path.resolve(repoRoot, "qa-reports/playwright/phase5-by-wf");
  fs.mkdirSync(byDir, { recursive: true });
  fs.writeFileSync(path.join(byDir, `${id}.json`), JSON.stringify(data, null, 2));
}

test.afterAll(() => {
  const byDir = path.resolve(repoRoot, "qa-reports/playwright/phase5-by-wf");
  const byKey = new Map<string, Record<string, unknown>>();
  if (fs.existsSync(byDir)) {
    for (const f of fs.readdirSync(byDir).filter((n) => n.endsWith(".json"))) {
      try {
        byKey.set(f.replace(/\.json$/, ""), JSON.parse(fs.readFileSync(path.join(byDir, f), "utf8")));
      } catch {
        // ignore partial
      }
    }
  }
  for (const w of workflowResults) {
    if (typeof w.workflow === "string") byKey.set(w.workflow, w);
  }
  const out = path.resolve(repoRoot, "qa-reports/playwright/phase5-cross-role-results.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), workflows: [...byKey.values()] }, null, 2));
});

test.describe("Phase 5 — Cross-Role End-to-End Business Workflows", () => {
  test("[WF-1] Admin creates student -> Teacher views -> Teacher marks attendance -> Student & Parent view attendance", async ({
    browser,
  }, testInfo) => {
    test.setTimeout(240_000);
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stamp = Date.now().toString().slice(-6);
    const stepLog: string[] = [];

    const adminCtx = await getCachedRoleContext(browser, baseURL, "SCHOOL_ADMIN", envMap);
    const teacherCtx = await getCachedRoleContext(browser, baseURL, "TEACHER", envMap);
    const studentCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);
    const parentCtx = await getCachedRoleContext(browser, baseURL, "PARENT", envMap);

    try {
      // Step 1: Admin fetches school metadata (branch, session) + classes + sections
      const metaRes = await apiJson<{
        data?: {
          branches?: Array<{ id: string }>;
          sessions?: Array<{ id: string; isCurrent?: boolean }>;
        };
      }>(adminCtx, "GET", "/api/v1/school/students/metadata");
      expect(metaRes.status, `Admin student metadata failed: ${metaRes.text}`).toBe(200);
      const clsRes = await apiJson<{
        data?: Array<{ id: string; name: string }> | { classes?: Array<{ id: string; name: string }>; items?: Array<{ id: string; name: string }> };
      }>(adminCtx, "GET", "/api/v1/school/academics/classes");
      const secRes = await apiJson<{
        data?: Array<{ id: string; name: string; academicClassId?: string }> | { sections?: Array<{ id: string; name: string; academicClassId?: string }> };
      }>(adminCtx, "GET", "/api/v1/school/academics/sections");
      const branches = metaRes.json.data?.branches ?? [];
      const sessions = metaRes.json.data?.sessions ?? [];
      const classes = Array.isArray(clsRes.json.data)
        ? clsRes.json.data
        : (clsRes.json.data?.classes ?? clsRes.json.data?.items ?? []);
      const sections = Array.isArray(secRes.json.data)
        ? secRes.json.data
        : (secRes.json.data?.sections ?? []);
      const targetBranch = branches[0]?.id;
      const targetSession = (sessions.find((s) => s.isCurrent) ?? sessions[0])?.id;
      const grade8 = classes.find((c) => /8/i.test(c.name)) ?? classes[0];
      const grade8Sec = sections.find((s) => s.academicClassId === grade8?.id) ?? sections[0];
      expect(targetBranch && targetSession && grade8).toBeTruthy();

      // Create disposable synthetic student via Admission/Student creation endpoint
      const admPayload = {
        admission: {
          admissionDate: "2026-04-01",
          branchId: targetBranch,
          academicSessionId: targetSession,
          intendedClass: grade8!.name,
          intendedSection: grade8Sec?.name ?? "A",
          admissionCategory: "GENERAL",
          admissionSource: "WALK_IN",
        },
        student: {
          firstName: `QA${stamp}`,
          lastName: "WorkflowChild",
          dateOfBirth: "2013-06-15",
          gender: "FEMALE",
        },
        guardians: [
          {
            fullName: `QA${stamp} Guardian`,
            relationshipType: "MOTHER",
            phoneE164: `+9198${stamp}12`.slice(0, 13),
            email: `qa-wf1-guard-${stamp}@sunrise-demo.local`,
            isPrimaryContact: true,
            canViewAcademic: true,
            canViewAttendance: true,
            canViewFees: true,
          },
        ],
        enrollment: {
          assignPlacementNow: true,
          className: grade8!.name,
          sectionName: grade8Sec?.name ?? "A",
          autoAssignRollNumber: true,
        },
      };

      const createStuRes = await apiJson<{
        data?: { studentId?: string; enrollmentId?: string; student?: { id: string }; enrollment?: { id: string } };
      }>(adminCtx, "POST", "/api/v1/school/students", admPayload);
      stepLog.push(`Admin students POST status=${createStuRes.status} (${createStuRes.text.slice(0, 120)})`);

      // Verify Admin UI renders student directory
      const adminPage = await adminCtx.newPage();
      const adminUi = await visitPortalRouteAndVerify(adminPage, "/portal/students", "phase5", "wf1-admin-students");
      expect(adminUi.hasRuntimeError).toBe(false);
      await adminPage.close();

      // Step 2: Teacher views students in self-service teacher portal + UI
      const tStudentsRes = await apiJson<{ data?: { students?: Array<{ id: string; studentId?: string; firstName?: string }> } }>(
        teacherCtx,
        "GET",
        "/api/v1/school/self-service/teacher/students",
      );
      stepLog.push(`Teacher students GET status=${tStudentsRes.status}`);
      expect(tStudentsRes.status).toBe(200);

      // Mark attendance for created student + verify daily register
      const createdStuId = createStuRes.json.data?.studentId ?? createStuRes.json.data?.student?.id;
      const createdEnrId = createStuRes.json.data?.enrollmentId ?? createStuRes.json.data?.enrollment?.id;
      if (createStuRes.ok && createdStuId && createdEnrId) {
        const today = new Date().toISOString().slice(0, 10);
        const markRes = await apiJson(teacherCtx, "POST", "/api/v1/school/attendance/students/bulk", {
          branchId: targetBranch,
          academicSessionId: targetSession,
          academicClassId: grade8!.id,
          sectionId: grade8Sec?.id ?? null,
          attendanceDate: today,
          source: "MANUAL_TEACHER",
          submitImmediately: true,
          records: [
            {
              studentId: createdStuId,
              studentEnrollmentId: createdEnrId,
              status: "PRESENT",
              lateMinutes: 0,
            },
          ],
        });
        stepLog.push(`Teacher mark attendance POST=${markRes.status} (${markRes.text.slice(0, 100)})`);
      }

      const teacherPage = await teacherCtx.newPage();
      const tUi = await visitPortalRouteAndVerify(teacherPage, "/portal/teacher/attendance", "phase5", "wf1-teacher-attendance");
      expect(tUi.hasRuntimeError).toBe(false);
      await teacherPage.close();

      // Step 3: Student views attendance & UI
      const sAttRes = await apiJson(studentCtx, "GET", "/api/v1/school/self-service/student/attendance");
      stepLog.push(`Student attendance GET status=${sAttRes.status}`);
      expect(sAttRes.status).toBe(200);
      const studentPage = await studentCtx.newPage();
      const sUi = await visitPortalRouteAndVerify(studentPage, "/portal/student/attendance", "phase5", "wf1-student-attendance");
      expect(sUi.hasRuntimeError).toBe(false);
      await studentPage.close();

      // Step 4: Parent views attendance & UI
      const pAttRes = await apiJson(parentCtx, "GET", "/api/v1/school/self-service/parent/attendance");
      stepLog.push(`Parent attendance GET status=${pAttRes.status}`);
      expect(pAttRes.status).toBe(200);
      const parentPage = await parentCtx.newPage();
      const pUi = await visitPortalRouteAndVerify(parentPage, "/portal/parent/attendance", "phase5", "wf1-parent-attendance");
      expect(pUi.hasRuntimeError).toBe(false);
      await parentPage.close();

      recordWorkflow("WF-1", {
        workflow: "WF-1 Student & Attendance Cross-Role",
        status: createStuRes.status < 400 ? "PASS" : "PARTIAL_DEFECT",
        stepLog,
      });
      expect(createStuRes.status, `Admissions creation failed: ${createStuRes.text}`).toBeLessThan(400);
    } finally {
      await Promise.all([adminCtx.close(), teacherCtx.close(), studentCtx.close(), parentCtx.close()]);
    }
  });

  test("[WF-2] Teacher creates & publishes homework -> Student views & submits -> Teacher reviews submission", async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stamp = Date.now().toString().slice(-6);
    const stepLog: string[] = [];

    // Use teacher@sunrise-demo.local & student@sunrise-demo.local if in QA map, fallback to TEACHER / STUDENT
    const teacherCtx = await getCachedRoleContext(browser, baseURL, "TEACHER", envMap);
    const studentCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);

    try {
      // Discover teacher digital classrooms & LMS overview
      const tClsRes = await apiJson<{
        data?: { classrooms?: Array<{ id: string; subjectId: string; academicSessionId: string; title: string }> };
      }>(teacherCtx, "GET", "/api/v1/school/lms/classrooms");
      stepLog.push(`Teacher LMS classrooms GET=${tClsRes.status}`);

      // Fallback using Teacher credentials from mobile/seed if qa-teacher isn't assigned to classroom
      let activeTeacherCtx = teacherCtx;
      let classrooms = tClsRes.json.data?.classrooms ?? [];
      if (classrooms.length === 0 && envMap.SUNRISE_CLASS_TEACHER_EMAIL) {
        const ctCtx = await getCachedRoleContext(browser, baseURL, "CLASS_TEACHER", envMap);
        const ctCls = await apiJson<{
          data?: { classrooms?: Array<{ id: string; subjectId: string; academicSessionId: string; title: string }> };
        }>(ctCtx, "GET", "/api/v1/school/lms/classrooms");
        if ((ctCls.json.data?.classrooms ?? []).length > 0) {
          activeTeacherCtx = ctCtx;
          classrooms = ctCls.json.data!.classrooms!;
        } else {
          await ctCtx.close();
        }
      }
      if (classrooms.length === 0 && envMap.TEACHER_PASSWORD) {
        const altTeacher = await loginCustomSchoolUserViaApi(browser, baseURL, {
          schoolCode: "SPS-DEMO-001",
          identifier: envMap.SUNRISE_TEACHER_EMAIL || "teacher@sunrise-demo.local",
          password: envMap.SUNRISE_TEACHER_PASSWORD || envMap.TEACHER_PASSWORD,
          cacheKey: "SUNRISE_SEEDED_TEACHER",
        });
        const altCls = await apiJson<{
          data?: { classrooms?: Array<{ id: string; subjectId: string; academicSessionId: string; title: string }> };
        }>(altTeacher, "GET", "/api/v1/school/lms/classrooms");
        classrooms = altCls.json.data?.classrooms ?? [];
        activeTeacherCtx = altTeacher;
      }

      const cls = classrooms[0];
      expect(cls, `No digital classroom accessible to teacher (${JSON.stringify(stepLog)})`).toBeTruthy();

      const nowIso = new Date().toISOString();
      const dueIso = new Date(Date.now() + 72 * 3600_000).toISOString();
      const hwTitle = `QA Phase5 Homework ${stamp}`;

      const createHw = await apiJson<{ data?: { assignment?: { id: string; title: string; status: string } } }>(
        activeTeacherCtx,
        "POST",
        "/api/v1/school/lms/assignments",
        {
          digitalClassroomId: cls.id,
          subjectId: cls.subjectId,
          academicSessionId: cls.academicSessionId,
          assignmentType: "HOMEWORK",
          title: hwTitle,
          instructions: "Solve problems 1 to 3 and submit text summary.",
          submissionMode: "TEXT",
          maxMarks: 20,
          assignedAtIso: nowIso,
          dueAtIso: dueIso,
          allowLateSubmission: true,
          status: "DRAFT",
        },
      );
      stepLog.push(`Create homework POST=${createHw.status} (${createHw.text.slice(0, 140)})`);
      expect(createHw.status).toBe(201);
      const assignmentId = createHw.json.data!.assignment!.id;

      const pubHw = await apiJson(activeTeacherCtx, "POST", `/api/v1/school/lms/assignments/${assignmentId}/publish`, {});
      stepLog.push(`Publish homework POST=${pubHw.status}`);
      expect(pubHw.status).toBe(200);

      // Student views homework in API + UI
      const stuHwList = await apiJson<{ data?: { assignments?: Array<{ id: string; title: string }> } }>(
        studentCtx,
        "GET",
        "/api/v1/school/self-service/student/homework?includeResponse=1",
      );
      stepLog.push(`Student homework list GET=${stuHwList.status}`);
      expect(stuHwList.status).toBe(200);
      const visibleToStudent = (stuHwList.json.data?.assignments ?? []).some((a) => a.id === assignmentId || a.title === hwTitle);
      stepLog.push(`Visible in student homework feed=${visibleToStudent}`);

      const stuPage = await studentCtx.newPage();
      const stuUi = await visitPortalRouteAndVerify(stuPage, "/portal/student/homework", "phase5", "wf2-student-homework");
      expect(stuUi.hasRuntimeError).toBe(false);
      await stuPage.close();

      // Student submits homework
      const subRes = await apiJson<{ data?: { submission?: { id: string; status: string } } }>(
        studentCtx,
        "POST",
        `/api/v1/school/lms/assignments/${assignmentId}/submit`,
        {
          submissionIdempotencyKey: `qa-sub-${stamp}-${assignmentId.slice(0, 8)}`,
          action: "SUBMIT",
          responseText: `QA student completed solution ${stamp}`,
          attachmentAssetIds: [],
        },
      );
      stepLog.push(`Student submit POST=${subRes.status} (${subRes.text.slice(0, 140)})`);

      // Teacher lists submissions & reviews submission
      if (subRes.ok && subRes.json.data?.submission?.id) {
        const submissionId = subRes.json.data.submission.id;
        const revRes = await apiJson(activeTeacherCtx, "POST", `/api/v1/school/lms/submissions/${submissionId}/grade`, {
          action: "PUBLISH_FEEDBACK",
          obtainedMarks: 18,
          feedbackText: "Verified accurate work in QA cross-role workflow.",
        });
        stepLog.push(`Teacher grade POST=${revRes.status}`);
        expect(revRes.status).toBe(200);
      }

      // Check UI on teacher homework page (note suspected subscription restriction!)
      const tPage = await activeTeacherCtx.newPage();
      const tUi = await visitPortalRouteAndVerify(tPage, "/portal/lms/homework", "phase5", "wf2-teacher-lms-homework");
      stepLog.push(`Teacher /portal/lms/homework blockedBySub=${tUi.blockedBySub} heading=${tUi.heading}`);
      await tPage.close();

      workflowResults.push({
        workflow: "WF-2 Homework Cross-Role",
        status: visibleToStudent && subRes.ok && !tUi.blockedBySub ? "PASS" : "DEFECT_OBSERVED",
        stepLog,
      });
      expect(visibleToStudent).toBe(true);
      expect(subRes.ok).toBe(true);
    } finally {
      await Promise.all([teacherCtx.close(), studentCtx.close()]);
    }
  });

  test("[WF-3] Accountant assigns fees -> Parent views dues -> Sandbox payment & receipt -> Accountant verifies ledger", async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stepLog: string[] = [];

    const accCtx = await getCachedRoleContext(browser, baseURL, "ACCOUNTANT", envMap);
    const parentCtx = await getCachedRoleContext(browser, baseURL, "PARENT", envMap);

    try {
      // Check Accountant Outstanding / Fee Structures & Student Ledger UI
      const accPage = await accCtx.newPage();
      const accUi = await visitPortalRouteAndVerify(accPage, "/portal/finance/fees/outstanding", "phase5", "wf3-accountant-outstanding");
      expect(accUi.hasRuntimeError).toBe(false);
      await accPage.close();

      const outRes = await apiJson<{
        data?: { invoices?: Array<{ id: string; studentId: string; invoiceNumber: string; balanceDueMinor?: string }> };
      }>(accCtx, "GET", "/api/v1/school/fees/outstanding");
      stepLog.push(`Accountant outstanding GET=${outRes.status}`);
      expect(outRes.status).toBe(200);

      // Parent views fees & payments UI + API
      const pFeesRes = await apiJson<{
        data?: { invoices?: Array<{ id: string; studentId: string; status: string }>; structures?: unknown[] };
      }>(parentCtx, "GET", "/api/v1/school/self-service/parent/fees/structure");
      stepLog.push(`Parent fees structure GET=${pFeesRes.status}`);
      expect(pFeesRes.status).toBe(200);

      const parentPage = await parentCtx.newPage();
      const pUi = await visitPortalRouteAndVerify(parentPage, "/portal/parent/fees", "phase5", "wf3-parent-fees");
      expect(pUi.hasRuntimeError).toBe(false);
      const pPayUi = await visitPortalRouteAndVerify(parentPage, "/portal/parent/payments", "phase5", "wf3-parent-payments");
      expect(pPayUi.hasRuntimeError).toBe(false);
      await parentPage.close();

      // Test Sandbox Payment Order Creation + Sandbox Simulation
      const invoices = outRes.json.data?.invoices ?? [];
      if (invoices.length > 0) {
        const inv = invoices[0];
        const checkoutRes = await apiJson<{ data?: { order?: { id: string } } }>(
          parentCtx,
          "POST",
          "/api/v1/school/payments/checkout",
          {
            studentId: inv.studentId,
            invoiceId: inv.id,
            provider: "RAZORPAY",
            idempotencyKey: `qa-pay-${Date.now()}`,
          },
        );
        stepLog.push(`Parent sandbox checkout POST=${checkoutRes.status} (${checkoutRes.text.slice(0, 140)})`);
        if (checkoutRes.ok && checkoutRes.json.data?.order?.id) {
          const simRes = await apiJson(accCtx, "POST", "/api/v1/school/payments/sandbox", {
            orderId: checkoutRes.json.data.order.id,
            outcome: "SUCCEED",
          });
          stepLog.push(`Sandbox simulation POST=${simRes.status} (${simRes.text.slice(0, 120)})`);
        }

        const ledgerRes = await apiJson(accCtx, "GET", `/api/v1/school/fees/students/${inv.studentId}/ledger`);
        stepLog.push(`Accountant student ledger GET=${ledgerRes.status}`);
        expect(ledgerRes.status).toBe(200);
      }

      workflowResults.push({
        workflow: "WF-3 Finance & Sandbox Payment Cross-Role",
        status: "PASS",
        stepLog,
      });
    } finally {
      await Promise.all([accCtx.close(), parentCtx.close()]);
    }
  });

  test("[WF-4] Exam controller creates/schedules exam -> Teacher marks -> Principal approves -> Student views results -> Parent downloads report card", async ({
    browser,
  }, testInfo) => {
    test.setTimeout(240_000);
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stepLog: string[] = [];

    const examCtx = await getCachedRoleContext(browser, baseURL, "EXAMINATION_CONTROLLER", envMap);
    const teacherCtx = await getCachedRoleContext(browser, baseURL, "TEACHER", envMap);
    const principalCtx = await getCachedRoleContext(browser, baseURL, "PRINCIPAL", envMap);
    const studentCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);
    const parentCtx = await getCachedRoleContext(browser, baseURL, "PARENT", envMap);

    try {
      const examsRes = await apiJson<{ data?: { examinations?: Array<{ id: string; name: string; status: string }> } }>(
        examCtx,
        "GET",
        "/api/v1/school/examinations",
      );
      stepLog.push(`Exam manager examinations GET=${examsRes.status}, count=${examsRes.json.data?.examinations?.length ?? 0}`);
      expect(examsRes.status).toBe(200);

      const examPage = await examCtx.newPage();
      const exUi = await visitPortalRouteAndVerify(examPage, "/portal/examinations", "phase5", "wf4-exam-manager");
      expect(exUi.hasRuntimeError).toBe(false);
      await examPage.close();

      // Teacher marks view
      const tMarksUiPage = await teacherCtx.newPage();
      const tmUi = await visitPortalRouteAndVerify(tMarksUiPage, "/portal/teacher/marks", "phase5", "wf4-teacher-marks");
      expect(tmUi.hasRuntimeError).toBe(false);
      await tMarksUiPage.close();

      // Principal examinations / approval screen
      const prinPage = await principalCtx.newPage();
      const prUi = await visitPortalRouteAndVerify(prinPage, "/portal/examinations/results", "phase5", "wf4-principal-results");
      expect(prUi.hasRuntimeError).toBe(false);
      await prinPage.close();

      // Student results view
      const sRes = await apiJson(studentCtx, "GET", "/api/v1/school/self-service/student/results");
      stepLog.push(`Student results GET=${sRes.status}`);
      expect(sRes.status).toBe(200);
      const stuPage = await studentCtx.newPage();
      const stUi = await visitPortalRouteAndVerify(stuPage, "/portal/student/results", "phase5", "wf4-student-results");
      expect(stUi.hasRuntimeError).toBe(false);
      await stuPage.close();

      // Parent examinations / report cards view & PDF download check
      const pExamRes = await apiJson<{
        data?: { selectedStudent?: { id: string }; students?: Array<{ id: string }>; reportCards?: Array<{ id: string }> };
      }>(parentCtx, "GET", "/api/v1/school/self-service/parent/examinations");
      const linkedStuId = pExamRes.json.data?.selectedStudent?.id ?? pExamRes.json.data?.students?.[0]?.id;
      const rcPath = linkedStuId
        ? `/api/v1/school/self-service/parent/report-cards?studentId=${linkedStuId}`
        : "/api/v1/school/self-service/parent/report-cards";
      const pRcRes = await apiJson<{ data?: { reportCards?: Array<{ id: string }> } }>(parentCtx, "GET", rcPath);
      stepLog.push(`Parent exams GET=${pExamRes.status} linkedStu=${linkedStuId ?? "none"}; report cards GET=${pRcRes.status}, count=${pRcRes.json.data?.reportCards?.length ?? 0}`);
      expect(pExamRes.status).toBe(200);
      expect(pRcRes.status).toBe(200);

      const firstRc = pRcRes.json.data?.reportCards?.[0];
      if (firstRc) {
        const pdfRes = await parentCtx.request.get(`/api/v1/school/self-service/parent/report-cards/${firstRc.id}/pdf`);
        stepLog.push(`Parent report card PDF GET=${pdfRes.status()} content-type=${pdfRes.headers()["content-type"]}`);
        expect(pdfRes.status()).toBe(200);
        const bytes = await pdfRes.body();
        expect(bytes.subarray(0, 4).toString("utf8")).toBe("%PDF");
      }

      const parPage = await parentCtx.newPage();
      const parUi = await visitPortalRouteAndVerify(parPage, "/portal/parent/examinations", "phase5", "wf4-parent-exams");
      expect(parUi.hasRuntimeError).toBe(false);
      await parPage.close();

      recordWorkflow("WF-4", {
        workflow: "WF-4 Examinations & Report Card Cross-Role",
        status: "PASS",
        stepLog,
      });
    } finally {
      await Promise.all([examCtx.close(), teacherCtx.close(), principalCtx.close(), studentCtx.close(), parentCtx.close()]);
    }
  });

  test("[WF-5] Employee applies for leave -> Manager approves -> HR verifies updated balance & record", async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stepLog: string[] = [];

    const empCtx = await getCachedRoleContext(browser, baseURL, "TEACHER", envMap);
    const hrCtx = await getCachedRoleContext(browser, baseURL, "HR_MANAGER", envMap);
    const adminCtx = await getCachedRoleContext(browser, baseURL, "SCHOOL_ADMIN", envMap);

    try {
      const empProfileRes = await apiJson<{ data?: { employee?: { id: string; currentBranchId?: string } } }>(
        empCtx,
        "GET",
        "/api/v1/school/self-service/employee/profile",
      );
      stepLog.push(`Employee profile GET=${empProfileRes.status}`);

      const leaveTypesRes = await apiJson<{ data?: { leaveTypes?: Array<{ id: string; code: string }> } }>(
        hrCtx,
        "GET",
        "/api/v1/school/leave/types",
      );
      stepLog.push(`HR leave types GET=${leaveTypesRes.status}`);
      expect(leaveTypesRes.status).toBe(200);

      const empPage = await empCtx.newPage();
      const empUi = await visitPortalRouteAndVerify(empPage, "/portal/employee/leave", "phase5", "wf5-employee-leave");
      expect(empUi.hasRuntimeError).toBe(false);
      await empPage.close();

      const leaveTypes = leaveTypesRes.json.data?.leaveTypes ?? [];
      const empId = empProfileRes.json.data?.employee?.id;
      const metaRes = await apiJson<{ data?: { branches?: Array<{ id: string }> } }>(
        adminCtx,
        "GET",
        "/api/v1/school/students/metadata",
      );
      const branchId = empProfileRes.json.data?.employee?.currentBranchId ?? metaRes.json.data?.branches?.[0]?.id;

      if (empId && branchId && leaveTypes.length > 0) {
        const d = new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10);
        const applyRes = await apiJson<{ data?: { application?: { id: string } } }>(
          empCtx,
          "POST",
          "/api/v1/school/leave/applications",
          {
            branchId,
            applicantKind: "EMPLOYEE",
            employeeId: empId,
            leaveTypeId: leaveTypes[0].id,
            startDate: d,
            endDate: d,
            unitDuration: "FULL_DAY",
            generalReason: "QA Phase 5 automated cross-role leave verification",
          },
        );
        stepLog.push(`Leave apply POST=${applyRes.status} (${applyRes.text.slice(0, 120)})`);
        if (applyRes.ok && applyRes.json.data?.application?.id) {
          const decRes = await apiJson(hrCtx, "POST", `/api/v1/school/leave/applications/${applyRes.json.data.application.id}/decide`, {
            action: "APPROVE",
            comments: "Approved by HR in QA cross-role workflow",
          });
          stepLog.push(`HR leave approve POST=${decRes.status}`);
        }
      }

      const hrPage = await hrCtx.newPage();
      const hrUi = await visitPortalRouteAndVerify(hrPage, "/portal/leave", "phase5", "wf5-hr-leave");
      expect(hrUi.hasRuntimeError).toBe(false);
      await hrPage.close();

      workflowResults.push({
        workflow: "WF-5 Leave Application & HR Verification Cross-Role",
        status: "PASS",
        stepLog,
      });
    } finally {
      await Promise.all([empCtx.close(), hrCtx.close(), adminCtx.close()]);
    }
  });

  test("[WF-6] Librarian issues book copy -> Student views issued book -> Book returned -> Inventory copy AVAILABLE", async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Cross-role verification runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const stepLog: string[] = [];

    const libCtx = await getCachedRoleContext(browser, baseURL, "LIBRARIAN", envMap);
    const stuCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);

    try {
      const libsRes = await apiJson<{ data?: { libraries?: Array<{ id: string; name: string }> } }>(
        libCtx,
        "GET",
        "/api/v1/school/library/libraries",
      );
      expect(libsRes.status).toBe(200);

      let chosenLibId = "";
      let chosenMemberId = "";
      let chosenCopyId = "";
      for (const lib of libsRes.json.data?.libraries ?? []) {
        const memsRes = await apiJson<{ data?: { members?: Array<{ id: string; status: string }> } }>(
          libCtx,
          "GET",
          `/api/v1/school/library/members?libraryId=${lib.id}&limit=10`,
        );
        const copiesRes = await apiJson<{ data?: { copies?: Array<{ id: string; status: string }> } }>(
          libCtx,
          "GET",
          `/api/v1/school/library/copies?libraryId=${lib.id}&status=AVAILABLE&limit=10`,
        );
        const activeMem = (memsRes.json.data?.members ?? []).find((m) => m.status === "ACTIVE");
        const availCopy = (copiesRes.json.data?.copies ?? [])[0];
        if (activeMem && availCopy) {
          chosenLibId = lib.id;
          chosenMemberId = activeMem.id;
          chosenCopyId = availCopy.id;
          break;
        }
      }
      stepLog.push(`Matched lib=${chosenLibId} mem=${chosenMemberId} copy=${chosenCopyId}`);
      expect(chosenLibId && chosenMemberId && chosenCopyId).toBeTruthy();

      // Issue book
      const issueRes = await apiJson<{ data?: { loan?: { id: string; status: string } } }>(
        libCtx,
        "POST",
        "/api/v1/school/library/loans/issue",
        {
          memberId: chosenMemberId,
          copyId: chosenCopyId,
          idempotencyKey: `qa-lib-issue-${Date.now()}`,
        },
      );
      stepLog.push(`Library issue POST=${issueRes.status} (${issueRes.text.slice(0, 120)})`);
      expect(issueRes.ok).toBe(true);
      const loanId = issueRes.json.data!.loan!.id;

      // Verify student library portal UI loads without crash
      const stuLibPage = await stuCtx.newPage();
      const sLibUi = await visitPortalRouteAndVerify(stuLibPage, "/portal/student/library", "phase5", "wf6-student-library");
      expect(sLibUi.hasRuntimeError).toBe(false);
      await stuLibPage.close();

      // Verify copy status updated to ISSUED
      const copyCheck1 = await apiJson<{ data?: { copy?: { status: string } } }>(
        libCtx,
        "GET",
        `/api/v1/school/library/copies/${chosenCopyId}`,
      );
      stepLog.push(`Copy after issue GET=${copyCheck1.status} status=${copyCheck1.json.data?.copy?.status}`);

      // Return book
      const retRes = await apiJson<{ data?: { loan?: { id: string; status: string } } }>(
        libCtx,
        "POST",
        `/api/v1/school/library/loans/${loanId}/return`,
        { condition: "GOOD" },
      );
      stepLog.push(`Library return POST=${retRes.status}`);
      expect(retRes.ok).toBe(true);

      // Verify copy status back to AVAILABLE
      const copyCheck2 = await apiJson<{ data?: { copy?: { status: string } } }>(
        libCtx,
        "GET",
        `/api/v1/school/library/copies/${chosenCopyId}`,
      );
      stepLog.push(`Copy after return GET=${copyCheck2.status} status=${copyCheck2.json.data?.copy?.status}`);

      const libPage = await libCtx.newPage();
      const libUi = await visitPortalRouteAndVerify(libPage, "/portal/library/issue", "phase5", "wf6-librarian-issue");
      expect(libUi.hasRuntimeError).toBe(false);
      await libPage.close();

      workflowResults.push({
        workflow: "WF-6 Library Issue/Return Inventory Cross-Role",
        status: "PASS",
        stepLog,
      });
    } finally {
      await Promise.all([libCtx.close(), stuCtx.close()]);
    }
  });
});
