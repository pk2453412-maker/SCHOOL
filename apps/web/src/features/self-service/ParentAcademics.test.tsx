import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { ParentExaminationsView } from "../parent-portal/views/ParentExaminationsView";
import { ParentHomeworkView } from "../parent-portal/views/ParentHomeworkView";
import { ParentCalendarView } from "../parent-portal/views/ParentCalendarView";

const { get, child } = vi.hoisted(() => ({
  get: vi.fn(),
  child: { id: "child", name: "Sample", permissions: { academics: true } },
}));
vi.mock("@arclivo/api-client", () => ({ portalApi: { get } }));
vi.mock("../parent-portal/ParentContextProvider", () => ({
  useParentContext: () => ({
    activeChild: child,
    parentContext: { schoolTimezone: "Asia/Kolkata" },
  }),
}));
vi.mock("@/features/self-service/PortalLocaleProvider", () => ({
  usePortalLocale: () => ({ locale: "en-IN", language: "en", t: (key: string) => key }),
}));

describe("Parent academic screens", () => {
  beforeEach(() => {
    get.mockReset();
    child.permissions.academics = true;
  });
  afterEach(cleanup);
  it("keeps the session selector available for empty exam sessions", async () => {
    const availableSessions = [
      { id: "a", name: "First" },
      { id: "b", name: "Second" },
    ];
    const exam = {
      id: "exam",
      name: "Final",
      startDate: "2026-03-01",
      endDate: "2026-03-10",
      schedules: [],
      publishedResult: {
        obtainedMarksTotal: 0,
        maxMarksTotal: 100,
        percentage: 0,
        status: "INCOMPLETE",
        overallGrade: null,
        subjectResults: [
          {
            subjectId: "s",
            subjectName: "Math",
            obtainedMarks: 0,
            maxMarks: 100,
            status: "ABSENT",
            grade: null,
          },
        ],
      },
    };
    get
      .mockResolvedValueOnce({ academicSessionId: "a", availableSessions, examinations: [] })
      .mockResolvedValueOnce({ academicSessionId: "b", availableSessions, examinations: [exam] });
    render(createElement(ParentExaminationsView));
    await screen.findByText("No published examinations yet");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "b" } });
    await screen.findByText("Absent");
    expect(screen.queryByText("0/100")).toBeNull();
    expect(get.mock.calls[1]?.[0]).toContain("studentId=child&academicSessionId=b");
  });
  it("supports homework search and opening a returned submission with zero marks", async () => {
    get
      .mockResolvedValueOnce({
        assignments: [{ id: "one", title: "Algebra", submissions: [{ status: "RETURNED" }] }],
      })
      .mockResolvedValueOnce({
        title: "Algebra",
        id: "one",
        dueAt: "2026-04-01T22:30:00Z",
        attachments: [],
        submission: {
          status: "RETURNED",
          textResponse: "First draft",
          attachments: [],
          publishedGrade: { obtainedMarks: 0, maxMarks: 5 },
          publishedFeedback: [],
        },
      });
    render(createElement(ParentHomeworkView));
    await screen.findByText("Algebra");
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "French" } });
    expect(screen.queryByText("Algebra")).toBeNull();
    fireEvent.change(input, { target: { value: "alge" } });
    fireEvent.click(screen.getByText("Algebra"));
    await screen.findByText("First draft");
    expect(get.mock.calls[1]?.[0]).toContain("homework/one?studentId=child");
    expect(document.body.textContent).toContain("0/5");
  });
  it("does not fetch academic data for restricted children", async () => {
    child.permissions.academics = false;
    render(createElement(ParentHomeworkView));
    render(createElement(ParentExaminationsView));
    await waitFor(() =>
      expect(screen.getAllByText(/Academic access unavailable/i)).toHaveLength(2),
    );
    expect(get).not.toHaveBeenCalled();
  });
  it("opens a selected calendar day and returns to the full month", async () => {
    get.mockImplementation(async (path: string) => {
      const month = new URL(path, "https://example.org").searchParams.get("month");
      return {
        month,
        items: ["01", "02"].map((day) => ({
          kind: "EVENT",
          title: "Event " + day,
          id: day,
          startDate: month + "-" + day,
          endDate: month + "-" + day,
        })),
      };
    });
    render(createElement(ParentCalendarView));
    await screen.findByText("Event 01");
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    fireEvent.click(screen.getByRole("button", { name: /-01 · 1 events/ }));
    expect(screen.queryByText("Event 02")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Show full month/ }));
    expect(screen.getByText("Event 02")).toBeTruthy();
  });
});
