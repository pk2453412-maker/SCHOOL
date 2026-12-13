import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, patch } = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({ portalApi: { get, patch } }));

import { EmployeeTasksPanel } from "./EmployeeTasksPanel";

describe("employee task self-service", () => {
  beforeEach(() => {
    get.mockReset();
    patch.mockReset();
    get.mockResolvedValue({
      tasks: [
        {
          id: "task-1",
          title: "Prepare room",
          description: "Set up the science room.",
          priority: "NORMAL",
          status: "OPEN",
          dueAt: null,
          completedAt: null,
        },
      ],
    });
    patch.mockResolvedValue({ status: "IN_PROGRESS" });
  });

  it("submits only the selected task's requested transition", async () => {
    render(createElement(EmployeeTasksPanel));
    expect(await screen.findByText("Prepare room")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("/api/v1/school/self-service/employee/tasks/task-1", {
        status: "IN_PROGRESS",
      }),
    );
  });
});
