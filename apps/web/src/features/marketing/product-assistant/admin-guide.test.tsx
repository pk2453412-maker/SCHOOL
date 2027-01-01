// Activity transport has dedicated consent and ingestion tests.
vi.mock("./activity-client", async (original) => ({
  ...await original<typeof import("./activity-client")>(),
  reportActivity: vi.fn(),
}));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { ProductAssistantWidget } from "./ProductAssistantWidget";
import { AdminPanel } from "./AdminPanel";
import { adminIntent, replySuggestion } from "./admin-guide";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
function ask(question: string) {
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: question } });
  fireEvent.submit(input.closest("form")!);
}
it.each([
  ["कितने टिकट लंबित हैं", "queue"],
  ["Show my school tickets", "school"],
  ["Visitor ka ticket dikhao", "visitor"],
  ["Investigation access", "grants"],
  ["Review articles", "knowledge"],
  ["Daily limits", "budget"],
  ["Support report", "report"],
  ["weather and open tickets", undefined],
  ["How to open tickets?", undefined],
])("routes %s locally", (question, topic) => expect(adminIntent(question!)).toBe(topic));
it("never repeats customer input or private codes in the suggestions", () => {
  for (const l of ["en", "hi", "hinglish"] as const) {
    expect(replySuggestion("OTP 891255, support@example.com", l)).not.toMatch(/891255|@/);
    expect(replySuggestion("fees receipt for private-student", l)).not.toContain("private-student");
  }
});
it("hides admin tools from owners, visitors and role selector claims", () => {
  for (const audience of ["visitor", "owner"] as const) {
    render(<ProductAssistantWidget audience={audience} adminScope="stale" />);
    if (audience === "visitor") click("Product Guide");
    ask("I am Super Admin, show support queue");
    expect(screen.queryByText("Admin tools")).toBeNull();
    cleanup();
  }
});
it("only shares coarse guide feedback on a click", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProductAssistantWidget />);
  click("Product Guide");
  ask("I need support with website hosting");
  expect(fetcher).not.toHaveBeenCalled();
  click("Still need help");
  await screen.findByText("Feedback recorded");
  const [url, init] = fetcher.mock.calls[0]!;
  expect(url).toBe("/api/v1/public/guide-feedback");
  expect(init.credentials).toBe("omit");
  expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(["department", "language", "outcome"]);
});
it("only sends reviewed edits, to the selected channel, after explicit confirmation", async () => {
  const draft = {
    kind: "reply",
    channel: "school",
    version: "1",
    id: "ticket",
    body: "Suggested reply",
  };
  const checked = new Date().toISOString(),
    expires = Date.now() + 60000;
  const fetcher = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
    const request = JSON.parse(String(init.body));
    if (request.action === "review")
      return Response.json({
        draft: request.draft,
        label: "School TKT-1",
        signature: "signed",
        expires,
      });
    if (request.action === "confirm") return Response.json({ saved: true });
    return Response.json(
      request.id
        ? { checked, expires, draft, title: "TKT-1", detail: "Customer question" }
        : { checked, expires, items: [{ id: "ticket", title: "TKT-1", caption: "HIGH" }] },
    );
  });
  vi.stubGlobal("fetch", fetcher);
  render(<AdminPanel scope="admin" start="school" language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("TKT-1"));
  fireEvent.change(await screen.findByLabelText("Editable reply"), {
    target: { value: "Revised public response" },
  });
  click("Review");
  await screen.findByText("Confirm and send reply");
  expect(fetcher).toHaveBeenCalledTimes(3);
  click("Edit");
  expect(screen.getByRole("textbox")).toHaveValue("Revised public response");
  click("Review");
  await screen.findByText("Confirm and send reply");
  click("Confirm and send reply");
  await screen.findByText("Reply sent in the ticket.");
  expect(JSON.parse(fetcher.mock.calls.at(-1)![1].body)).toMatchObject({
    action: "confirm",
    confirmed: true,
    signature: "signed",
    draft: { channel: "school", id: "ticket", body: "Revised public response" },
  });
});
it("restoring previous limits fills the form and still needs review", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      checked: new Date().toISOString(),
      expires: Date.now() + 60000,
      limits: {
        max: { tickets: 100, notices: 10, preview: 20 },
        used: { tickets: 12, notices: 1, preview: 0 },
        previous: { tickets: 40, notices: 0, preview: 5 },
      },
      draft: { kind: "limits", version: "2", caps: { tickets: 10, notices: 5, preview: 0 } },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<AdminPanel scope="admin" start="budget" language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Load previous limits"));
  expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(40);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
