// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FrontOfficePortal } from "@/features/operations/FrontOfficePortal";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

describe("Phase 18 Web FrontOfficePortal Security Guard Controls", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("displays expired pass warning, revoked guardian hold state, hostel passes, and verifies pass token", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/front-office?limit=100")) {
        return Response.json({
          data: {
            visitors: [
              {
                id: "vis-1",
                visitorName: "Amit Courier",
                organization: "Swift Express",
                hostEmployeeId: null,
                hostName: "Principal Office",
                purpose: "Deliver lab supplies",
                visitorCount: 1,
                status: "CHECKED_IN",
                checkedInAt: new Date(Date.now() - 15 * 3600_000).toISOString(),
                passExpiresAt: new Date(Date.now() - 3600_000).toISOString(),
                checkedOutAt: null,
                passExpired: true,
              },
            ],
            appointments: [],
            pickupReleases: [
              {
                id: "pick-revoked",
                studentId: "stu-1",
                studentName: "Rohan Mehta",
                admissionNumber: "ADM-101",
                guardianName: "Suresh Mehta",
                relationshipType: "FATHER",
                authorizationValid: false,
                pickupPersonName: "Suresh Mehta",
                reason: "Early departure",
                status: "REQUESTED",
                guardianConsentAt: "2026-12-25T09:00:00.000Z",
                identityVerifiedAt: null,
                releasedAt: null,
              },
            ],
            lostFound: [],
            hostelGatePasses: [
              {
                id: "gp-1",
                passNumber: "GP-2026-01",
                studentName: "Neha Kulkarni",
                admissionNumber: "ADM-202",
                pickupPersonName: "Meera Kulkarni",
                purpose: "Weekend home visit",
                status: "APPROVED",
                validUntil: new Date(Date.now() + 7200_000).toISOString(),
                passExpired: false,
              },
            ],
          },
        });
      }
      if (url.includes("/api/v1/school/front-office/visitors/verify") && init?.method === "POST") {
        return Response.json({
          data: {
            verified: false,
            state: "EXPIRED",
            visitor: {
              id: "vis-1",
              visitorName: "Amit Courier",
              purpose: "Deliver lab supplies",
              status: "CHECKED_IN",
              checkedInAt: "2026-12-24T12:00:00.000Z",
              passExpiresAt: "2026-12-25T00:00:00.000Z",
            },
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchSpy);

    render(<FrontOfficePortal timezone="Asia/Kolkata" />);

    await waitFor(() => expect(screen.getByText("Amit Courier")).toBeTruthy());
    expect(screen.getByText("CHECKED_IN (EXPIRED)")).toBeTruthy();
    expect(screen.getByText("Rohan Mehta (ADM-101)")).toBeTruthy();
    expect(screen.getByText("REVOKED — HOLD")).toBeTruthy();
    expect(screen.getByText("GP-2026-01")).toBeTruthy();
    expect(screen.getByText("Neha Kulkarni (ADM-202)")).toBeTruthy();

    // Release button MUST be disabled when guardian authorization is revoked
    const releaseBtn = screen.getByRole("button", { name: "Verify and release" }) as HTMLButtonElement;
    expect(releaseBtn.disabled).toBe(true);

    // Token verification lookup
    const tokenInput = screen.getByLabelText("Visitor pass token");
    fireEvent.change(tokenInput, { target: { value: "VISITOR:11111111-1111-4111-8111-111111111111" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify pass" }));

    await waitFor(() => expect(screen.getByText("EXPIRED")).toBeTruthy());
    expect(
      fetchSpy.mock.calls.some(([u, init]) => String(u).includes("/visitors/verify") && init?.method === "POST"),
    ).toBe(true);
  });
});
