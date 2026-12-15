import {
  DEMO_ACADEMY_META,
  DEMO_ANNOUNCEMENTS,
  DEMO_EXAM_RESULTS,
  DEMO_TIMETABLE,
  INITIAL_DEMO_ADMISSIONS,
  INITIAL_DEMO_HOMEWORK,
  INITIAL_DEMO_INVOICES,
  INITIAL_DEMO_LEAVES,
  INITIAL_DEMO_STUDENTS,
} from "../fixtures/demo-academy-fixtures";
import type {
  DemoAttendanceStatus,
  DemoExamResult,
  DemoFeeInvoice,
  DemoPolicyResult,
  DemoRoleId,
  DemoSessionSnapshot,
  DemoStudentRecord,
  ExternalSideEffectKind,
} from "../types/demo-types";

export const DEMO_SESSION_TTL_MS = 30 * 60 * 1000;

const ALLOWED_DEMO_ROLES: readonly DemoRoleId[] = [
  "ADMIN",
  "PRINCIPAL",
  "TEACHER",
  "STUDENT",
  "PARENT",
  "ACCOUNTANT",
  "EMPLOYEE",
];

function generateDemoSessionId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `demo-${globalThis.crypto.randomUUID()}`;
  }
  return `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createIsolatedDemoSession(nowMs = Date.now()): DemoSessionSnapshot {
  return {
    sessionId: generateDemoSessionId(),
    createdAtMs: nowMs,
    expiresAtMs: nowMs + DEMO_SESSION_TTL_MS,
    activeRole: "ADMIN",
    activeParentChildId: DEMO_ACADEMY_META.parentLinkedStudentIds[0],
    schoolName: DEMO_ACADEMY_META.schoolName,
    schoolCode: DEMO_ACADEMY_META.schoolCode,
    academicSession: DEMO_ACADEMY_META.academicSession,
    teacherAssignedClassIds: [...DEMO_ACADEMY_META.teacherAssignedClassIds],
    parentLinkedStudentIds: [...DEMO_ACADEMY_META.parentLinkedStudentIds],
    students: INITIAL_DEMO_STUDENTS.map((s) => ({ ...s })),
    admissions: INITIAL_DEMO_ADMISSIONS.map((a) => ({ ...a })),
    homework: INITIAL_DEMO_HOMEWORK.map((h) => ({ ...h })),
    timetable: DEMO_TIMETABLE.map((t) => ({ ...t })),
    feeInvoices: INITIAL_DEMO_INVOICES.map((i) => ({ ...i })),
    examResults: DEMO_EXAM_RESULTS.map((r) => ({ ...r })),
    announcements: DEMO_ANNOUNCEMENTS.map((n) => ({ ...n })),
    leaveRequests: INITIAL_DEMO_LEAVES.map((l) => ({ ...l })),
    employeeCheckedIn: false,
    actionLog: [
      {
        id: `log-init-${nowMs}`,
        timestamp: new Date(nowMs).toISOString(),
        role: "ADMIN",
        action: "SESSION_INITIALIZED",
        outcome: "ALLOWED",
        detail: "Fresh isolated sandbox session created for Arclivo Demo Academy.",
      },
    ],
  };
}

export function isDemoSessionExpired(
  session: DemoSessionSnapshot,
  nowMs = Date.now(),
): boolean {
  return nowMs > session.expiresAtMs;
}

function appendLog(
  session: DemoSessionSnapshot,
  role: DemoRoleId | "SUPER_ADMIN",
  action: string,
  outcome: "ALLOWED" | "DENIED" | "BLOCKED_SIDE_EFFECT",
  detail: string,
  nowMs = Date.now(),
): DemoSessionSnapshot {
  return {
    ...session,
    actionLog: [
      {
        id: `log-${nowMs}-${session.actionLog.length + 1}`,
        timestamp: new Date(nowMs).toISOString(),
        role,
        action,
        outcome,
        detail,
      },
      ...session.actionLog.slice(0, 24),
    ],
  };
}

export function switchDemoRole(
  session: DemoSessionSnapshot,
  requestedRole: string,
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (isDemoSessionExpired(session, nowMs)) {
    return {
      session,
      result: {
        ok: false,
        code: "DEMO_SESSION_EXPIRED",
        message: "Demo session expired due to inactivity. Reset to start a fresh isolated session.",
      },
    };
  }

  if (requestedRole === "SUPER_ADMIN") {
    const next = appendLog(
      session,
      "SUPER_ADMIN",
      "SELECT_ROLE",
      "DENIED",
      "Super Admin is strictly excluded from public demonstration environments.",
      nowMs,
    );
    return {
      session: next,
      result: {
        ok: false,
        code: "SUPER_ADMIN_ROLE_PROHIBITED",
        message: "Super Admin platform operations are never exposed in public demos.",
      },
    };
  }

  if (!ALLOWED_DEMO_ROLES.includes(requestedRole as DemoRoleId)) {
    return {
      session,
      result: {
        ok: false,
        code: "ROLE_BOUNDARY_DENIED",
        message: `Unrecognized demonstration role: ${requestedRole}.`,
      },
    };
  }

  const nextRole = requestedRole as DemoRoleId;
  const updated = appendLog(
    { ...session, activeRole: nextRole },
    nextRole,
    "SELECT_ROLE",
    "ALLOWED",
    `Switched isolated context to ${nextRole}.`,
    nowMs,
  );
  return {
    session: updated,
    result: { ok: true, code: "OK", message: `Active role set to ${nextRole}.` },
  };
}

export function blockExternalSideEffectInDemo(
  session: DemoSessionSnapshot,
  effect: ExternalSideEffectKind,
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  const updated = appendLog(
    session,
    session.activeRole,
    `EXTERNAL_${effect}`,
    "BLOCKED_SIDE_EFFECT",
    `External action (${effect}) blocked at sandbox policy layer. Zero real notifications, payments, or builds sent.`,
    nowMs,
  );
  return {
    session: updated,
    result: {
      ok: false,
      code: "SANDBOX_SIDE_EFFECT_BLOCKED",
      message: `Real external action "${effect}" is disabled inside the public isolated demo sandbox.`,
    },
  };
}

export function markAttendanceInDemo(
  session: DemoSessionSnapshot,
  input: { studentId: string; status: DemoAttendanceStatus },
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (isDemoSessionExpired(session, nowMs)) {
    return {
      session,
      result: { ok: false, code: "DEMO_SESSION_EXPIRED", message: "Demo session expired." },
    };
  }

  const student = session.students.find((s) => s.id === input.studentId);
  if (!student) {
    return {
      session,
      result: { ok: false, code: "NOT_FOUND", message: "Fictional student record not found." },
    };
  }

  const canMark =
    session.activeRole === "ADMIN" ||
    session.activeRole === "PRINCIPAL" ||
    (session.activeRole === "TEACHER" &&
      session.teacherAssignedClassIds.includes(student.classId));

  if (!canMark) {
    const next = appendLog(
      session,
      session.activeRole,
      "MARK_ATTENDANCE",
      "DENIED",
      `Role ${session.activeRole} denied attendance update for ${student.name} (${student.className}).`,
      nowMs,
    );
    return {
      session: next,
      result: {
        ok: false,
        code: "ROLE_BOUNDARY_DENIED",
        message: `${session.activeRole} is not permitted to modify attendance for ${student.className}.`,
      },
    };
  }

  const nextStudents = session.students.map((s) =>
    s.id === student.id ? { ...s, todayAttendance: input.status } : s,
  );
  const next = appendLog(
    { ...session, students: nextStudents },
    session.activeRole,
    "MARK_ATTENDANCE",
    "ALLOWED",
    `Marked ${student.name} (${student.className}) as ${input.status} inside isolated visitor state.`,
    nowMs,
  );

  return {
    session: next,
    result: { ok: true, code: "OK", message: `${student.name} updated to ${input.status}.` },
  };
}

export function createHomeworkInDemo(
  session: DemoSessionSnapshot,
  input: { classId: string; subject: string; title: string; dueDate: string },
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (isDemoSessionExpired(session, nowMs)) {
    return {
      session,
      result: { ok: false, code: "DEMO_SESSION_EXPIRED", message: "Demo session expired." },
    };
  }

  const canAssign =
    session.activeRole === "ADMIN" ||
    session.activeRole === "PRINCIPAL" ||
    (session.activeRole === "TEACHER" &&
      session.teacherAssignedClassIds.includes(input.classId));

  if (!canAssign) {
    const next = appendLog(
      session,
      session.activeRole,
      "CREATE_HOMEWORK",
      "DENIED",
      `Role ${session.activeRole} denied homework creation for class ${input.classId}.`,
      nowMs,
    );
    return {
      session: next,
      result: {
        ok: false,
        code: "ROLE_BOUNDARY_DENIED",
        message: `Assigned class boundary prevents ${session.activeRole} from posting homework to ${input.classId}.`,
      },
    };
  }

  const cleanTitle = input.title.replace(/[<>]/g, "").trim().slice(0, 80);
  if (cleanTitle.length < 3) {
    return {
      session,
      result: { ok: false, code: "ROLE_BOUNDARY_DENIED", message: "Enter a valid homework title." },
    };
  }

  const classLabelMap: Record<string, string> = {
    "cls-8a": "Grade 8-A",
    "cls-9b": "Grade 9-B",
    "cls-6a": "Grade 6-A",
  };

  const newHw = {
    id: `hw-demo-${session.homework.length + 1}`,
    classId: input.classId,
    className: classLabelMap[input.classId] ?? input.classId,
    subject: input.subject.replace(/[<>]/g, "").trim().slice(0, 32) || "Science",
    title: cleanTitle,
    dueDate: input.dueDate || "2026-12-22",
    assignedBy: session.activeRole === "TEACHER" ? "Ms. Kavita Rao" : "Academic Office",
    submissionsCount: 0,
    totalStudents: 30,
  };

  const next = appendLog(
    { ...session, homework: [newHw, ...session.homework] },
    session.activeRole,
    "CREATE_HOMEWORK",
    "ALLOWED",
    `Created temporary homework "${cleanTitle}" for ${newHw.className}.`,
    nowMs,
  );
  return {
    session: next,
    result: { ok: true, code: "OK", message: `Added "${cleanTitle}" inside sandbox session.` },
  };
}

export function convertAdmissionInDemo(
  session: DemoSessionSnapshot,
  applicationId: string,
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (session.activeRole !== "ADMIN") {
    const next = appendLog(
      session,
      session.activeRole,
      "CONVERT_ADMISSION",
      "DENIED",
      `Only School Administrator can convert admission dossiers in demo.`,
      nowMs,
    );
    return {
      session: next,
      result: { ok: false, code: "ROLE_BOUNDARY_DENIED", message: "Administrator role required." },
    };
  }

  const app = session.admissions.find((a) => a.id === applicationId);
  if (!app || app.status === "CONVERTED") {
    return {
      session,
      result: { ok: false, code: "NOT_FOUND", message: "Pending application not found." },
    };
  }

  const enrolledStudent: DemoStudentRecord = {
    id: `stu-conv-${app.id}`,
    admissionNo: `ADA-2026-019${session.students.length + 1}`,
    name: app.applicantName,
    classId: app.targetClassId,
    className: app.targetClassName,
    guardianId: `grd-${app.id}`,
    guardianName: app.guardianName,
    attendancePercent: 100,
    todayAttendance: "UNMARKED",
  };

  const nextAdmissions = session.admissions.map((a) =>
    a.id === app.id ? { ...a, status: "CONVERTED" as const } : a,
  );

  const next = appendLog(
    {
      ...session,
      admissions: nextAdmissions,
      students: [enrolledStudent, ...session.students],
    },
    session.activeRole,
    "CONVERT_ADMISSION",
    "ALLOWED",
    `Converted applicant ${app.applicantName} into enrolled directory (${enrolledStudent.admissionNo}).`,
    nowMs,
  );

  return {
    session: next,
    result: { ok: true, code: "OK", message: `Converted ${app.applicantName} into demo enrollment.` },
  };
}

export function recordSandboxFeeReceiptInDemo(
  session: DemoSessionSnapshot,
  invoiceId: string,
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (session.activeRole !== "ACCOUNTANT" && session.activeRole !== "ADMIN") {
    const next = appendLog(
      session,
      session.activeRole,
      "RECORD_FEE_SANDBOX",
      "DENIED",
      `Role ${session.activeRole} is denied fee accounting mutations.`,
      nowMs,
    );
    return {
      session: next,
      result: {
        ok: false,
        code: "ROLE_BOUNDARY_DENIED",
        message: "Only Accountant or School Administrator can post illustrative fee receipts.",
      },
    };
  }

  const target = session.feeInvoices.find((inv) => inv.id === invoiceId);
  if (!target || target.status === "PAID") {
    return {
      session,
      result: { ok: false, code: "NOT_FOUND", message: "Due illustrative invoice not found." },
    };
  }

  const receiptNo = `ADA-REC-009${session.actionLog.length + 10}`;
  const nextInvoices: DemoFeeInvoice[] = session.feeInvoices.map((inv) =>
    inv.id === invoiceId ? { ...inv, status: "PAID", receiptNo } : inv,
  );

  const next = appendLog(
    { ...session, feeInvoices: nextInvoices },
    session.activeRole,
    "RECORD_FEE_SANDBOX",
    "ALLOWED",
    `Generated illustrative receipt ${receiptNo} for ${target.invoiceNo}. Zero live payment gateway called.`,
    nowMs,
  );

  return {
    session: next,
    result: { ok: true, code: "OK", message: `Illustrative receipt ${receiptNo} issued locally.` },
  };
}

export function submitStaffLeaveInDemo(
  session: DemoSessionSnapshot,
  input: { days: number; reason: string },
  nowMs = Date.now(),
): { session: DemoSessionSnapshot; result: DemoPolicyResult } {
  if (session.activeRole !== "EMPLOYEE" && session.activeRole !== "TEACHER") {
    return {
      session,
      result: {
        ok: false,
        code: "ROLE_BOUNDARY_DENIED",
        message: "Staff leave preview applies to Employee or Teacher roles.",
      },
    };
  }

  const reason = input.reason.replace(/[<>]/g, "").trim().slice(0, 80);
  if (!reason || input.days < 1 || input.days > 14) {
    return {
      session,
      result: { ok: false, code: "ROLE_BOUNDARY_DENIED", message: "Provide 1–14 days and a reason." },
    };
  }

  const nextLeave = {
    id: `lv-${session.leaveRequests.length + 1}`,
    employeeName: session.activeRole === "TEACHER" ? "Ms. Kavita Rao" : "Mr. Suresh Menon",
    days: input.days,
    reason,
    status: "PENDING_DEMO" as const,
  };

  const next = appendLog(
    { ...session, leaveRequests: [nextLeave, ...session.leaveRequests] },
    session.activeRole,
    "SUBMIT_LEAVE_SANDBOX",
    "ALLOWED",
    `Logged temporary leave preview (${input.days} day(s)) in isolated session.`,
    nowMs,
  );

  return {
    session: next,
    result: { ok: true, code: "OK", message: "Leave request preview saved in session." },
  };
}

export function getVisibleStudentsForSession(session: DemoSessionSnapshot): DemoStudentRecord[] {
  switch (session.activeRole) {
    case "ADMIN":
    case "PRINCIPAL":
      return session.students;
    case "TEACHER":
      return session.students.filter((s) =>
        session.teacherAssignedClassIds.includes(s.classId),
      );
    case "STUDENT":
      return session.students.filter((s) => s.id === DEMO_ACADEMY_META.demoStudentId);
    case "PARENT":
      return session.students.filter((s) =>
        session.parentLinkedStudentIds.includes(s.id),
      );
    case "ACCOUNTANT":
      return session.students.filter((s) =>
        session.feeInvoices.some((inv) => inv.studentId === s.id),
      );
    case "EMPLOYEE":
      return [];
  }
}

export function getVisibleExamResultsForSession(
  session: DemoSessionSnapshot,
  targetStudentId?: string,
): DemoExamResult[] {
  if (session.activeRole === "EMPLOYEE" || session.activeRole === "ACCOUNTANT") {
    return [];
  }
  if (session.activeRole === "STUDENT") {
    return session.examResults.filter(
      (r) => r.studentId === DEMO_ACADEMY_META.demoStudentId && r.published,
    );
  }
  if (session.activeRole === "PARENT") {
    const childId = session.parentLinkedStudentIds.includes(
      targetStudentId ?? session.activeParentChildId,
    )
      ? (targetStudentId ?? session.activeParentChildId)
      : session.parentLinkedStudentIds[0]!;
    return session.examResults.filter((r) => r.studentId === childId && r.published);
  }
  if (session.activeRole === "TEACHER") {
    const allowedIds = new Set(
      session.students
        .filter((s) => session.teacherAssignedClassIds.includes(s.classId))
        .map((s) => s.id),
    );
    return session.examResults.filter((r) => allowedIds.has(r.studentId));
  }
  return [...session.examResults];
}

export function formatPaiseToInr(paiseString: string): string {
  const value = BigInt(paiseString);
  const whole = value / 100n;
  const cents = value % 100n;
  return `₹${whole.toLocaleString("en-IN")}${cents === 0n ? "" : `.${cents.toString().padStart(2, "0")}`}`;
}

export function resetScopedDemoSession(
  store: Map<string, DemoSessionSnapshot>,
  targetSessionId: string,
  nowMs = Date.now(),
): DemoSessionSnapshot {
  const existing = store.get(targetSessionId);
  const fresh = createIsolatedDemoSession(nowMs);
  const preserved: DemoSessionSnapshot = {
    ...fresh,
    sessionId: targetSessionId,
    activeRole: existing?.activeRole ?? "ADMIN",
  };
  store.set(targetSessionId, preserved);
  return preserved;
}
