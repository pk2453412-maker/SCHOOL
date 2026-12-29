import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { LibrarianDashboardView } from "./LibrarianDashboardView";

const get = vi.hoisted(() => vi.fn());
vi.mock("@arclivo/api-client", () => ({ portalApi: { get } }));
const overview = {
  libraries: 1,
  timezone: "Asia/Kolkata",
  asOf: "2026-12-14T04:11:00Z",
  titles: 5,
  copies: 9,
  activeMembers: 8,
  availableCopies: 6,
  issuedToday: 38,
  returnedToday: 31,
  dueToday: 27,
  overdueLoans: 19,
  readyReservations: 11,
  lostOrDamagedCopies: 4,
  waitingReservations: 0,
  recentLoans: [],
};
function desk(...permissions: string[]) {
  render(
    <PortalLocaleProvider>
      <LibrarianDashboardView
        schoolName="Sunrise"
        branchName="Main"
        staffName="Sunita Das"
        sessionName={null}
        permissions={permissions}
      />
    </PortalLocaleProvider>,
  );
}
describe("website and PWA library dashboard", () => {
  beforeEach(() => {
    get.mockReset().mockResolvedValue({ overview });
  });
  it("provides distinct destinations for issue, return and history", async () => {
    desk("library.view", "library.issue", "library.return");
    expect(await screen.findByText("Issue Book")).toHaveAttribute(
      "href",
      "/portal/library/issue#issue",
    );
    expect(screen.getByText("Return Book")).toHaveAttribute("href", "/portal/library/issue#return");
    expect(screen.getByText("All loans")).toHaveAttribute("href", "/portal/library/issue#history");
    expect(screen.getByText("Overdue Books").closest("a")).toHaveAttribute(
      "href",
      "/portal/library/overdue",
    );
    expect(screen.getByRole("search")).toHaveAttribute("action", "/portal/library/catalog");
    expect(screen.getByRole("searchbox")).toHaveAttribute("name", "search");
    expect(screen.getByText("No circulation yet")).toBeTruthy();
  });
  it("does not query a denied workspace", () => {
    desk();
    expect(screen.getByText("Library access unavailable")).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
  });
  it("does not show write actions to a viewer", async () => {
    desk("library.view");
    expect(await screen.findByText("38")).toBeTruthy();
    expect(screen.queryByText("Issue Book")).toBeNull();
    expect(screen.queryByText("Return Book")).toBeNull();
  });
  it("can retry failure without showing zeroes", async () => {
    get.mockRejectedValueOnce(new Error("failed"));
    desk("library.view", "library.return");
    const retry = await screen.findByText("Retry");
    expect(screen.queryByText("0")).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText("Return Book")).toBeTruthy();
    expect(screen.queryByText("Issue Book")).toBeNull();
  });
});
