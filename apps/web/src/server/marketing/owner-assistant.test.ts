import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/school/owner-assistant/route";
import { ownerContextKey } from "@/server/school/owner-assistant-context";
import type { SchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { portalOrigin } from "./verified-portal";

const m = vi.hoisted(() => ({
  identity: vi.fn(),
  workspace: vi.fn(),
  authorize: vi.fn(),
  send: vi.fn(),
  audit: vi.fn(),
  storage: vi.fn(),
  entitlement: vi.fn(),
  tx: {
    schoolRoleAssignment: { findFirst: vi.fn() },
    featureDefinition: { findUnique: vi.fn() },
    employee: { count: vi.fn() },
    studentDailyAttendance: { groupBy: vi.fn() },
    supportTicket: { findMany: vi.fn() },
    supportTicketCategory: { findFirst: vi.fn(), findMany: vi.fn() },
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
  },
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActorWithSession: m.identity,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: m.workspace,
}));
vi.mock("./public-school-guide.service", () => ({ publicHostname: /^[a-z.]+$/ }));
vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: (_: unknown, _ctx: unknown, cb: (tx: typeof m.tx) => unknown) => cb(m.tx),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: m.audit }));
vi.mock("@arclivo/permissions/server", () => ({
  authorizeSchoolPermissionInTransaction: m.authorize,
}));
vi.mock("@/server/school/storage-quota", () => ({ getSchoolStorageSummary: m.storage }));
vi.mock("@/server/school/school-support.service", () => ({
  createSchoolSupportTicketInTransaction: m.send,
}));
vi.mock("@/server/school/website-entitlements", () => ({
  assertWebsiteBuilderWriteEntitlement: m.entitlement,
}));
const actor = { schoolId: "lotus", membershipId: "member", userId: "owner" };
const makeContext = () =>
  ({
    ...actor,
    branchId: "east",
    schoolStatus: "ACTIVE",
    roleKeys: ["SCHOOL_OWNER"],
    authorizedBranchIds: ["east", "west"],
    academicSessionId: "term",
    timezone: "Asia/Kolkata",
    policyVersion: 1,
    planVersion: 2,
    permissions: [
      "school.support.view_own",
      "school.support.create",
      "employees.view",
      "attendance.view",
      "school.billing.view",
      "fees.view",
      "payments.view",
      "school.website.view",
      "school.website.edit_content",
      "school.website.publish",
    ],
    enabledFeatures: ["attendance", "fees", "hr", "website-builder"],
  }) as SchoolWorkspaceContext;
let context = makeContext();
let scope = "";
const session = {
  userStatus: "ACTIVE",
  sessionId: "",
  branchId: "east",
  expiresAt: new Date(),
  absoluteExpiresAt: new Date(),
};
const ticket = {
  kind: "ticket",
  subject: "Check attendance",
  description: "Please help with finalization",
  categoryId: "12345678-1234-4123-8123-123456789abc",
};
const post = (body: object, headers: Record<string, string> = {}) =>
  POST(
    new Request(portalOrigin + "/api/v1/school/owner-assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: portalOrigin,
        host: new URL(portalOrigin).host,
        "x-arclivo-host-category": "SCHOOL_PORTAL",
        ...headers,
      },
      body: JSON.stringify({ scope, ...body }),
    }),
  );
const read = (topic: string) => post({ action: "read", topic });
const review = async (draft: object) => {
  const response = await post({ action: "review", draft });
  expect(response.status).toBe(200);
  return { action: "confirm", confirmed: true, ...(await response.json()) };
};
beforeEach(() => {
  vi.clearAllMocks();
  context = makeContext();
  scope = ownerContextKey(context);
  Object.assign(session, {
    sessionId: crypto.randomUUID(),
    branchId: "east",
    expiresAt: new Date(Date.now() + 600000),
    absoluteExpiresAt: new Date(Date.now() + 600000),
  });
  m.identity.mockResolvedValue({
    actor,
    authMode: "COOKIE",
    rawSessionToken: "test-only",
    session,
  });
  m.workspace.mockResolvedValue({
    status: "READY",
    context,
    currentBranch: { name: "East" },
    branding: { schoolName: "Lotus" },
    subscriptionSummary: { planName: "Pro", status: "ACTIVE", renewsAt: "2026-06-01T19:00:00Z" },
  });
  m.authorize.mockResolvedValue({ allowed: true, scope: "SCHOOL" });
  m.tx.schoolRoleAssignment.findFirst.mockResolvedValue({ id: "owner" });
  m.tx.supportTicketCategory.findFirst.mockResolvedValue({ id: ticket.categoryId });
  m.tx.$queryRaw.mockResolvedValue([]);
  m.tx.featureDefinition.findUnique.mockResolvedValue(null);
});
it("rejects unapproved Gemini topics and rechecks owner and support permissions", async () => {
  const body = { action: "gemini", topic: "login", language: "en" };
  expect((await post({ ...body, prompt: "private" })).status).toBe(400);
  expect((await post({ ...body, topic: "student-records" })).status).toBe(400);
  m.tx.schoolRoleAssignment.findFirst.mockResolvedValueOnce(null);
  expect((await post(body)).status).toBe(403);
  m.authorize.mockResolvedValueOnce({ allowed: false });
  expect((await post(body)).status).toBe(403);
  m.identity.mockResolvedValueOnce(null);
  expect((await post(body)).status).toBe(401);
});
it("accepts only same-origin cookie POSTs and exact input, with no caching", async () => {
  const body = { action: "read", topic: "attendance" };
  for (const headers of [
    { origin: "https://invalid.example" },
    { authorization: "Bearer nope" },
    { host: "invalid.example" },
  ] as Record<string, string>[]) {
    const r = await post(body, headers);
    expect(r.status).toBe(403);
    expect(r.headers.get("cache-control")).toContain("no-store");
  }
  expect((await post({ ...body, schoolId: "other" })).status).toBe(400);
  expect((await post({ ...body, branchId: "other" })).status).toBe(400);
  expect(m.identity).not.toHaveBeenCalled();
  m.identity.mockResolvedValue(null);
  expect((await read("fees")).status).toBe(401);
});
it.each([
  "role",
  "school",
  "branch",
  "session",
  "assignment",
  "policy",
  "permission",
  "scope",
  "feature",
  "expired",
])("rejects invalid %s before reading attendance", async (key) => {
  switch (key) {
    case "role":
      context.roleKeys = ["TEACHER"];
      break;
    case "school":
      context.schoolId = "other";
      scope = ownerContextKey(context);
      break;
    case "branch":
      context.authorizedBranchIds = ["west"];
      scope = ownerContextKey(context);
      break;
    case "session":
      session.branchId = "west";
      break;
    case "assignment":
      m.tx.schoolRoleAssignment.findFirst.mockResolvedValue(null);
      break;
    case "policy":
      context.policyVersion++;
      break;
    case "permission":
      m.authorize
        .mockResolvedValueOnce({ allowed: true, scope: "SCHOOL" })
        .mockResolvedValueOnce({ allowed: false });
      break;
    case "scope":
      m.authorize.mockResolvedValue({ allowed: true, scope: "BRANCH" });
      break;
    case "feature":
      context.enabledFeatures = [];
      break;
    case "expired":
      session.expiresAt = new Date(0);
  }
  expect((await read("attendance")).status).toBe(key === "expired" ? 401 : 403);
  expect(m.tx.studentDailyAttendance.groupBy).not.toHaveBeenCalled();
});
it("aggregates only finalized daily marks in the current term and branch", async () => {
  m.tx.studentDailyAttendance.groupBy.mockResolvedValue([
    { status: "PRESENT", _count: { _all: 21 } },
    { status: "ABSENT", _count: { _all: 2 } },
  ]);
  const view = await (await read("attendance")).json();
  expect(view).toMatchObject({
    school: "Lotus",
    branch: "East",
    timezone: "Asia/Kolkata",
    rows: [{ value: 23 }, { value: 21 }, { value: 2 }],
  });
  expect(Date.parse(view.checked)).toBeGreaterThan(Date.now() - 5000);
  expect(m.tx.studentDailyAttendance.groupBy.mock.calls[0]![0].where).toMatchObject({
    schoolId: "lotus",
    branchId: { in: ["east"] },
    academicSessionId: "term",
    session: { recordingMode: "DAILY", submissionState: { in: ["FINALIZED", "LOCKED"] } },
  });
});
it("keeps currency totals exact and uses the workspace date, timezone and branch", async () => {
  m.tx.$queryRaw.mockResolvedValue([
    { currency: "INR", amount: "999999999999999991", payments: 4n },
    { currency: "USD", amount: "7", payments: 1n },
  ]);
  const v = await (await read("fees")).json();
  expect(v.rows.map((row: { value: string }) => row.value)).toEqual([
    "5",
    "INR 9999999999999999.91",
    "USD 0.07",
  ]);
  const [sql, ...params] = m.tx.$queryRaw.mock.calls[0]!;
  expect(sql.join("")).toContain("status='VERIFIED'");
  expect(params).toEqual(["lotus", ["east"], v.date, "Asia/Kolkata", v.date, "Asia/Kolkata"]);
});
it("enforces disabled HR, including overrides on legacy schools", async () => {
  context.enabledFeatures = [];
  expect((await read("staff")).status).toBe(403);
  delete context.planVersion;
  scope = ownerContextKey(context);
  m.tx.featureDefinition.findUnique.mockResolvedValue({ id: "hr" });
  expect((await read("staff")).status).toBe(403);
  expect(m.tx.employee.count).not.toHaveBeenCalled();
  m.tx.featureDefinition.findUnique.mockResolvedValue(null);
  expect((await read("staff")).status).toBe(200);
});
it("restricts staffing to authorized branches and active employees", async () => {
  context.branchId = null;
  Object.assign(session, { branchId: null });
  scope = ownerContextKey(context);
  m.tx.employee.count.mockResolvedValueOnce(13).mockResolvedValueOnce(8);
  expect((await (await read("staff")).json()).rows).toEqual([
    { key: "staff", value: 13 },
    { key: "teachers", value: 8 },
  ]);
  expect(m.tx.employee.count).toHaveBeenCalledWith({
    where: {
      schoolId: "lotus",
      currentBranchId: { in: ["east", "west"] },
      status: "ACTIVE",
      archivedAt: null,
      isTeacher: true,
    },
  });
});
it("labels plan and capacity as school-wide and omits file details", async () => {
  const plan = await (await read("subscription")).json();
  expect(plan.branch).toBeNull();
  expect(plan.rows[2].value).toBe("2026-06-02");
  m.storage.mockResolvedValue({
    usedBytes: "1024",
    reservedBytes: "0",
    remainingBytes: "1024",
    limitBytes: "2048",
    categories: ["personal"],
  });
  const v = await (await read("storage")).json();
  expect(v.branch).toBeNull();
  expect(v.rows[3].value).toBe("1 KiB");
  expect(JSON.stringify(v)).not.toContain("personal");
});
it("only reads the owner's ticket numbers and statuses in this branch", async () => {
  await read("tickets");
  expect(m.tx.supportTicket.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { schoolId: "lotus", branchId: "east", createdByUserId: "owner" },
      select: { ticketNumber: true, status: true },
      take: 5,
    }),
  );
});
it("requires explicit, unmodified confirmation and rechecks category and permission", async () => {
  const confirm = await review(ticket);
  expect(m.send).not.toHaveBeenCalled();
  expect((await post({ ...confirm, confirmed: false })).status).toBe(400);
  expect((await post({ ...confirm, draft: { ...ticket, subject: "New subject" } })).status).toBe(
    403,
  );
  expect((await post({ ...confirm, expires: 1 })).status).toBe(409);
  m.tx.supportTicketCategory.findFirst.mockResolvedValueOnce(null);
  expect((await post(confirm)).status).toBe(403);
  context.permissions = context.permissions.filter((p) => p !== "school.support.create");
  expect((await post(confirm)).status).toBe(403);
  expect(m.send).not.toHaveBeenCalled();
  context.permissions.push("school.support.create");
  m.send.mockResolvedValue({ ticketNumber: "TKT-1", id: "private" });
  expect(await (await post(confirm)).json()).toEqual({ ticketNumber: "TKT-1" });
  expect(m.send).toHaveBeenCalledWith(
    m.tx,
    actor,
    expect.objectContaining({ branchId: "east", idempotencyKey: confirm.signature }),
  );
});
it("saves and audits only reviewed visibility, checks current publication rights and rejects stale edits", async () => {
  const { visibility } = await (await read("content")).json();
  const confirm = await review({ ...visibility, hidden: ["fees"] });
  expect(m.tx.$executeRaw).not.toHaveBeenCalled();
  context.permissions = context.permissions.filter((p) => p !== "school.website.publish");
  expect((await post(confirm)).status).toBe(403);
  context.permissions.push("school.website.publish");
  m.tx.$queryRaw.mockResolvedValueOnce([{ hidden: ["hours"] }]);
  expect((await post(confirm)).status).toBe(409);
  expect(m.audit).not.toHaveBeenCalled();
  expect((await post(confirm)).status).toBe(200);
  expect(m.tx.$executeRaw.mock.calls.at(-1)?.slice(1)).toEqual(["lotus", '["fees"]']);
  expect(m.audit).toHaveBeenCalledTimes(1);
});
