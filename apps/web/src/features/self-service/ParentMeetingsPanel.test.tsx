import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post, patch } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post, patch } }));

import { PortalLocaleProvider } from "./PortalLocaleProvider";
import { ParentMeetingsPanel } from "./ParentMeetingsPanel";

const slot = {
  id: "slot-1",
  meetingId: "meeting-1",
  title: "Term progress review",
  description: "Discuss the term report.",
  meetingDate: "2026-12-21",
  location: "Room 4",
  teacherName: "Nisha Teacher",
  startTime: "2026-12-21T10:00:00.000Z",
  endTime: "2026-12-21T10:15:00.000Z",
};

describe("parent-teacher meeting bookings", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    patch.mockReset();
    get.mockResolvedValue({
      children: [{ id: "child-1", name: "Asha Rao", admissionNumber: "A-01" }],
      slots: [slot],
      bookings: [],
    });
    post.mockResolvedValue({ id: "booking-1", status: "PENDING" });
    patch.mockResolvedValue({ id: "booking-1", status: "CANCELLED_BY_PARENT" });
  });

  it("books a slot for the selected verified child", async () => {
    get
      .mockResolvedValueOnce({
        children: [{ id: "child-1", name: "Asha Rao", admissionNumber: "A-01" }],
        slots: [slot],
        bookings: [],
      })
      .mockResolvedValueOnce({
        children: [{ id: "child-1", name: "Asha Rao", admissionNumber: "A-01" }],
        slots: [],
        bookings: [
          {
            id: "booking-1",
            studentId: "child-1",
            status: "PENDING",
            title: "Term progress review",
            meetingDate: "2026-12-21",
            location: "Room 4",
            teacherName: "Nisha Teacher",
            startTime: slot.startTime,
            endTime: slot.endTime,
            createdAt: "2026-12-13T09:00:00.000Z",
            canCancel: true,
          },
        ],
      });

    render(createElement(PortalLocaleProvider, null, createElement(ParentMeetingsPanel)));
    expect(await screen.findByText("Term progress review")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Request this time" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/v1/school/self-service/parent/meetings", {
        studentId: "child-1",
        slotId: "slot-1",
      }),
    );
    expect(await screen.findByText(/PENDING/)).toBeTruthy();
    expect((await screen.findByRole("status")).textContent).toContain("Meeting request sent.");
  });

  it("cancels only a booking exposed as cancellable by the service", async () => {
    get.mockResolvedValue({
      children: [{ id: "child-1", name: "Asha Rao", admissionNumber: "A-01" }],
      slots: [],
      bookings: [
        {
          id: "booking-1",
          studentId: "child-1",
          status: "CONFIRMED",
          title: "Term progress review",
          meetingDate: "2026-12-21",
          location: "Room 4",
          teacherName: "Nisha Teacher",
          startTime: slot.startTime,
          endTime: slot.endTime,
          createdAt: "2026-12-13T09:00:00.000Z",
          canCancel: true,
        },
      ],
    });

    render(createElement(PortalLocaleProvider, null, createElement(ParentMeetingsPanel)));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("/api/v1/school/self-service/parent/meetings/booking-1", {
        status: "CANCELLED_BY_PARENT",
      }),
    );
  });
  it("uses the shell child and hides a sibling's booking", async () => {
    get.mockResolvedValue({
      children: [
        { id: "child-1", name: "Asha" },
        { id: "child-2", name: "Ria" },
      ],
      slots: [slot],
      bookings: [
        {
          ...slot,
          id: "b",
          studentId: "child-1",
          title: "Sibling appointment",
          status: "PENDING",
          canCancel: true,
        },
      ],
    });
    render(
      createElement(
        PortalLocaleProvider,
        null,
        createElement(ParentMeetingsPanel, { childId: "child-2" }),
      ),
    );
    fireEvent.click(await screen.findByText("Request this time"));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(expect.any(String), {
        studentId: "child-2",
        slotId: "slot-1",
      }),
    );
    expect(screen.queryByText(/Sibling appointment/)).toBeNull();
  });
});
