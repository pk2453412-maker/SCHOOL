import { createElement } from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, vi, beforeEach, afterEach, expect } from "vitest";
import { ParentLeavePanel } from "./ParentLeavePanel";
const { child, get, post, patch } = vi.hoisted(() => ({
  child: { name: "Example", id: "a", permissions: { attendance: true } },
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post, patch } }));
vi.mock("@/features/parent-portal/ParentContextProvider", () => ({
  useParentContext: () => ({
    activeChild: child,
    parentContext: { schoolTimezone: "Asia/Kolkata" },
  }),
}));
vi.mock("./PortalLocaleProvider", () => ({
  usePortalLocale: () => ({ language: "en", locale: "en-IN", t: (k: string) => k }),
}));
describe("Leave requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    child.permissions.attendance = true;
    child.id = "a";
    get.mockResolvedValue({
      leaveTypes: [
        { id: "medical", name: "Medical", allowHalfDay: true },
        { id: "travel", name: "Travel", allowHalfDay: false },
      ],
      applications: [
        {
          id: "req",
          student: { id: "a" },
          startDate: "2026-03-05",
          endDate: "2026-03-05",
          leaveType: "Medical",
          reason: "Rest",
          calculatedDays: 1,
          status: "PENDING_APPROVAL",
        },
        {
          id: "other",
          student: { id: "b" },
          startDate: "2026-03-10",
          endDate: "2026-03-10",
          leaveType: "Medical",
          reason: "Sibling",
          calculatedDays: 1,
          status: "APPROVED",
        },
      ],
    });
  });
  afterEach(cleanup);
  it("sends the selected child's request and resets half-day when the type changes", async () => {
    render(createElement(ParentLeavePanel));
    await screen.findByText("Rest");
    expect(screen.queryByText("Sibling")).toBeNull();
    fireEvent.change(screen.getByLabelText("Duration"), { target: { value: "FIRST_HALF" } });
    fireEvent.change(screen.getByLabelText("Leave Type"), { target: { value: "travel" } });
    expect(screen.queryByLabelText("Duration")).toBeNull();
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "  Travel  " } });
    fireEvent.click(screen.getByText("Submit Leave"));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/api/v1/school/self-service/parent/leave",
        expect.objectContaining({
          studentId: "a",
          unitDuration: "FULL_DAY",
          generalReason: "Travel",
        }),
      ),
    );
  });
  it("confirms withdrawal for a pending request and clears form when switching", async () => {
    const view = render(createElement(ParentLeavePanel));
    fireEvent.click(await screen.findByText("Withdraw"));
    expect(patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Confirm withdrawal"));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith(expect.any(String), {
        applicationId: "req",
        studentId: "a",
        action: "WITHDRAW",
      }),
    );
    fireEvent.change(await screen.findByLabelText("Reason"), {
      target: { value: "Private draft" },
    });
    child.id = "b";
    view.rerender(createElement(ParentLeavePanel));
    await screen.findByText("Sibling");
    expect(screen.queryByDisplayValue("Private draft")).toBeNull();
    expect(screen.queryByText("Withdraw")).toBeNull();
  });
  it("does not read leave without attendance permission", () => {
    child.permissions.attendance = false;
    render(createElement(ParentLeavePanel));
    expect(get).not.toHaveBeenCalled();
  });
});
