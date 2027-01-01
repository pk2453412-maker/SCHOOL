// Activity transport has dedicated consent and ingestion tests.
vi.mock("./activity-client", async (original) => ({
  ...await original<typeof import("./activity-client")>(),
  reportActivity: vi.fn(),
}));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductAssistantWidget } from "./ProductAssistantWidget";
import { ownerIntent } from "./owner-guide";
import { schoolSettingsSchema } from "@arclivo/database/settings";
import { schoolTopics } from "./school-guide";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each([
  ["आज की उपस्थिति बताओ", "attendance"],
  ["Aaj kitni fees collect hui?", "fees"],
  ["कुल कितने शिक्षक हैं", "staff"],
  ["When does my plan expire?", "subscription"],
  ["Storage kitna bacha hai?", "storage"],
  ["Support ticket banao", "tickets"],
  ["Public bot settings", "content"],
  ["How do I mark attendance today?", undefined],
  ["Weather and today attendance", undefined],
  ["My OTP 123456 ticket status", undefined],
])("recognizes supported owner requests only for %s", (question, topic) => {
  expect(ownerIntent(question!)).toBe(topic);
});
it("preserves visibility in the existing shared settings validator", () => {
  const settings = {
    assistantHiddenTopics: [...schoolTopics],
    regional: { timezone: "Asia/Kolkata" },
  };
  expect(schoolSettingsSchema.parse(settings)).toEqual(settings);
  expect(schoolSettingsSchema.safeParse({ assistantHiddenTopics: ["private"] }).success).toBe(
    false,
  );
});
const scope = "a".repeat(64);
const view = { school: "QA", branch: "East", checked: new Date().toISOString(), timezone: "UTC" };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
function ask(text: string) {
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest("form")!);
}
it("keeps private requests out of chat and discards results on page hide", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(Response.json({ ...view, rows: [{ key: "teachers", value: 101 }] }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProductAssistantWidget audience="owner" ownerScope={scope} />);
  ask("How many teachers are active?");
  await screen.findByText("101");
  expect(JSON.parse(fetcher.mock.calls[0]![1].body)).toEqual({
    action: "read",
    topic: "staff",
    scope,
  });
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByText("101")).toBeNull();
  expect(screen.queryByText("How many teachers are active?")).toBeNull();
});
it("reviews the current edits before confirming a ticket", async () => {
  const fetcher = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.action === "read")
      return Response.json({ ...view, tickets: [], categories: [{ id: "help", name: "Help" }] });
    if (body.action === "review")
      return Response.json({
        draft: body.draft,
        signature: "sig-" + body.draft.subject,
        nonce: "id",
        expires: 100,
      });
    return Response.json({ ticketNumber: "TKT-100" });
  });
  vi.stubGlobal("fetch", fetcher);
  render(<ProductAssistantWidget audience="owner" ownerScope={scope} />);
  ask("Create a support ticket");
  fireEvent.change(await screen.findByLabelText("Choose a category"), {
    target: { value: "help" },
  });
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Initial subject" } });
  fireEvent.change(screen.getByLabelText(/Describe the problem/), {
    target: { value: "My school portal is slow." },
  });
  click("Review changes");
  await screen.findByText("Confirm and send");
  expect(fetcher).toHaveBeenCalledTimes(2);
  click("Edit");
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Final subject" } });
  click("Review changes");
  await screen.findByText("Final subject");
  click("Confirm and send");
  await screen.findByText(/TKT-100/);
  expect(JSON.parse(fetcher.mock.calls.at(-1)![1].body)).toMatchObject({
    action: "confirm",
    confirmed: true,
    scope,
    signature: "sig-Final subject",
    draft: { subject: "Final subject" },
  });
});
it("does not show owner tools in the public or admin guide", () => {
  for (const audience of ["visitor", "admin"] as const) {
    render(<ProductAssistantWidget audience={audience} ownerScope={scope} />);
    if (audience === "visitor") click("Product Guide");
    expect(screen.queryByText("Owner tools")).toBeNull();
    cleanup();
  }
});
