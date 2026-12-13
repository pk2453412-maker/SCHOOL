import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get, post },
}));

import { TeacherLessonPlansPanel } from "./TeacherLessonPlansPanel";

const assignment = {
  id: "assignment-1",
  branchId: "branch-1",
  academicSessionId: "session-1",
  academicClassId: "class-1",
  sectionId: "section-1",
  subjectId: "subject-1",
  academicClass: { name: "Grade 8" },
  section: { name: "Blue" },
  subject: { code: "SCI", name: "Science" },
  branch: { name: "Main" },
  academicSession: { name: "2026-27" },
};

const draft = {
  id: "plan-1",
  title: "Cells — Cell structure",
  plannedDate: "2027-04-15T00:00:00.000Z",
  status: "DRAFT",
  objectives: "Identify the main cell structures",
  teachingMethod: "Guided discussion",
  assessmentNotes: null,
  subject: { name: "Science", code: "SCI" },
  academicClass: { name: "Grade 8" },
  activities: [{ id: "activity-1", title: "Label a cell diagram", durationMins: 15 }],
};

describe("teacher lesson plans", () => {
  afterEach(cleanup);

  beforeEach(() => {
    get.mockReset().mockResolvedValue({ assignments: [assignment], lessonPlans: [] });
    post.mockReset().mockResolvedValue({ lessonPlan: draft });
  });

  it("creates a review-required draft from a server-listed assignment", async () => {
    render(createElement(TeacherLessonPlansPanel));

    await screen.findByText("Create a lesson-plan draft");
    fireEvent.change(screen.getByLabelText("Planned date"), { target: { value: "2027-04-15" } });
    fireEvent.change(screen.getByLabelText("Chapter"), { target: { value: "Cells" } });
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Cell structure" } });
    fireEvent.change(screen.getByLabelText("Teaching method"), {
      target: { value: "Guided discussion" },
    });
    fireEvent.change(screen.getByLabelText("Learning objectives (one per line)"), {
      target: { value: "Identify the main cell structures" },
    });
    fireEvent.change(screen.getByLabelText("Class activities (one per line)"), {
      target: { value: "Label a cell diagram" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/api/v1/school/self-service/teacher/lesson-plans",
        expect.objectContaining({
          academicSessionId: assignment.academicSessionId,
          academicClassId: assignment.academicClassId,
          classSectionId: assignment.sectionId,
          subjectId: assignment.subjectId,
          requiresApproval: true,
          status: "DRAFT",
          objectives: ["Identify the main cell structures"],
          activities: ["Label a cell diagram"],
        }),
      ),
    );
    expect(
      await screen.findByText("Draft saved. Submit it when it is ready for review."),
    ).toBeTruthy();
  });

  it("submits a saved draft through its dedicated review transition", async () => {
    get.mockResolvedValue({ assignments: [assignment], lessonPlans: [draft] });
    post.mockResolvedValue({
      lessonPlan: { ...draft, status: "SUBMITTED" },
    });
    render(createElement(TeacherLessonPlansPanel));

    fireEvent.click(await screen.findByRole("button", { name: "Submit for review" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/api/v1/school/self-service/teacher/lesson-plans/${draft.id}/review`,
        { action: "SUBMIT" },
      ),
    );
  });
});
