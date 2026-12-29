import { beforeEach, describe, it, expect, vi } from "vitest";
import { getSchoolDayBoundaries } from "@arclivo/library/circulation";
import { unitCostMinor, receiptItem, holdExpired, type LibraryHold } from "@arclivo/portal-core";
import { listLibraryReservations } from "./library.service";
import {
  runStockVerification,
  updateLibraryCopy,
  getLibraryReports,
} from "./library-phase2.service";
const tx = vi.hoisted(() => ({
  access: vi.fn(),
  library: { findFirst: vi.fn() },
  libraryReservation: { findMany: vi.fn() },
  libraryBookCopy: { findMany: vi.fn(), findFirst: vi.fn() },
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

describe("Library operations", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.library.findFirst.mockResolvedValue({ id: libraryId, branchId: "b", isActive: true });
  });
  it("paginates on both arrival time and id", async () => {
    await listLibraryReservations({ libraryId, cursor: "cursor", limit: 10, status: "READY" });
    expect(tx.libraryReservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ libraryId, status: "READY" }),
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        cursor: { id: "cursor" },
        skip: 1,
        take: 10,
      }),
    );
  });
  it("requires resolving a hold before moving a reserved copy to repair", async () => {
    tx.libraryBookCopy.findFirst.mockResolvedValue({
      id: "copy",
      status: "RESERVED",
      condition: "GOOD",
      library: { branchId: "b" },
    });
    await expect(updateLibraryCopy("copy", { status: "UNDER_REPAIR" })).rejects.toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
    });
  });
  it("does not conflate known losses, loans, duplicates, collisions and pending copies", async () => {
    const copies = ["AVAILABLE", "LOST", "ON_LOAN", "AVAILABLE", "AVAILABLE"].map((status, id) => ({
      id: String(id),
      accessionNumber: "A" + id,
      barcode: id === 4 ? "A3" : "BC" + id,
      status,
      condition: "GOOD",
      edition: { title: { title: "Title" } },
    }));
    tx.libraryBookCopy.findMany.mockResolvedValue(copies);
    const result = await runStockVerification({
      libraryId,
      sessionTitle: "QA",
      scannedCodes: ["lib:bc0", "BC0", "bc0", "A0", "A3", "other"],
      commitAudit: false,
    });
    expect(result.summary).toMatchObject({
      expectedCount: 5,
      verifiedCount: 1,
      knownLostCount: 1,
      onLoanCount: 1,
      duplicateScanCount: 3,
      pendingCount: 2,
      unknownCount: 2,
    });
    expect(result.unknownCodes).toEqual(["A3", "OTHER"]);
  });
  it("checks export scope independently of read scope", async () => {
    tx.access.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("No export"));
    await expect(getLibraryReports({ libraryId }, true)).rejects.toThrow("No export");
    expect(tx.access).toHaveBeenLastCalledWith(tx, expect.anything(), "library.export", "b");
  });
  it("keeps the selected school date in western time zones and handles DST", () => {
    const day = getSchoolDayBoundaries(new Date(), "America/New_York", new Date("2026-03-08"));
    expect(day.startsAt.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(day.endsAt.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });
  it("uses exact currency minor units and rejects invalid receipt lines", () => {
    expect(unitCostMinor("0.29", "INR")).toBe("29");
    expect(unitCostMinor("340", "JPY")).toBe("340");
    expect(unitCostMinor("001.231", "KWD")).toBe("1231");
    expect(() => unitCostMinor("0.1", "JPY")).toThrow();
    expect(() =>
      receiptItem(
        {
          editionId: "e",
          quantity: "1.5",
          cost: "",
          condition: "NEW",
          accessionPrefix: "LIB",
          rack: "",
          shelf: "",
        },
        "INR",
      ),
    ).toThrow();
  });
  it("expires a ready hold at its exact collection deadline", () => {
    const ready = { status: "READY", readyUntil: "2026-01-01T10:00:00Z" } as LibraryHold;
    expect(holdExpired(ready, Date.parse(ready.readyUntil!))).toBe(true);
    expect(holdExpired({ ...ready, status: "FULFILLED" })).toBe(false);
  });
});
