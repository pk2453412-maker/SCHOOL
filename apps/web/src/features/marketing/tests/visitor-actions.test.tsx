import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { VisitorTicketActions } from "@/features/support/VisitorTicketActions";
import { VisitorTicketForm } from "@/features/marketing/product-assistant/VisitorTicketForm";
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const ticket = {
  id: "test",
  agent: null,
  active: true,
  status: "NEW",
  revision: 3,
  optedIn: false,
  leadId: null,
};
const rights = { reply: true, assign: true, resolve: true, crm: true };
const props = { ticket, rights, me: "agent", available: [{ id: "agent", name: "Test agent" }] };
it("only offers actions within permissions, opt-in and receipt lifetime", () => {
  const { rerender } = render(
    <VisitorTicketActions
      {...props}
      rights={{ assign: false, reply: false, resolve: false, crm: false }}
    />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  rerender(<VisitorTicketActions {...props} />);
  expect(screen.queryByText("Create CRM lead")).toBeNull();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  rerender(
    <VisitorTicketActions {...props} ticket={{ ...ticket, active: false, optedIn: true }} />,
  );
  expect(screen.getByText("Create CRM lead")).toBeVisible();
  expect(screen.queryByRole("textbox")).toBeNull();
});
it("posts the current revision and keeps a failed notice separate from a saved reply", async () => {
  const network = vi.fn().mockResolvedValue(Response.json({ data: { delivery: "FAILED" } }));
  vi.stubGlobal("fetch", network);
  render(<VisitorTicketActions {...props} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Please try Firefox." } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Send reply"));
  expect(await screen.findByText(/Reply saved. Email failed/)).toBeVisible();
  expect(JSON.parse(network.mock.calls[0]![1].body)).toEqual({
    revision: 3,
    action: "REPLY",
    body: "Please try Firefox.",
    notify: true,
  });
  expect(refresh).toHaveBeenCalled();
});
it("clears optional CRM consent when changing teams", () => {
  render(<VisitorTicketForm language="en" initialTeam="SALES" onBack={() => {}} />);
  fireEvent.click(screen.getByLabelText(/Optional/));
  expect(screen.getByLabelText("School")).toBeRequired();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "PARTNERSHIPS" } });
  expect(screen.queryByLabelText("School")).toBeNull();
  expect(screen.getByLabelText(/Optional/)).not.toBeChecked();
});
it("reads the latest reply and submits one answer tied to the displayed ticket", async () => {
  const data = {
    ticketNumber: "ARC-V-1234567812345678",
    department: "WEBSITE",
    status: "WAITING_FOR_VISITOR",
    revision: 1,
    messages: [{ support: true, body: "Which browser?", createdAt: "2026-12-01" }],
  };
  const network = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data }))
    .mockResolvedValueOnce(Response.json({ data: { ...data, status: "IN_PROGRESS" } }));
  vi.stubGlobal("fetch", network);
  render(<VisitorTicketForm language="en" initialTeam="WEBSITE" onBack={() => {}} />);
  fireEvent.click(screen.getByText("Latest ticket"));
  expect(await screen.findByText("Which browser?")).toBeVisible();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Firefox" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  expect(await screen.findByText(/In progress/)).toBeVisible();
  const call = network.mock.calls[1]![1];
  expect(call.method).toBe("PATCH");
  expect(JSON.parse(call.body)).toEqual({
    ticketNumber: data.ticketNumber,
    revision: 1,
    body: "Firefox",
  });
  expect(screen.queryByRole("textbox")).toBeNull();
});
