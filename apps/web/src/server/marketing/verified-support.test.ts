import { it, expect, vi, beforeEach } from "vitest";
import { verifiedLookup } from "./verified-support.service";
import { POST } from "@/app/api/v1/school/verified-support/route";
import { portalOrigin } from "./verified-portal";
import type { LookupContext, LookupTopic } from "@/features/verified-support/lookup";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  workspace: vi.fn(),
  school: vi.fn(),
  auth: vi.fn(),
  ledger: vi.fn(),
  teacher: vi.fn(),
  exams: vi.fn(),
  tx: {
    guardianAccountLink: { findFirst: vi.fn() },
    studentAccountLink: { findFirst: vi.fn() },
    studentGuardianRelationship: { findMany: vi.fn() },
    studentEnrollment: { findMany: vi.fn() },
    studentDailyAttendance: { groupBy: vi.fn() },
    studentAttendanceSession: { findFirst: vi.fn() },
    studentExaminationResult: { findFirst: vi.fn() },
  },
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActorWithSession: mocks.session,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: mocks.workspace,
}));
vi.mock("./public-school-guide.service", () => ({
  resolveLookupSchool: mocks.school,
  publicHostname: /^[a-z.]+$/,
}));
vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: (_: unknown, _opts: unknown, fn: (tx: typeof mocks.tx) => unknown) =>
    fn(mocks.tx),
}));
vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: mocks.auth,
}));
vi.mock("@/server/finance/fees.service", () => ({ getStudentFinancialLedger: mocks.ledger }));
vi.mock("@/server/workspace/teacher-portal.service", () => ({ runTeacherPortalTx: mocks.teacher }));
vi.mock("@/server/examinations/examinations-auth", () => ({
  runExaminationsTransaction: mocks.exams,
}));
const actor = {
  schoolId: "school",
  userId: "user",
  membershipId: "member",
  twoFactorVerifiedAt: null,
};
const c = {
  ...actor,
  schoolStatus: "ACTIVE",
  academicSessionId: "term",
  authorizedBranchIds: ["main"],
  branchId: null,
  policyVersion: 1,
  planVersion: 2,
};
const input = (topic: LookupTopic): LookupContext => ({
  site: "lotus.example",
  ref: "a".repeat(24),
  topic,
  language: "en",
});
const grant = (permissionKey: string, scope = "LINKED") => ({
  permissionKey,
  scopes: [scope],
  schoolId: "school",
  branchId: null,
  restrictedResourceIds: [],
});
const auth = (role = "PARENT", scope = "LINKED") => ({
  roleIds: [role],
  roleKeys: [role],
  enabledFeatures: ["attendance", "fees", "examinations"],
  policyVersion: 1,
  planVersion: 2,
  scopedGrants: ["fees.view", "payments.view", "attendance.view", "results.view"].map((p) =>
    grant(p, scope),
  ),
  denies: [],
});
const enrollment = {
  id: "enrollment",
  branchId: "main",
  studentId: "child",
  className: "7",
  sectionName: "A",
  student: { currentBranchId: "main", preferredDisplayName: "Demo student" },
  branch: { name: "Central" },
};
const row = { schoolId: "school", branchId: "main", studentId: "child" };
const payment = {
  ...row,
  status: "VERIFIED",
  amountMinor: "50050",
  currency: "INR",
  receipt: {
    schoolId: "school",
    issuedAt: "2026-01-04",
    cancelledAt: null,
    receiptNumber: "R-7",
    snapshot: "private",
  },
};
const identity = () => ({
  actor,
  authMode: "COOKIE",
  rawSessionToken: "test session",
  session: {
    userStatus: "ACTIVE",
    sessionId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 150000),
    absoluteExpiresAt: new Date(Date.now() + 250000),
  },
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(identity());
  mocks.workspace.mockResolvedValue({ status: "READY", context: c });
  mocks.school.mockResolvedValue({ branchId: null });
  mocks.auth.mockResolvedValue(auth());
  mocks.tx.guardianAccountLink.findFirst.mockResolvedValue({ id: "guardian", guardianId: "g" });
  mocks.tx.studentGuardianRelationship.findMany.mockResolvedValue([
    { id: "rel", studentId: "child" },
  ]);
  mocks.tx.studentAccountLink.findFirst.mockResolvedValue({ id: "own", studentId: "child" });
  mocks.tx.studentEnrollment.findMany.mockResolvedValue([enrollment]);
  mocks.ledger.mockResolvedValue({
    student: { id: "child" },
    currency: "INR",
    payments: [
      payment,
      {
        ...payment,
        receipt: { ...payment.receipt, issuedAt: "2026-03-01", cancelledAt: "2026-03-03" },
      },
      { ...payment, branchId: "other", receipt: { ...payment.receipt, issuedAt: "2026-06-01" } },
    ],
    invoices: [
      { ...row, status: "ISSUED", outstandingMinor: "799" },
      { ...row, status: "DRAFT", outstandingMinor: "9500" },
      { ...row, branchId: "other", status: "PAID", outstandingMinor: "1000" },
    ],
  });
  mocks.exams.mockImplementation((_p, fn) =>
    fn(mocks.tx, {
      schoolId: "school",
      actorMembershipId: "member",
      selfStudentId: "child",
      linkedStudentIds: ["child"],
    }),
  );
  mocks.tx.studentExaminationResult.findFirst.mockResolvedValue({
    examination: { name: "Term 1" },
    obtainedMarksTotal: 74,
    maxMarksTotal: 80,
    overallGrade: "A",
    remarks: "private",
  });
});
async function choose(topic: LookupTopic) {
  const r = await verifiedLookup(input(topic));
  if (!("choices" in r)) throw Error("Expected selection");
  expect(r.choices).toHaveLength(1);
  expect(r.choices[0]!.key).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(r)).not.toContain("child");
  return { key: r.choices[0]!.key, expires: r.expires };
}
it("returns only verified, uncancelled receipts and branch-specific issued balances", async () => {
  const r = await verifiedLookup(input("receipt"), await choose("receipt"));
  expect(r).toMatchObject({
    summary: { kind: "receipt", number: "R-7", date: "2026-01-04", amount: "INR 500.50" },
  });
  expect(JSON.stringify(r)).not.toMatch(/private|enrollment|child/);
  expect(mocks.tx.studentGuardianRelationship.findMany.mock.calls[0]![0].where).toMatchObject({
    schoolId: "school",
    verifiedAt: { not: null },
    status: "ACTIVE",
    revokedAt: null,
    canAccessFees: true,
  });
  expect(await verifiedLookup(input("balance"), await choose("balance"))).toMatchObject({
    summary: { amount: "INR 7.99" },
  });
});
it.each(["PARENT", "STUDENT"])(
  "requests published, non-withheld results with a published version for %s",
  async (role) => {
    if (role === "STUDENT") mocks.auth.mockResolvedValue(auth(role, "OWN"));
    const r = await verifiedLookup(input("results"), await choose("results"));
    expect(r).toMatchObject({
      summary: { kind: "results", exam: "Term 1", marks: "74 / 80", grade: "A" },
    });
    expect(JSON.stringify(r)).not.toContain("private");
    expect(mocks.tx.studentExaminationResult.findFirst.mock.calls[0]![0].where).toEqual({
      ...row,
      academicSessionId: "term",
      studentEnrollmentId: "enrollment",
      isPublished: true,
      resultVersion: { isPublished: true },
      status: { not: "WITHHELD" },
    });
  },
);
it("checks assignment again, never returning a roster", async () => {
  mocks.auth.mockResolvedValue(auth("TEACHER", "ASSIGNED"));
  const key = {
    branchId: "main",
    academicSessionId: "term",
    className: "8",
    sectionId: "s",
    academicClassId: "grade",
    sectionName: "A",
  };
  const ctx = {
    schoolId: "school",
    actorId: "user",
    actorMembershipId: "member",
    activeAcademicSessionId: "term",
    employeeId: "e",
    allClassKeys: [key],
  };
  mocks.teacher.mockImplementation((_, fn) => fn(mocks.tx, ctx));
  mocks.tx.studentAttendanceSession.findFirst.mockResolvedValue({
    attendanceDate: new Date("2026-01-02"),
    markedCount: 25,
    totalEligible: 27,
    private: "roster",
  });
  const selection = await choose("class");
  const result = await verifiedLookup(input("class"), selection);
  expect(result).toMatchObject({
    summary: { kind: "class", marked: 25, eligible: 27, date: "2026-01-02" },
  });
  expect(JSON.stringify(result)).not.toContain("roster");
  expect(mocks.tx.studentAttendanceSession.findFirst.mock.calls[0]![0].where).toMatchObject({
    academicClassId: "grade",
    sectionId: "s",
    branchId: "main",
    submissionState: { in: ["FINALIZED", "LOCKED"] },
  });
  ctx.allClassKeys = [];
  await expect(verifiedLookup(input("class"), selection)).rejects.toMatchObject({ status: 403 });
});
it("uses finalized totals for the verified student's enrollment", async () => {
  mocks.auth.mockResolvedValue(auth("STUDENT", "OWN"));
  mocks.tx.studentDailyAttendance.groupBy.mockResolvedValue([
    { status: "PRESENT", _count: { _all: 10 } },
    { status: "ABSENT", _count: { _all: 1 } },
  ]);
  expect(await verifiedLookup(input("attendance"), await choose("attendance"))).toMatchObject({
    summary: { recorded: 11, present: 10, absent: 1 },
  });
  expect(mocks.tx.studentDailyAttendance.groupBy.mock.calls[0]![0].where).toMatchObject({
    ...row,
    studentEnrollmentId: "enrollment",
    academicSessionId: "term",
    session: { submissionState: { in: ["FINALIZED", "LOCKED"] } },
  });
});
it.each([
  "session",
  "logout",
  "expired",
  "wrong school",
  "branch",
  "permission",
  "module",
  "role",
  "revoked link",
  "child",
  "deny",
  "policy",
  "tampered",
  "scope",
  "topic",
  "stale choice",
  "suspended",
  "mfa",
])("denies %s before loading a ledger", async (change) => {
  const selection = await choose("receipt");
  const next = identity();
  const grants = auth();
  if (change === "session") mocks.session.mockResolvedValue(next);
  if (change === "logout") mocks.session.mockResolvedValue(null);
  if (change === "expired")
    mocks.session.mockResolvedValue({
      ...next,
      session: { ...next.session, expiresAt: new Date(0) },
    });
  if (change === "wrong school") mocks.school.mockResolvedValue(null);
  if (change === "branch") mocks.school.mockResolvedValue({ branchId: "other" });
  if (change === "permission")
    mocks.auth.mockResolvedValue({ ...grants, scopedGrants: [grant("fees.view")] });
  if (change === "module") mocks.auth.mockResolvedValue({ ...grants, enabledFeatures: [] });
  if (change === "role") mocks.auth.mockResolvedValue({ ...grants, roleKeys: ["STUDENT"] });
  if (change === "revoked link")
    mocks.tx.studentGuardianRelationship.findMany.mockResolvedValue([]);
  if (change === "child") {
    mocks.tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { id: "new", studentId: "second" },
    ]);
    mocks.tx.studentEnrollment.findMany.mockResolvedValue([{ ...enrollment, studentId: "second" }]);
  }
  if (change === "deny")
    mocks.auth.mockResolvedValue({ ...grants, scopedDenies: [grant("fees.view")] });
  if (change === "policy") mocks.auth.mockResolvedValue({ ...grants, policyVersion: 3 });
  if (change === "tampered") selection.key = "f".repeat(64);
  if (change === "scope") mocks.auth.mockResolvedValue(auth("PARENT", "OWN"));
  if (change === "stale choice") selection.expires = Date.now() - 1;
  if (change === "suspended")
    mocks.workspace.mockResolvedValue({
      status: "READY",
      context: { ...c, schoolStatus: "SUSPENDED" },
    });
  if (change === "mfa") mocks.auth.mockResolvedValue({ ...grants, requiresTwoFactor: true });
  await expect(
    verifiedLookup(input(change === "topic" ? "balance" : "receipt"), selection),
  ).rejects.toMatchObject({ status: change === "logout" || change === "expired" ? 401 : 403 });
  expect(mocks.ledger).not.toHaveBeenCalled();
});
it("requires a portal-origin POST, rejects arbitrary IDs, and never caches private fields", async () => {
  const post = (body: unknown, origin = portalOrigin) =>
    POST(
      new Request(portalOrigin + "/api/v1/school/verified-support", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: new URL(portalOrigin).host,
          "x-arclivo-host-category": "SCHOOL_PORTAL",
          origin,
        },
        body: JSON.stringify(body),
      }),
    );
  const context = input("receipt");
  expect((await post({ context }, "https://lotus.example")).status).toBe(403);
  expect((await post({ context, studentId: "child" })).status).toBe(400);
  expect((await post({ context: { ...context, role: "PARENT" } })).status).toBe(400);
  const result = await post({ context });
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toContain("no-store");
  mocks.session.mockResolvedValue(null);
  const denied = await post({ context });
  expect(denied.status).toBe(401);
  expect(await denied.text()).toBe("null");
});
