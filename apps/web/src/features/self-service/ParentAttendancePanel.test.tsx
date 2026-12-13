import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get },
}));

import { ParentAttendancePanel } from "./ParentAttendancePanel";
import { ParentHomeworkPanel } from "./ParentHomeworkPanel";
import { ParentResultsPanel } from "./ParentResultsPanel";

const firstChildId = "11111111-1111-4111-8111-111111111101";
const secondChildId = "11111111-1111-4111-8111-111111111102";

describe("parent attendance child selection", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("requests only the selected child's attendance while preserving authorized child options", async () => {
    get
      .mockResolvedValueOnce({
        availableChildren: [
          { studentId: firstChildId, studentName: "Asha", admissionNumber: "A-101" },
          { studentId: secondChildId, studentName: "Kabir", admissionNumber: "A-102" },
        ],
        children: [],
      })
      .mockResolvedValueOnce({
        availableChildren: [
          { studentId: firstChildId, studentName: "Asha", admissionNumber: "A-101" },
          { studentId: secondChildId, studentName: "Kabir", admissionNumber: "A-102" },
        ],
        children: [],
      });

    render(createElement(ParentAttendancePanel));
    const childSelect = await screen.findByRole("combobox", { name: "Child" });
    expect(screen.getByRole("option", { name: /Kabir/ })).toBeTruthy();

    fireEvent.change(childSelect, { target: { value: secondChildId } });

    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        expect.stringContaining(`studentId=${secondChildId}`),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(screen.getByRole("option", { name: /Asha/ })).toBeTruthy();
  });

  it("requests published results for the selected child", async () => {
    get.mockResolvedValue({ results: [] });
    render(
      createElement(ParentResultsPanel, {
        students: [
          { id: firstChildId, name: "Asha", admissionNumber: "A-101" },
          { id: secondChildId, name: "Kabir", admissionNumber: "A-102" },
        ],
      }),
    );

    fireEvent.change(await screen.findByRole("combobox", { name: "Results child" }), {
      target: { value: secondChildId },
    });

    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        expect.stringContaining(`studentId=${secondChildId}`),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });

  it("requests homework for the selected child", async () => {
    get.mockResolvedValue({ assignments: [] });
    render(
      createElement(ParentHomeworkPanel, {
        students: [
          { id: firstChildId, name: "Asha", admissionNumber: "A-101" },
          { id: secondChildId, name: "Kabir", admissionNumber: "A-102" },
        ],
      }),
    );

    fireEvent.change(await screen.findByRole("combobox", { name: "Homework child" }), {
      target: { value: firstChildId },
    });

    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        expect.stringContaining(`studentId=${firstChildId}`),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });
});
