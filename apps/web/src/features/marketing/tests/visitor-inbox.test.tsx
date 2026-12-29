import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Inbox from "@/app/(platform)/admin/support/inbox/page";

const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  visitors: vi.fn(),
  schools: vi.fn(),
  partners: vi.fn(),
}));
vi.mock("@/server/authorization-context", () => ({ getVerifiedPlatformActor: mocks.actor }));
vi.mock("@/server/marketing/visitor-inbox.service", () => ({ listVisitorTickets: mocks.visitors }));
vi.mock("@/server/marketing/sales-crm.service", () => ({ SalesCrmError: class extends Error {} }));
vi.mock("@/server/marketing/sales-partner-support.service", () => ({
  listAdminPartnerSupportTickets: mocks.partners,
}));
vi.mock("@/server/platform/platform-support.service", () => ({
  PlatformSupportError: class extends Error {},
  listPlatformSupportTickets: mocks.schools,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.actor.mockResolvedValue({ userId: "operator" });
  mocks.visitors.mockResolvedValue([
    {
      id: "example",
      department: "BILLING",
      email: "visitor@example.org",
      language: "hi",
      status: "NEW",
      ticketNumber: "ARC-V-TEST",
      message: "Please check billing",
      createdAt: new Date(),
    },
  ]);
  mocks.schools.mockResolvedValue({ items: [] });
  mocks.partners.mockResolvedValue([]);
});

it("shows the visitor queue without reading other channels", async () => {
  render(
    await Inbox({
      searchParams: Promise.resolve({ channel: "visitor", department: "BILLING", q: "ARC-V-TEST" }),
    }),
  );
  expect(mocks.visitors).toHaveBeenCalledWith({ userId: "operator" }, "arc-v-test", "BILLING");
  expect(mocks.schools).not.toHaveBeenCalled();
  expect(mocks.partners).not.toHaveBeenCalled();
  expect(screen.getByText(/visitor@example.org/)).toBeVisible();
  expect(screen.getByText(/ARC-V-TEST · Billing/)).toBeVisible();
  expect(screen.getByRole("link", { name: /ARC-V-TEST/ })).toHaveAttribute(
    "href",
    "/admin/support/visitors?ticket=example",
  );
});

it("keeps the visitor channel accessible if another channel is down", async () => {
  mocks.partners.mockRejectedValueOnce(new Error("offline"));
  render(await Inbox({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("alert")).toHaveTextContent("Partner support");
  expect(screen.getByText(/visitor@example.org/)).toBeVisible();
});

it("does not query visitor records for an anonymous user", async () => {
  mocks.actor.mockResolvedValueOnce(null);
  render(await Inbox({ searchParams: Promise.resolve({ channel: "visitor" }) }));
  expect(mocks.visitors).not.toHaveBeenCalled();
  expect(screen.queryByText(/visitor@example.org/)).toBeNull();
});
