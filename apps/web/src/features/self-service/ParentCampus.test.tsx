import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { ParentMessagesView } from "../parent-portal/views/ParentMessagesView";
import { ParentAnnouncementsView } from "../parent-portal/views/ParentAnnouncementsView";
import { ParentDocumentsView } from "../parent-portal/views/ParentDocumentsView";
import { ParentProfileView } from "../parent-portal/views/ParentProfileView";
const { get, post, patch, child } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  child: {
    id: "child",
    name: "Sample",
    relationshipType: "PARENT",
    permissions: { academics: true, notifications: true, documents: true, fees: false },
  },
}));
vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post, patch } }));
vi.mock("../parent-portal/ParentContextProvider", () => ({
  useParentContext: () => ({
    childrenList: [child],
    activeChild: child,
    parentContext: { schoolTimezone: "Asia/Kolkata" },
  }),
}));
vi.mock("@/features/self-service/PortalLocaleProvider", () => ({
  usePortalLocale: () => ({ locale: "en-IN", language: "en", t: (key: string) => key }),
}));
describe("Parent service views", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    child.permissions.notifications = true;
  });
  afterEach(cleanup);
  it("keeps the teacher conversation open and refreshes its messages after replying", async () => {
    const thread = {
      id: "t",
      teacherName: "Ms Rao",
      subject: "Math",
      lastMessageAt: "2026-01-01T00:00:00Z",
      lastFromSchool: false,
    };
    get.mockImplementation(async (url: string) =>
      url.includes("messages/t?")
        ? {
            ...thread,
            messages: [
              {
                id: "m",
                senderKind: "TEACHER",
                senderLabel: "Ms Rao",
                sentAt: thread.lastMessageAt,
                body: post.mock.calls.length ? "Reply received" : "Please confirm",
              },
            ],
          }
        : { threads: [thread], teachers: [] },
    );
    post.mockResolvedValue({ conversationId: "t" });
    render(createElement(ParentMessagesView));
    fireEvent.click(await screen.findByText("Math"));
    await screen.findByText("Please confirm");
    fireEvent.change(screen.getByLabelText("Message text"), { target: { value: "  Sure  " } });
    fireEvent.submit(screen.getByLabelText("Message text").closest("form")!);
    await screen.findByText("Reply received");
    expect(post).toHaveBeenCalledWith(expect.any(String), {
      studentId: "child",
      conversationId: "t",
      bodyText: "Sure",
    });
  });
  it("acknowledges notices with the active child and restores acknowledged notices", async () => {
    get.mockResolvedValue([
      { id: "a", title: "Meeting", createdAt: "2026-01-01", requiresAcknowledgement: true },
      {
        id: "b",
        title: "Camp",
        createdAt: "2026-01-02",
        requiresAcknowledgement: true,
        acknowledgedByMe: true,
      },
    ]);
    render(createElement(ParentAnnouncementsView));
    await screen.findByText("Camp");
    expect(get.mock.calls[0][0]).toContain("?studentId=child");
    fireEvent.click(screen.getByText(/Needs acknowledgement/));
    expect(screen.queryByText("Camp")).toBeNull();
    fireEvent.click(screen.getByText("Acknowledge"));
    await waitFor(() => expect(screen.queryByText("Meeting")).toBeNull());
    expect(patch.mock.calls[0][1]).toEqual({ announcementId: "a", studentId: "child" });
  });
  it("does not fetch disabled notices", () => {
    child.permissions.notifications = false;
    render(createElement(ParentAnnouncementsView));
    expect(get).not.toHaveBeenCalled();
  });
  it("uses the server download link for a verified school document and leaves missing PDFs pending", async () => {
    get.mockResolvedValue({
      idCard: null,
      reportCards: [],
      admitCards: [],
      feeReceipts: [],
      certificates: [{ id: "c", title: "Award", issuedAt: "2026-01-01", pdfUrl: null }],
      documents: [
        {
          id: "d",
          category: "CERTIFICATE",
          title: "Art",
          downloadUrl: "/api/v1/file",
          createdAt: "2026-01-01",
        },
      ],
    });
    render(createElement(ParentDocumentsView));
    await screen.findByText("File pending");
    expect(screen.getByText("Download file").closest("a")?.getAttribute("href")).toBe(
      "/api/v1/file",
    );
    expect(screen.queryByText("Receipts")).toBeNull();
  });
  it("submits a correction for the verified guardian account", async () => {
    get.mockResolvedValue({
      student: { id: "child" },
      guardian: { id: "guardian", fullName: "Priya" },
    });
    render(createElement(ParentProfileView, { fallbackName: "Priya", fallbackEmail: "" }));
    fireEvent.click(screen.getByText("Request profile correction"));
    fireEvent.change(screen.getByLabelText("Requested value"), { target: { value: "Priyaa" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Spelling" } });
    fireEvent.click(screen.getByText("Submit request"));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ entityId: "guardian", requestedValues: { fullName: "Priyaa" } }),
      ),
    );
  });
});
