import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({
  portalApi: { get, post },
}));

import { ParentDocumentsPanel } from "./ParentDocumentsPanel";

const firstChildId = "11111111-1111-4111-8111-111111111101";
const secondChildId = "11111111-1111-4111-8111-111111111102";

describe("parent private document center", () => {
  afterEach(cleanup);

  beforeEach(() => {
    get.mockReset().mockResolvedValue({ documents: [] });
    post.mockReset().mockResolvedValue({ documents: [] });
  });

  it("requests documents only for the selected child and uses the protected download route", async () => {
    post.mockResolvedValue({
      documents: [
        {
          id: "document-1",
          title: "Term report",
          category: "REPORT_CARD",
          createdAt: "2026-12-10",
          fileAssetId: "11111111-1111-4111-8111-111111111103",
        },
      ],
    });

    render(
      createElement(ParentDocumentsPanel, {
        students: [
          {
            id: firstChildId,
            name: "Asha",
            admissionNumber: "A-101",
            canAccessDocuments: false,
            canAccessAcademics: false,
          },
          {
            id: secondChildId,
            name: "Kabir",
            admissionNumber: "A-102",
            canAccessDocuments: true,
            canAccessAcademics: false,
          },
        ],
      }),
    );

    fireEvent.change(await screen.findByRole("combobox", { name: "Documents child" }), {
      target: { value: secondChildId },
    });

    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(
        "/api/v1/school/self-service/parent/documents",
        { studentId: secondChildId },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    const downloadLink = await screen.findByRole("link", { name: "Download" });
    expect(downloadLink.getAttribute("href")).toBe(
      "/api/v1/school/self-service/parent/documents/11111111-1111-4111-8111-111111111103",
    );
  });

  it("does not render a document selector when no child has document permission", () => {
    render(createElement(ParentDocumentsPanel, { students: [] }));

    expect(screen.getByText(/No verified child relationship/)).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
});
