import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { CirculationDesk } from "./CirculationDesk";
const request = vi.hoisted(() => vi.fn());
vi.mock("../LibraryClientApi", () => ({ libraryFetch: request }));
const copy = {
  id: "copy",
  title: "The Blue Umbrella",
  accessionNumber: "AC-11",
  status: "RESERVED",
  priorityMemberId: "m",
  libraryId: "lib",
};
const member = {
  id: "m",
  displayName: "Riya",
  student: { preferredDisplayName: "Riya" },
  libraryId: "lib",
  membershipNo: "ST-1",
  status: "ACTIVE",
  validFrom: "2026-04-10",
};
const details = {
  member,
  eligibility: { remainingCapacity: 1 },
  policy: { loanDays: 14 },
  schoolDate: "2026-12-28",
  issueDueAt: "2027-01-11",
};
const loan = {
  id: "loan",
  memberName: "Riya",
  dueAt: "2027-01-11T00:00:00.000Z",
  renewalDueAt: "2027-01-25",
  fineQuote: { amountMinor: "500", currencyCode: "INR" },
};
function mount(mode: string, permissions = ["library.view", "library.issue", "library.return"]) {
  window.history.replaceState(null, "", "#" + mode);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PortalLocaleProvider>
        <CirculationDesk permissions={permissions} />
      </PortalLocaleProvider>
    </QueryClientProvider>,
  );
}
function enter(code = "LIB:AC-11") {
  fireEvent.change(screen.getByLabelText("Barcode or accession number"), {
    target: { value: code },
  });
  fireEvent.click(screen.getByText("Find copy"));
}
describe("Website and PWA circulation", () => {
  beforeEach(() => {
    request.mockReset();
  });
  it("rejects ISBNs, accepts a reserved copy for the right member and retries with one key", async () => {
    request
      .mockResolvedValueOnce({ copy })
      .mockResolvedValueOnce({ members: [member] })
      .mockResolvedValueOnce(details)
      .mockRejectedValueOnce(new Error("Timeout"))
      .mockResolvedValueOnce({ loan });
    mount("issue");
    enter("9780306406157");
    expect(request).not.toHaveBeenCalled();
    enter();
    fireEvent.click(await screen.findByText("Riya"));
    expect(request.mock.calls[0]![0]).toContain("code=AC-11");
    fireEvent.click(await screen.findByText("Confirm issue"));
    await screen.findByText("Timeout");
    fireEvent.click(screen.getByText("Confirm issue"));
    await screen.findByText("Book issued");
    expect(request.mock.calls[3]).toEqual(request.mock.calls[4]);
    expect(request.mock.calls[3]![1].body).toEqual({
      memberId: "m",
      copyId: "copy",
      idempotencyKey: expect.any(String),
    });
    fireEvent.click(screen.getByText("Scan another"));
    expect(screen.queryByText("Riya")).toBeNull();
  });
  it.each([
    ["Another member has priority", { ...member, id: "other" }],
    ["Membership is not active", { ...member, validUntil: "2026-12-27" }],
    ["Member belongs to another library", { ...member, libraryId: "other" }],
  ] as const)("blocks %s", async (reason, person) => {
    request
      .mockResolvedValueOnce({ copy })
      .mockResolvedValueOnce({ members: [person] })
      .mockResolvedValueOnce({ ...details, member: person });
    mount("issue");
    enter();
    fireEvent.click(await screen.findByText("Riya"));
    expect(await screen.findByRole("alert")).toHaveTextContent(reason);
    expect(screen.queryByText("Confirm issue")).toBeNull();
  });
  it("requires a condition and suppresses repeated clicks for a damaged return", async () => {
    request
      .mockResolvedValueOnce({ copy, activeLoan: loan })
      .mockResolvedValueOnce({ loan, currencyCode: "INR", fineQuote: loan.fineQuote });
    mount("return", ["library.view", "library.return"]);
    enter();
    const button = await screen.findByText("Confirm return");
    expect(button).toBeDisabled();
    expect(screen.queryByText("Renew")).toBeNull();
    fireEvent.change(screen.getByLabelText("Copy condition"), { target: { value: "DAMAGED" } });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText("Removed from circulation");
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(expect.stringMatching(/loan\/return$/), {
      method: "POST",
      body: { condition: "DAMAGED" },
    });
  });
  it("blocks a renewal on hold then sends the original due date on an eligible scan", async () => {
    request
      .mockResolvedValueOnce({
        copy,
        activeLoan: { ...loan, renewalBlock: "A reservation prevents renewal" },
      })
      .mockResolvedValueOnce({ copy, activeLoan: loan })
      .mockResolvedValueOnce({ loan });
    mount("renew");
    enter();
    await screen.findByText("A reservation prevents renewal");
    fireEvent.click(screen.getByText("Scan another"));
    enter();
    fireEvent.click(await screen.findByText("Confirm renewal"));
    await waitFor(() =>
      expect(request).toHaveBeenLastCalledWith(expect.stringMatching(/loan\/renew$/), {
        method: "POST",
        body: { expectedDueAt: loan.dueAt },
      }),
    );
    await screen.findByText("Loan renewed");
  });
  it("offers no scan access without permission", () => {
    mount("issue", []);
    expect(screen.queryByText("Open camera")).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });
});
