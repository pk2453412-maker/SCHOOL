import { describe, it, expect, vi, beforeEach } from "vitest";
import { executeGlobalErpSearch } from "@/server/search/search.service";

const tx = vi.hoisted(() => ({
  guardianAccountLink: { findFirst: vi.fn() },
  studentGuardianRelationship: { findMany: vi.fn() },
  studentEnrollment: { findMany: vi.fn() },
  academicClass: { findMany: vi.fn() },
  assignment: { findMany: vi.fn() },
  studentDocument: { findMany: vi.fn() },
  schoolEvent: { findMany: vi.fn() },
  schoolNotice: { findMany: vi.fn() },
  studentFeeInvoice: { findMany: vi.fn() },
}));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/tenant", () => ({
  withTenantTransaction: (_: unknown, scope: unknown, cb: (db: typeof tx) => unknown) => cb(tx),
}));
vi.mock("@/features/navigation/erp-module-registry", () => ({ erpModuleRegistry: [] }));
vi.mock("@/server/workspace/workspace.service", () => ({}));
const workspace = {
  status: "READY",
  authorizedBranches: [],
  context: {
    schoolId: "school",
    userId: "user",
    branchId: null,
    branchScopeMode: "ALL_AUTHORIZED",
    authorizedBranchIds: ["branch"],
    academicSessionId: "term",
    membershipId: "member",
    roleIds: ["parent-role", "student-role"],
    roleKeys: ["PARENT", "STUDENT"],
    roleNames: ["Parent", "Student"],
    permissions: ["school.view", "users.view"],
    scopedPermissions: [],
    schoolWidePermissions: ["school.view", "users.view"],
    enabledFeatures: [],
    timezone: "Asia/Kolkata",
    locale: "en",
    currency: "INR",
    schoolStatus: "ACTIVE",
    hasSchoolWideAccess: false,
    policyVersion: 1,
  },
} as unknown as Parameters<typeof executeGlobalErpSearch>[0]["workspace"];
const search = (category?: string) =>
  executeGlobalErpSearch({
    workspace,
    query: "test",
    category,
    guardianStudentId: "child",
    bypassRateLimit: true,
  });
describe("parent search", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.guardianAccountLink.findFirst.mockResolvedValue({ guardianId: "guardian" });
    tx.studentGuardianRelationship.findMany.mockResolvedValue([]);
    tx.studentEnrollment.findMany.mockResolvedValue([
      {
        studentId: "child",
        branchId: "branch",
        academicSessionId: "term",
        className: "10",
        sectionName: "B",
      },
    ]);
  });
  it("requires an active, verified relationship even with another workspace role", async () => {
    expect((await search()).totalCount).toBe(0);
    expect(tx.studentGuardianRelationship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          guardianId: "guardian",
          studentId: "child",
          schoolId: "school",
          verifiedAt: { not: null },
          status: "ACTIVE",
          revokedAt: null,
          student: { archivedAt: null },
        }),
      }),
    );
    expect(tx.studentFeeInvoice.findMany).not.toHaveBeenCalled();
    expect(tx.schoolNotice.findMany).not.toHaveBeenCalled();
  });
  it("limits event search to the child's branches and general events", async () => {
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { studentId: "child", canReceiveNotifications: true },
    ]);
    tx.schoolEvent.findMany.mockResolvedValue([
      { id: "event", startAt: new Date(), title: "test" },
    ]);
    expect((await search("events")).totalCount).toBe(1);
    expect(tx.schoolEvent.findMany.mock.calls[0][0].where.AND).toEqual([
      { OR: [{ branchId: null }, { branchId: { in: ["branch"] } }] },
    ]);
    expect(tx.schoolNotice.findMany).not.toHaveBeenCalled();
  });
  it("keeps sibling homework and other sections out of the results", async () => {
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { studentId: "child", canAccessAcademics: true },
    ]);
    tx.academicClass.findMany.mockResolvedValue([
      {
        name: "10",
        id: "ten",
        branchId: "branch",
        academicSessionId: "term",
        sections: [{ name: "B", id: "b" }],
      },
    ]);
    tx.assignment.findMany.mockResolvedValue(
      ["child", "sibling", "otherSection"].map((id) => ({
        id,
        title: "test",
        dueAt: new Date(),
        academicClassId: "ten",
        classroomId: "room",
        classroom: { classSectionId: id === "otherSection" ? "a" : "b" },
        audiences: [
          {
            audienceType: "SELECTED_STUDENTS",
            targetId: "room",
            studentIdsJson: [id === "sibling" ? "sibling" : "child"],
          },
        ],
      })),
    );
    const result = await search("lms");
    expect(result.groups[0].items.map((item) => item.id)).toEqual(["parent-hw:child"]);
  });
  it("does not grant report card access from document access alone", async () => {
    tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { studentId: "child", canAccessDocuments: true },
    ]);
    tx.studentDocument.findMany.mockResolvedValue([]);
    await search("documents");
    expect(tx.studentDocument.findMany.mock.calls[0][0].where).toMatchObject({
      studentId: { in: ["child"] },
      OR: [
        { category: { in: ["TRANSFER_CERTIFICATE", "CERTIFICATE"] } },
        { category: "REPORT_CARD", studentId: { in: [] } },
      ],
    });
  });
});
