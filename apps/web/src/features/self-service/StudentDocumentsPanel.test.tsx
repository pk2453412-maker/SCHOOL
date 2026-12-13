import { createElement } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get },
}));

import { StudentDocumentsPanel } from "./StudentDocumentsPanel";

describe("student private document center", () => {
  afterEach(cleanup);

  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((path: string) => {
      if (path === "/api/v1/school/self-service/student/documents") {
        return Promise.resolve({
          documents: [
            {
              id: "document-1",
              title: "Birth certificate",
              category: "BIRTH_CERTIFICATE",
              status: "VERIFIED",
              createdAt: "2026-12-10",
              fileAssetId: "11111111-1111-4111-8111-111111111101",
              fileName: "birth-certificate.pdf",
            },
          ],
        });
      }
      if (path === "/api/v1/school/self-service/student/report-cards") {
        return Promise.resolve({
          reportCards: [
            {
              id: "report-card-1",
              issuedAt: "2026-12-11T12:00:00.000Z",
              examination: { name: "Term 1" },
              resultVersion: { isPublished: true },
            },
          ],
        });
      }
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  it("includes published report cards through the existing protected download route", async () => {
    render(createElement(StudentDocumentsPanel));

    expect(await screen.findByText("Report card · Term 1")).toBeTruthy();
    const reportCardLink = screen
      .getAllByRole("link", { name: "Open" })
      .find((link) =>
        link.getAttribute("href")?.includes("/self-service/student/report-cards/report-card-1/pdf"),
      );
    expect(reportCardLink).toBeTruthy();
    expect(reportCardLink?.getAttribute("href")).toBe(
      "/api/v1/school/self-service/student/report-cards/report-card-1/pdf",
    );
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });
});
