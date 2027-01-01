// Activity transport has dedicated consent and ingestion tests.
vi.mock("./activity-client", async (original) => ({
  ...await original<typeof import("./activity-client")>(),
  reportActivity: vi.fn(),
}));
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductAssistantWidget } from "./ProductAssistantWidget";
import { suggestDepartment } from "./visitor-departments";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Visitor ticket handoff", () => {
  it.each([
    ["Pricing aur demo", "SALES"],
    ["भुगतान की रसीद", "BILLING"],
    ["Login error", "TECHNICAL"],
    ["मेरी वेबसाइट", "WEBSITE"],
    ["Reseller partnership", "PARTNERSHIPS"],
    ["Need a person", "GENERAL"],
    ["website ka refund", "BILLING"],
    ["website price", "SALES"],
  ])("routes %s", (query, team) => expect(suggestDepartment(query)).toBe(team));

  it("keeps chat local, requires consent, preserves the draft on failure and reuses the retry key", async () => {
    const reference = "ARC-V-0123456789ABCDEF";
    const network = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(
        Response.json(
          { data: { ticketNumber: reference, department: "TECHNICAL", status: "NEW" } },
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    const chat = screen.getByRole("textbox");
    fireEvent.change(chat, { target: { value: "website for private@example.org" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    fireEvent.click(screen.getByRole("button", { name: "Create a ticket" }));
    expect(screen.getByRole("combobox")).toHaveValue("WEBSITE");
    const email = screen.getByLabelText("Reply email");
    const message = screen.getByLabelText("How can we help?");
    expect(message).toHaveValue("");
    fireEvent.change(email, { target: { value: "visitor@example.org" } });
    fireEvent.change(message, { target: { value: "Cannot open website editor." } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "TECHNICAL" } });
    const submit = () => fireEvent.click(screen.getByRole("button", { name: "Submit ticket" }));
    submit();
    expect(network).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Retry");
    expect(message).toHaveValue("Cannot open website editor.");
    submit();
    expect(await screen.findByText(reference)).toBeVisible();
    expect(network.mock.calls[0]![1].headers["Idempotency-Key"]).toBe(
      network.mock.calls[1]![1].headers["Idempotency-Key"],
    );
    expect(JSON.parse(network.mock.calls[0]![1].body)).toEqual({
      email: "visitor@example.org",
      message: "Cannot open website editor.",
      department: "TECHNICAL",
      language: "en",
      consent: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
    expect(screen.getByText("website for private@example.org")).toBeVisible();
  });
  it("keeps the local guide usable during a complete provider rollback", () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget supportMode="faq" />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    expect(screen.queryByRole("button", { name: "Create a ticket" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "pricing" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(screen.getByText("pricing")).toBeVisible();
    expect(network).not.toHaveBeenCalled();
  });
  it("keeps receipt lookup available while new submissions are paused", async () => {
    const network = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget supportMode="paused" />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    fireEvent.click(screen.getByRole("button", { name: "Latest ticket" }));
    expect(screen.queryByRole("button", { name: "Submit ticket" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Latest ticket" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No recent ticket");
    expect(network.mock.calls[0]![1].body).toBeUndefined();
  });
  it("uses Hindi and checks the latest receipt without asking for an email or ticket number", async () => {
    const network = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    fireEvent.click(screen.getByRole("button", { name: "टिकट बनाएँ" }));
    fireEvent.click(screen.getByRole("button", { name: "पिछला टिकट" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("नहीं मिला"));
    expect(network.mock.calls[0]![1].body).toBeUndefined();
  });
});
