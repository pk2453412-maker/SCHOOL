import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get, post },
}));

import { TeacherMarksPanel } from "./TeacherMarksPanel";

const examinationId = "11111111-1111-4111-8111-111111111101";
const componentId = "11111111-1111-4111-8111-111111111102";
const studentId = "11111111-1111-4111-8111-111111111103";
const sectionId = "11111111-1111-4111-8111-111111111104";

const examinations = {
  examinations: [
    {
      id: examinationId,
      code: "TERM-1",
      name: "Term 1",
      status: "MARKS_ENTRY",
      branch: { id: "branch-1", name: "Main" },
      academicSession: { id: "session-1", name: "2026-27" },
    },
  ],
};

const workspace = {
  examination: { id: examinationId, code: "TERM-1", name: "Term 1", status: "MARKS_ENTRY" },
  subjects: [
    {
      academicClass: { id: "class-1", name: "Grade 8" },
      subject: { id: "subject-1", code: "SCI", name: "Science" },
      components: [{ id: componentId, code: "TH", name: "Theory", maxMarks: "100" }],
    },
  ],
  activeComponentId: componentId,
  submissionStatus: "DRAFT",
  submissionScopes: [
    {
      key: `${sectionId}|*`,
      classSectionId: sectionId,
      sectionName: "Blue",
      teachingGroupId: null,
      teachingGroupName: null,
    },
  ],
  activeSubmissionScope: `${sectionId}|*`,
  roster: [
    {
      studentId,
      admissionNumber: "A-101",
      examRollNumber: "R-08",
      studentName: "Asha",
      className: "Grade 8",
      sectionName: "Blue",
      obtainedMarks: null,
      attendanceStatus: "PRESENT",
      remarks: null,
      isLocked: false,
    },
  ],
};

describe("teacher marks register", () => {
  afterEach(cleanup);

  beforeEach(() => {
    get
      .mockReset()
      .mockImplementation((path: string) =>
        path === "/api/v1/school/self-service/teacher/marks/examinations"
          ? Promise.resolve(examinations)
          : Promise.resolve(workspace),
      );
    post.mockReset().mockResolvedValue({ savedCount: 1, submitted: false });
  });

  it("saves marks using the server-listed assigned section and student roster", async () => {
    render(createElement(TeacherMarksPanel));

    await screen.findByRole("button", { name: "Save draft" });
    expect(await screen.findByText("Asha")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Marks / 100"), { target: { value: "82.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/api/v1/school/self-service/teacher/marks/${examinationId}/bulk`,
        {
          componentId,
          academicClassId: "class-1",
          classSectionId: sectionId,
          teachingGroupId: null,
          submitForReview: false,
          entries: [
            {
              studentId,
              obtainedMarks: 82.5,
              attendanceStatus: "PRESENT",
              remarks: null,
            },
          ],
        },
      ),
    );
  });

  it("requires complete roster marking before submission for review", async () => {
    render(createElement(TeacherMarksPanel));

    await screen.findByText("Asha");
    fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
