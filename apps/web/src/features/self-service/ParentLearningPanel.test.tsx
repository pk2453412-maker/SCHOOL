import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get },
}));

import { ParentLearningPanel } from "./ParentLearningPanel";

const firstChildId = "11111111-1111-4111-8111-111111111101";
const secondChildId = "11111111-1111-4111-8111-111111111102";

describe("parent learning child selection", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((path: string) => {
      if (path.startsWith("/api/v1/school/lms/courses")) return Promise.resolve({ courses: [] });
      if (path.startsWith("/api/v1/school/lms/lessons")) return Promise.resolve({ lessons: [] });
      return Promise.resolve({ materials: [] });
    });
  });

  it("requests learning data only for the selected verified child", async () => {
    render(
      createElement(ParentLearningPanel, {
        children: [
          { id: firstChildId, name: "Asha", admissionNumber: "A-101" },
          { id: secondChildId, name: "Kabir", admissionNumber: "A-102" },
        ],
      }),
    );

    const childSelect = await screen.findByRole("combobox", { name: "Learning child" });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(`/api/v1/school/lms/courses?studentId=${firstChildId}`, {
        signal: expect.any(AbortSignal),
      }),
    );

    fireEvent.change(childSelect, { target: { value: secondChildId } });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(`/api/v1/school/lms/courses?studentId=${secondChildId}`, {
        signal: expect.any(AbortSignal),
      }),
    );
    expect(screen.getByRole("option", { name: /Asha/ })).toBeTruthy();
  });
});
