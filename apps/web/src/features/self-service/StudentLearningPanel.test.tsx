import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get },
}));

import { StudentLearningPanel } from "./StudentLearningPanel";

const courseId = "11111111-1111-4111-8111-111111111101";

describe("student learning panel", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("loads lessons only after selecting an authorized course and renders published text", async () => {
    get
      .mockResolvedValueOnce({
        courses: [
          {
            id: courseId,
            branchId: "11111111-1111-4111-8111-111111111107",
            classroomId: null,
            title: "Science",
            description: null,
            subject: {
              id: "11111111-1111-4111-8111-111111111108",
              name: "Science",
              code: "SCI",
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        lessons: [
          {
            id: "lesson-1",
            title: "Matter",
            summary: "An introduction to matter.",
            revisions: [
              {
                blocksJson: [
                  {
                    id: "block-1",
                    type: "PARAGRAPH",
                    content: "Matter has mass and occupies space.",
                  },
                ],
              },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        materials: [
          {
            id: "material-1",
            branchId: "11111111-1111-4111-8111-111111111107",
            classroomId: null,
            subjectId: "11111111-1111-4111-8111-111111111108",
            title: "Worksheet",
            description: null,
            materialKind: "PDF",
            externalUrl: null,
            fileAsset: {
              originalFilename: "worksheet.pdf",
              mimeType: "application/pdf",
            },
          },
        ],
      });

    render(createElement(StudentLearningPanel));
    fireEvent.click(await screen.findByRole("button", { name: "View lessons" }));

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(`/api/v1/school/lms/lessons?courseId=${courseId}`, {
        signal: expect.any(AbortSignal),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Matter" }));

    expect(await screen.findByText("Matter has mass and occupies space.")).toBeTruthy();
    const materialDownload = await screen.findByRole("link", { name: "Download Worksheet" });
    expect(materialDownload.getAttribute("href")).toContain(
      "/api/v1/school/lms/materials/material-1/stream",
    );
  });
});
