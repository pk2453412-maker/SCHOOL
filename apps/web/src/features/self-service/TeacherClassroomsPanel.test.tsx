import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get, post },
}));

import { TeacherClassroomsPanel } from "./TeacherClassroomsPanel";

const room = {
  id: "room-1",
  branchId: "11111111-1111-4111-8111-111111111101",
  academicSessionId: "11111111-1111-4111-8111-111111111102",
  academicClassId: "11111111-1111-4111-8111-111111111103",
  classSectionId: "11111111-1111-4111-8111-111111111104",
  title: "Science 8A",
  subject: { name: "Science" },
  academicClass: { name: "Grade 8" },
  classSection: { name: "A" },
};

const register = {
  isHoliday: false,
  session: null,
  summary: { totalEligible: 1, unmarkedCount: 1 },
  roster: [
    {
      studentId: "11111111-1111-4111-8111-111111111105",
      studentEnrollmentId: "11111111-1111-4111-8111-111111111106",
      studentName: "Asha",
      rollNumber: "08",
      status: "NOT_MARKED",
      lateMinutes: 0,
      remarks: null,
      hasApprovedLeave: false,
    },
  ],
};

describe("teacher assigned-class attendance", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("loads the assigned roster and submits the server-scoped class attendance", async () => {
    get
      .mockResolvedValueOnce({ classrooms: [room] })
      .mockResolvedValueOnce(register)
      .mockResolvedValueOnce({
        ...register,
        summary: { totalEligible: 1, unmarkedCount: 0 },
        roster: [{ ...register.roster[0], status: "PRESENT" }],
      });
    post.mockResolvedValue({});

    render(createElement(TeacherClassroomsPanel));
    fireEvent.click(await screen.findByRole("button", { name: "Mark attendance" }));
    await screen.findByRole("combobox", { name: "Asha attendance" });
    fireEvent.change(screen.getByRole("combobox", { name: "Asha attendance" }), {
      target: { value: "PRESENT" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit attendance" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/api/v1/school/attendance/students/bulk",
        expect.objectContaining({
          branchId: room.branchId,
          academicSessionId: room.academicSessionId,
          academicClassId: room.academicClassId,
          sectionId: room.classSectionId,
          submitImmediately: true,
          records: [
            expect.objectContaining({
              studentId: register.roster[0].studentId,
              studentEnrollmentId: register.roster[0].studentEnrollmentId,
              status: "PRESENT",
            }),
          ],
        }),
      ),
    );
  });
});
