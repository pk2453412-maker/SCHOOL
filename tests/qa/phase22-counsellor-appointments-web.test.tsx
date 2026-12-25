// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FrontOfficePortal } from "@/features/operations/FrontOfficePortal";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

describe("Phase 22 Web FrontOfficePortal Appointments Search, Filters & Confirmed Cancellation", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("filters appointments by search/status and cancels a CONFIRMED appointment", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/front-office?limit=100")) {
        return Response.json({
          data: {
            visitors: [],
            appointments: [
              {
                id: "apt-1",
                visitorName: "Meera Parent",
                hostEmployeeId: "emp-1",
                hostName: "Dr. Ananya Rao",
                purpose: "Academic counselling session",
                scheduledAt: new Date(Date.now() + 2 * 3600_000).toISOString(),
                status: "CONFIRMED",
              },
              {
                id: "apt-2",
                visitorName: "Vikram Guardian",
                hostEmployeeId: "emp-2",
                hostName: "Principal",
                purpose: "Fee clarification",
                scheduledAt: "2026-12-20T10:00:00.000Z",
                status: "COMPLETED",
              },
            ],
            pickupReleases: [],
            lostFound: [],
            hostelGatePasses: [],
          },
        });
      }
      if (url.includes("/api/v1/school/front-office/appointments/apt-1") && init?.method === "PATCH") {
        return Response.json({
          data: { id: "apt-1", status: "CANCELLED" },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchSpy);

    render(<FrontOfficePortal timezone="Asia/Kolkata" />);

    await waitFor(() => expect(screen.getByText("Meera Parent")).toBeTruthy());
    expect(screen.getByText("Vikram Guardian")).toBeTruthy();

    // Filter by Confirmed status pill
    fireEvent.click(screen.getByRole("button", { name: "Confirmed" }));
    expect(screen.getByText("Meera Parent")).toBeTruthy();
    expect(screen.queryByText("Vikram Guardian")).toBeNull();

    // Search by visitor/purpose
    fireEvent.change(screen.getByLabelText("Search appointments"), {
      target: { value: "counselling" },
    });
    expect(screen.getByText("Meera Parent")).toBeTruthy();

    // CONFIRMED row now exposes Cancel alongside Complete & No show
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(
          ([u, init]) =>
            String(u).includes("/api/v1/school/front-office/appointments/apt-1") &&
            init?.method === "PATCH" &&
            String(init?.body).includes("CANCELLED"),
        ),
      ).toBe(true),
    );
  });
});
