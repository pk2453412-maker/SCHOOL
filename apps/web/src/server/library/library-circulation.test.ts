import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { issueLibraryLoan, returnLibraryLoan, renewLibraryLoan } from "./library.service";

import { lookupLibraryCopyByCode, resolveLibraryStudentCard } from "./library-phase2.service";
vi.mock("./library-barcode-pdf.service", () => ({ generateBarcodeLabelsPdf: vi.fn() }));
const tx = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  libraryLoan: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  libraryMember: { findFirst: vi.fn() },
  libraryPolicy: { findFirst: vi.fn() },
  libraryBookCopy: { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  library: { findMany: vi.fn(), findFirst: vi.fn() },
  libraryReservation: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
  libraryRenewal: { create: vi.fn() },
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
  runLibraryTransaction: (
    _permission: string,
    run: (transaction: typeof tx, scope: object) => unknown,
  ) =>
    run(tx, {
      schoolId: "school",
      branchId: "b",
      timezone: "Asia/Kolkata",
      actor: { userId: "operator" },
    }),
  assertLibraryBranchAccess: vi.fn(),
}));
vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: async () => ({ grants: [] }),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
const input = {
  copyId: "a4d1cdeb-677a-48ae-a36e-55861de6b889",
  memberId: "27e9b460-32ca-4e2d-a7b4-03c54f342d81",
  idempotencyKey: "issue-transaction-1",
};
const member = {
  id: input.memberId,
  memberType: "STUDENT",
  status: "ACTIVE",
  libraryId: "lib",
  validFrom: new Date("2026-04-01"),
  validUntil: null,
};
const loan = {
  ...input,
  id: "loan",
  libraryId: "lib",
  library: { branchId: "b" },
  dueAt: new Date("2026-12-27"),
  member,
  renewals: [],
  status: "ACTIVE",
};
const copy = {
  id: input.copyId,
  library: loan.library,
  libraryId: "lib",
  editionId: "edition",
  status: "RESERVED",
};
describe("Circulation service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T19:00Z"));
    tx.libraryBookCopy.findFirst.mockResolvedValue(copy);
    tx.libraryLoan.findFirst.mockResolvedValue(loan);
    tx.libraryLoan.update.mockImplementation(({ data }) => ({ ...loan, ...data }));
    tx.libraryLoan.create.mockImplementation(({ data }) => ({ ...loan, ...data }));
    tx.libraryLoan.count.mockResolvedValue(0);
    tx.libraryMember.findFirst.mockResolvedValue(member);
    tx.library.findFirst.mockResolvedValue(loan.library);
    tx.libraryPolicy.findFirst.mockResolvedValue({
      maxLoans: 2,
      loanDays: 14,
      maxRenewals: 1,
      graceDays: 1,
      fineMinorPerDay: 250n,
      fineCurrencyCode: "INR",
      reservationHoldHours: 24,
    });
    tx.libraryReservation.count.mockResolvedValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it("checks student card expiry against the school date and rejects unrelated QR codes", async () => {
    await expect(
      resolveLibraryStudentCard("lib", "https://invalid.example/other"),
    ).rejects.toMatchObject({ code: "INVALID_CARD" });
    const card = "/api/v1/public/id-cards/verify?ref=VRF-DEMO&t=FictionalCardToken";
    expect(await resolveLibraryStudentCard("lib", card)).toEqual({ memberId: member.id });
    expect(
      tx.libraryMember.findFirst.mock.calls[0]![0].where.student.is.identityCards.some.OR,
    ).toContainEqual({ expiresAt: { gte: new Date("2026-12-29") } });
  });
  it("rejects collisions across barcode and accession within visible branches", async () => {
    tx.library.findMany.mockResolvedValue([{ id: "lib" }]);
    tx.libraryBookCopy.findMany.mockResolvedValue([copy, { ...copy, id: "other" }]);
    await expect(lookupLibraryCopyByCode("AC-11")).rejects.toMatchObject({
      code: "AMBIGUOUS_COPY_CODE",
    });
    expect(tx.libraryBookCopy.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          libraryId: { in: ["lib"] },
          OR: expect.arrayContaining([
            { barcode: { equals: "AC-11", mode: "insensitive" } },
            { accessionNumber: { equals: "AC-11", mode: "insensitive" } },
          ]),
        }),
      }),
    );
  });
  it("previews the same return quote, renewal date and reservation block as the write rules", async () => {
    tx.library.findMany.mockResolvedValue([{ id: "lib" }]);
    tx.libraryBookCopy.findMany.mockResolvedValue([
      {
        ...copy,
        status: "ON_LOAN",
        edition: { title: { title: "Book" } },
        loans: [{ ...loan, issuedAt: new Date("2026-12-13") }],
      },
    ]);
    const { activeLoan } = await lookupLibraryCopyByCode("AC-11");
    expect(activeLoan?.fineQuote).toEqual({ amountMinor: "250", currencyCode: "INR" });
    expect(activeLoan?.renewalDueAt).toBe("2027-01-12T00:00:00.000Z");
    tx.libraryReservation.count.mockResolvedValue(1);
    expect((await lookupLibraryCopyByCode("AC-11")).activeLoan?.renewalBlock).toBe(
      "A reservation prevents renewal",
    );
  });
  it("fulfills the correct hold, uses the school date and replays a retry only after locking", async () => {
    tx.libraryReservation.findFirst.mockResolvedValue({
      id: "r",
      memberId: member.id,
      readyUntil: null,
    });
    const first = await issueLibraryLoan(input);
    expect(first.loan.dueAt).toEqual(new Date("2027-01-12"));
    expect(tx.libraryReservation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "FULFILLED" }) }),
    );
    expect(tx.libraryBookCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "ON_LOAN" } }),
    );
    tx.libraryLoan.findUnique.mockResolvedValue(loan);
    expect((await issueLibraryLoan(input)).replayed).toBe(true);
    expect(tx.libraryLoan.create).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw.mock.invocationCallOrder.at(-1)).toBeLessThan(
      tx.libraryLoan.findUnique.mock.invocationCallOrder.at(-1)!,
    );
  });
  it("rejects another member's hold and exhausted borrowing limits", async () => {
    tx.libraryReservation.findFirst.mockResolvedValue({ id: "r", memberId: "other" });
    await expect(issueLibraryLoan(input)).rejects.toMatchObject({ code: "COPY_RESERVED" });
    tx.libraryLoan.count.mockResolvedValue(2);
    await expect(issueLibraryLoan(input)).rejects.toMatchObject({
      code: "BORROWING_LIMIT_REACHED",
    });
    expect(tx.libraryLoan.create).not.toHaveBeenCalled();
  });
  it("keeps a damaged return out of stock and quotes one day after grace", async () => {
    const returned = await returnLibraryLoan("loan", { condition: "DAMAGED" });
    expect(returned.fineQuote).toEqual({ overdueDays: 1, amountMinor: "250" });
    expect(returned.loan.status).toBe("RETURNED");
    expect(tx.libraryBookCopy.update).toHaveBeenCalledWith({
      where: { id: copy.id },
      data: { condition: "DAMAGED", status: "DAMAGED" },
    });
    expect(tx.libraryReservation.findFirst).not.toHaveBeenCalled();
    tx.libraryLoan.findFirst.mockResolvedValue(returned.loan);
    await expect(returnLibraryLoan("loan", { condition: "GOOD" })).rejects.toMatchObject({
      code: "LOAN_NOT_ACTIVE",
    });
    expect(tx.libraryLoan.update).toHaveBeenCalledTimes(1);
  });
  it("offers a good return to the next reservation", async () => {
    tx.libraryReservation.findFirst.mockResolvedValue({
      id: "next",
      memberId: member.id,
      member,
      edition: { title: { title: "Book" } },
    });
    expect((await returnLibraryLoan("loan", { condition: "GOOD" })).reservationOffered).toBe(true);
    expect(tx.libraryBookCopy.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { status: "RESERVED" } }),
    );
  });
  it("refuses stale, reserved, expired membership and over-limit renewals", async () => {
    const renew = () => renewLibraryLoan("loan", loan.dueAt.toISOString());
    await expect(renewLibraryLoan("loan", "2026-11-30T00:00:00.000Z")).rejects.toMatchObject({
      code: "LOAN_CHANGED",
    });
    tx.libraryReservation.count.mockResolvedValueOnce(1);
    await expect(renew()).rejects.toMatchObject({ code: "RENEWAL_NOT_ALLOWED" });
    tx.libraryMember.findFirst.mockResolvedValueOnce({
      ...member,
      validUntil: new Date("2026-12-28"),
    });
    await expect(renew()).rejects.toMatchObject({ code: "MEMBERSHIP_INACTIVE" });
    tx.libraryLoan.findFirst.mockResolvedValue({ ...loan, renewals: [{ renewalNumber: 1 }] });
    await expect(renew()).rejects.toMatchObject({ code: "RENEWAL_NOT_ALLOWED" });
    expect(tx.libraryLoan.update).not.toHaveBeenCalled();
  });
  it.each([
    ["2026-12-27", "2027-01-12"],
    ["2027-01-10", "2027-01-24"],
  ])("extends %s from the later of today or due date", async (due, expected) => {
    tx.libraryLoan.findFirst.mockResolvedValue({ ...loan, dueAt: new Date(due) });
    const updated = await renewLibraryLoan(loan.id, new Date(due).toISOString());
    expect(updated.dueAt).toEqual(new Date(expected));
    expect(tx.libraryRenewal.create).toHaveBeenCalledTimes(1);
  });
});
