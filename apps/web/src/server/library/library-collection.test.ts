import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  listLibraryBooks,
  findLibraryCandidates,
  registerLibraryMember,
  updateLibraryMember,
  addLibraryBookCopy,
} from "./library.service";
import { updateLibraryCopy } from "./library-phase2.service";
const tx = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  library: { findFirst: vi.fn() },
  libraryBookCopy: { findFirst: vi.fn(), groupBy: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  libraryBookEdition: { findFirst: vi.fn() },
  libraryBookTitle: { findMany: vi.fn() },
  libraryMember: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  libraryLoan: { count: vi.fn() },
  libraryReservation: { count: vi.fn() },
  student: { findFirst: vi.fn(), findMany: vi.fn() },
  employee: { findMany: vi.fn() },
  access: vi.fn(),
}));
vi.mock("./library-auth", () => ({
  LibraryServiceError: class extends Error {
    constructor(
      message: string,
      public status: number,
      public code: string,
    ) {
      super(message);
    }
  },
  assertLibraryBranchAccess: tx.access,
  runLibraryTransaction: (
    permission: string,
    work: (client: typeof tx, scope: object) => unknown,
  ) =>
    work(tx, {
      schoolId: "school",
      branchId: "b",
      timezone: "Asia/Kolkata",
      actor: {},
      permission,
    }),
}));
vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({ grants: [] }),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("./library-barcode-pdf.service", () => ({ generateBarcodeLabelsPdf: vi.fn() }));
const libraryId = "62a7787f-de26-4d21-9db0-c1bd5237eac8";
const studentId = "efed2986-d9df-413b-8c2d-797d4d97a84f";
const editionId = "45b448b3-44ba-4391-b58d-32919ad4f503";
describe("Catalog and membership rules", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.library.findFirst.mockResolvedValue({ id: libraryId, branchId: "b" });
    tx.libraryBookEdition.findFirst.mockResolvedValue({ id: editionId });
  });
  it("uses the same branch filter for inventory matches and totals across editions", async () => {
    tx.libraryBookTitle.findMany.mockResolvedValue([
      { title: "Book", editions: [{ id: "e1" }, { id: "e2" }] },
    ]);
    tx.libraryBookCopy.groupBy.mockResolvedValue([
      { editionId: "e1", status: "AVAILABLE", _count: { _all: 3 } },
      { editionId: "e2", status: "ON_LOAN", _count: { _all: 1 } },
    ]);
    const rows = await listLibraryBooks({ search: "LIB:AC_1", limit: 20 });
    const stock = tx.libraryBookCopy.groupBy.mock.calls[0]![0].where;
    const where =
      tx.libraryBookTitle.findMany.mock.calls[0]![0].where.OR[0].editions.some.copies.some;
    expect(where.library).toEqual({ OR: [{ branchId: { in: ["b"] } }] });
    expect(where.library).toEqual(stock.library);
    expect(where.OR[0].barcode.contains).toBe("AC\\_1");
    expect(rows[0]?.counts).toEqual({ total: 4, available: 3, onLoan: 1 });
  });
  it("searches only active, unregistered people in the chosen branch and filters teachers", async () => {
    tx.employee.findMany.mockResolvedValue([
      { displayName: "Teacher", id: "p", employeeCode: "TE-1" },
    ]);
    const result = await findLibraryCandidates({
      libraryId,
      memberType: "TEACHER",
      search: "TE-1",
    });
    expect(result.candidates).toEqual([{ id: "p", name: "Teacher", code: "TE-1" }]);
    expect(tx.employee.findMany.mock.calls[0]![0].where).toMatchObject({
      isTeacher: true,
      schoolId: "school",
      currentBranchId: "b",
      status: "ACTIVE",
      archivedAt: null,
      libraryMemberships: { none: { libraryId } },
    });
    expect(tx.access).toHaveBeenCalledWith(tx, expect.anything(), "library.manage_books", "b");
  });
  it("revalidates student branch and existing membership during registration", async () => {
    const form = {
      libraryId,
      memberType: "STUDENT",
      studentId,
      membershipNo: "A-1",
      validFrom: "2026-01-01",
    };
    await expect(registerLibraryMember(form)).rejects.toMatchObject({ code: "STUDENT_NOT_FOUND" });
    expect(tx.student.findFirst.mock.calls[0]![0].where.currentBranchId).toBe("b");
    tx.student.findFirst.mockResolvedValue({ id: studentId });
    tx.libraryMember.findFirst.mockResolvedValue({ id: "existing" });
    await expect(registerLibraryMember(form)).rejects.toMatchObject({ code: "MEMBER_EXISTS" });
    expect(tx.libraryMember.create).not.toHaveBeenCalled();
  });
  it("refuses to proceed after a branch access rejection", async () => {
    tx.access.mockRejectedValue(new Error("Denied"));
    await expect(
      findLibraryCandidates({ libraryId, memberType: "STUDENT", search: "ad" }),
    ).rejects.toThrow("Denied");
    expect(tx.student.findMany).not.toHaveBeenCalled();
  });
  it("protects against stale membership edits and closing with unfulfilled reservations", async () => {
    const input = {
      membershipNo: "M-1",
      validFrom: "2026-01-01",
      validUntil: null,
      status: "CLOSED",
      updatedAt: "2026-12-29T00:00:00.000Z",
    };
    tx.libraryMember.findFirst
      .mockResolvedValueOnce({ libraryId })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ libraryId })
      .mockResolvedValueOnce(null);
    tx.libraryMember.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    await expect(updateLibraryMember("m", input)).rejects.toMatchObject({ code: "MEMBER_CHANGED" });
    tx.libraryReservation.count.mockResolvedValue(1);
    await expect(updateLibraryMember("m", input)).rejects.toMatchObject({ code: "MEMBER_IN_USE" });
  });
  it("blocks duplicate copy identifiers, ISBNs as barcodes, and conflicting availability", async () => {
    const form = { libraryId, editionId, barcode: "ABC-123", accessionNumber: "AC-1" };
    await expect(addLibraryBookCopy({ ...form, barcode: "9780306406157" })).rejects.toMatchObject({
      code: "INVALID_COPY_CODE",
    });
    tx.libraryBookCopy.findFirst.mockResolvedValue({
      id: "copy",
      status: "AVAILABLE",
      condition: "GOOD",
      library: { branchId: "b" },
    });
    await expect(addLibraryBookCopy(form)).rejects.toMatchObject({ code: "COPY_CODE_EXISTS" });
    await expect(updateLibraryCopy("copy", { condition: "DAMAGED" })).rejects.toMatchObject({
      code: "COPY_CONDITION_CONFLICT",
    });
    expect(tx.libraryBookCopy.updateMany).not.toHaveBeenCalled();
    expect(tx.libraryBookCopy.create).not.toHaveBeenCalled();
  });
});
