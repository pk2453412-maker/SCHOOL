import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post } }));

import { PortalLocaleProvider } from "./PortalLocaleProvider";
import { ServiceRequestsPanel } from "./ServiceRequestsPanel";

describe("self-service requests", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue({
      profileRequests: [
        {
          id: "profile-1",
          entityType: "STUDENT",
          status: "UNDER_REVIEW",
          reason: "Please update the spelling of my name.",
          createdAt: "2026-12-12T09:00:00.000Z",
        },
      ],
      serviceRequests: [
        {
          id: "request-1",
          category: "GENERAL_SUPPORT",
          subject: "Portal access",
          status: "ADDITIONAL_INFORMATION_REQUIRED",
          priority: "HIGH",
          createdAt: "2026-12-13T09:00:00.000Z",
        },
      ],
    });
    post.mockResolvedValue({ id: "request-new", status: "SUBMITTED" });
  });

  it("loads service and profile request history from the API envelope payload", async () => {
    render(createElement(PortalLocaleProvider, null, createElement(ServiceRequestsPanel)));

    expect(await screen.findByText("Portal access")).toBeTruthy();
    expect(screen.getByText("Profile correction · student")).toBeTruthy();
    expect(screen.getByText("Please update the spelling of my name.")).toBeTruthy();
    expect(screen.getByText(/More information required/)).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      "/api/v1/school/self-service/requests",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("submits validated support requests and refreshes request history", async () => {
    render(createElement(PortalLocaleProvider, null, createElement(ServiceRequestsPanel)));
    fireEvent.click(await screen.findByRole("button", { name: /new request/i }));
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Bus route question" } });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Please confirm my assigned route." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit request/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/v1/school/self-service/requests", {
        type: "service_request",
        category: "GENERAL_SUPPORT",
        subject: "Bus route question",
        description: "Please confirm my assigned route.",
        priority: "NORMAL",
      }),
    );
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect((await screen.findByRole("status")).textContent).toContain(
      "Your request was submitted.",
    );
  });
});
