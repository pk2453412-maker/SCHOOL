import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get, post },
}));

import { TeacherHomeworkPanel } from "./TeacherHomeworkPanel";

const classroom = {
  id: "classroom-1",
  title: "Science 8A",
  academicSessionId: "11111111-1111-4111-8111-111111111101",
  subjectId: "11111111-1111-4111-8111-111111111102",
  subject: { name: "Science" },
  academicClass: { name: "Grade 8" },
  classSection: { name: "A" },
};

describe("teacher homework workflow", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((path: string) => {
      if (path === "/api/v1/school/lms/classrooms")
        return Promise.resolve({ classrooms: [classroom] });
      if (path.includes("/submissions")) return Promise.resolve({ submissions: [] });
      return Promise.resolve({
        assignments: [
          {
            id: "assignment-1",
            title: "Fractions",
            status: "DRAFT",
            assignmentType: "HOMEWORK",
            submissionMode: "TEXT",
            dueAt: "2026-12-20T12:00:00.000Z",
          },
        ],
      });
    });
    post.mockResolvedValue({});
  });

  it("creates a classroom-scoped draft and publishes only through the explicit publish action", async () => {
    render(createElement(TeacherHomeworkPanel));

    fireEvent.change(await screen.findByLabelText("Homework title"), {
      target: { value: "Fractions practice" },
    });
    fireEvent.change(screen.getByLabelText("Instructions"), {
      target: { value: "Complete questions one through five." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/api/v1/school/lms/assignments",
        expect.objectContaining({
          digitalClassroomId: classroom.id,
          subjectId: classroom.subjectId,
          academicSessionId: classroom.academicSessionId,
          assignmentType: "HOMEWORK",
          status: "DRAFT",
          audienceStudentIds: [],
        }),
      ),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Publish now" }));
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(
        "/api/v1/school/lms/assignments/assignment-1/publish",
        {},
      ),
    );
  });

  it("publishes grades only through the explicit feedback publication action", async () => {
    get.mockImplementation((path: string) => {
      if (path === "/api/v1/school/lms/classrooms")
        return Promise.resolve({ classrooms: [classroom] });
      if (path.includes("/submissions")) {
        return Promise.resolve({
          submissions: [
            {
              id: "submission-1",
              status: "SUBMITTED",
              submittedAt: "2026-12-11T12:00:00.000Z",
              assignment: { title: "Fractions", maxMarks: "10" },
              student: { firstName: "Asha", lastName: "Rao" },
              revisions: [{ textResponse: "My answers are attached in the text." }],
            },
          ],
        });
      }
      return Promise.resolve({ assignments: [] });
    });

    render(createElement(TeacherHomeworkPanel));
    expect(await screen.findByText("My answers are attached in the text.")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    fireEvent.change(await screen.findByLabelText("Mark (out of 10)"), {
      target: { value: "8.5" },
    });
    fireEvent.change(screen.getByLabelText("Feedback for student"), {
      target: { value: "Good work." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish grade & feedback" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/api/v1/school/lms/submissions/submission-1/grade",
        expect.objectContaining({
          action: "PUBLISH_FEEDBACK",
          obtainedMarks: 8.5,
          feedbackText: "Good work.",
        }),
      ),
    );
  });
});
