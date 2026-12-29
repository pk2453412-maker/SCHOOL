import { afterEach, describe, expect, it, vi } from "vitest";
import { getLibraryOverview, listLibraryLoans } from "./library.service";
import { latestLibraryActivity } from "./library-activity";
import { libraryDeskDate } from "@arclivo/portal-core";

const db = vi.hoisted(() => {
  const counter = { count: vi.fn().mockResolvedValue(1) };
  return {
    library: counter,
    libraryBookTitle: counter,
    libraryBookCopy: counter,
    libraryMember: counter,
    libraryReservation: counter,
    libraryLoan: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
  };
});
vi.mock("./library-auth", () => ({
  runLibraryTransaction: (permission: string, run: (tx: typeof db, scope: object) => unknown) => {
    expect(permission).toBe("library.view");
    return run(db, { schoolId: "s", branchId: "b", timezone: "Asia/Kolkata", actor: {} });
  },
}));
vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({ grants: [] }),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));

describe("Library dashboard", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });
  it("keeps issues, returns and date-only loans aligned with the selected branch after local midnight", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T18:31:00Z"));
    const dashboard = await getLibraryOverview();
    const period = { gte: new Date("2026-12-13T18:30:00Z"), lt: new Date("2026-12-14T18:30:00Z") };
    const calendar = { gte: new Date("2026-12-14"), lt: new Date("2026-12-15") };
    const scope = { schoolId: "s", library: { OR: [{ branchId: { in: ["b"] } }] } };
    expect(db.libraryLoan.count).toHaveBeenCalledWith({ where: { ...scope, issuedAt: period } });
    expect(db.libraryLoan.count).toHaveBeenCalledWith({
      where: { ...scope, status: "RETURNED", returnedAt: period },
    });
    expect(db.libraryLoan.count).toHaveBeenCalledWith({
      where: { ...scope, status: "ACTIVE", dueAt: calendar },
    });
    expect(db.libraryLoan.count).toHaveBeenCalledWith({
      where: { ...scope, status: "ACTIVE", dueAt: { lt: calendar.gte } },
    });
    for (const [request] of db.libraryLoan.findMany.mock.calls)
      expect(request.where).toMatchObject(scope);
    await listLibraryLoans({ dueToday: "true" });
    expect(db.libraryLoan.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { ...scope, status: "ACTIVE", dueAt: calendar } }),
    );
    expect(libraryDeskDate(dashboard, "en").date).toContain("14 December");
    expect(libraryDeskDate(dashboard, "en").greeting).toBe("Good morning");
  });
  it("includes today's return of an older issue, removes duplicates and caps the result", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      id: String(i),
      issuedAt: new Date(Date.UTC(2026, 11, i + 1)),
      returnedAt: null,
    }));
    const returned = { ...rows[0]!, returnedAt: new Date("2026-12-14T08:00Z") };
    expect(
      latestLibraryActivity([returned, ...rows.slice(1), returned]).map((row) => row.id),
    ).toEqual(["0", "9", "8", "7", "6", "5", "4", "3"]);
  });
});
