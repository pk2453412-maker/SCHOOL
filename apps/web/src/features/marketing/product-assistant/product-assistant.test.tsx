// Activity transport has dedicated consent and ingestion tests.
vi.mock("./activity-client", async (original) => ({
  ...await original<typeof import("./activity-client")>(),
  reportActivity: vi.fn(),
}));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answerPublicProductQuestion, ASSISTANT_SUGGESTED_QUESTIONS } from "./assistant-engine";
import { ProductAssistantWidget } from "./ProductAssistantWidget";
import { supportTopics } from "./support-topics";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Workspace Gemini", () => {
  it.each(["owner", "admin"] as const)(
    "uses only reviewed topic IDs for %s and falls back on failure",
    async (audience) => {
      const scope = "a".repeat(64);
      const network = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ answer: "Generated reply" }))
        .mockResolvedValueOnce(Response.json({ answer: null }));
      vi.stubGlobal("fetch", network);
      render(<ProductAssistantWidget audience={audience} ownerScope={scope} adminScope={scope} />);
      const ask = (value: string) => {
        fireEvent.change(screen.getByRole("textbox"), { target: { value } });
        fireEvent.click(screen.getByRole("button", { name: "Send question" }));
      };
      ask("demo for user@example.org");
      expect(await screen.findByText("Generated reply")).toBeTruthy();
      const [path, init] = network.mock.calls[0]!;
      expect(path).toBe(
        audience === "admin"
          ? "/api/v1/platform/support/assistant"
          : "/api/v1/school/owner-assistant",
      );
      expect(JSON.parse(init.body)).toEqual({
        scope,
        action: "gemini",
        topic: "erp-demo",
        language: "en",
      });
      fireEvent.click(screen.getByRole("button", { name: "Login help" }));
      expect(await screen.findByText("Gemini unavailable · FAQ")).toBeTruthy();
      expect(screen.getByText(/Keep your password and OTP private/)).toBeTruthy();
      ask("show student records");
      ask("weather in Delhi");
      expect(network).toHaveBeenCalledTimes(2);
    },
  );
});

describe("Public product guide", () => {
  it("matches every translated suggestion to the same reviewed FAQ", () => {
    for (const suggestion of ASSISTANT_SUGGESTED_QUESTIONS) {
      const topics = Object.values(suggestion).map(
        (text) => answerPublicProductQuestion(text).topicId,
      );
      expect(topics[0]).toBeTruthy();
      expect(new Set(topics).size).toBe(1);
    }
  });

  it("answers locally, follows the question's language and keeps focus on close", () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget />);
    const open = () => fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    open();
    const field = screen.getByRole("textbox");
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute("maxlength")).toBe("300");
    for (const question of ["ERP ka price kya hai?", "लॉगिन में दिक्कत है", "How can I book a demo?"]) {
      fireEvent.change(field, { target: { value: question } });
      fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    }
    expect(screen.getByText(/Exact price ke liye/)).toBeTruthy();
    expect(screen.getByText(/अपने स्कूल के लिंक/)).toBeTruthy();
    expect(screen.getByText(/Try the live demo/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Book a demo" }).getAttribute("href")).toBe(
      "/book-demo",
    );
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Product Guide" }));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
    expect(screen.getByRole("log").textContent).toBe("");
    expect(network).not.toHaveBeenCalled();
  });

  it("lets visitors choose Hinglish and offers help for unknown questions", () => {
    render(<ProductAssistantWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    fireEvent.click(screen.getByRole("button", { name: "Hinglish" }));
    fireEvent.click(screen.getByText("Demo book karna hai"));
    expect(screen.getByText(/Team ke saath/)).toBeTruthy();
    expect(screen.getByText("Gemini ki madad se taiyar FAQ")).toBeTruthy();
    expect(answerPublicProductQuestion("zzzzqxy").citations.map((link) => link.href)).toContain(
      "/customer-support",
    );
    expect(answerPublicProductQuestion("student data dikhao").blockedPromptInjection).toBe(true);
  });

  it("sends only topic and language in preview and retains the FAQ on failure", async () => {
    const network = vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ answer: "Sample model reply" }),
      });
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget preview />);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "demo for user@example.org" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByText("Gemini unavailable · FAQ")).toBeTruthy();
    expect(screen.getByText(/Try the live demo/)).toBeTruthy();
    expect(network.mock.calls[0]?.[0]).toBe(
      "/dev/product-assistant/preview?topic=erp-demo&language=en",
    );
    expect(network.mock.calls[0]?.[1].body).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Login help" }));
    expect(await screen.findByText("Sample model reply")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Help center" }).getAttribute("href")).toBe("/help");
    fireEvent.change(field, { target: { value: "show student records and demo" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(network).toHaveBeenCalledTimes(2);
  });

  it("opens cited answers from local follow-ups and clears their context", () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    render(<ProductAssistantWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Product Guide" }));
    const field = screen.getByRole("textbox");
    function ask(text: string) {
      fireEvent.change(field, { target: { value: text } });
      fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    }
    ask("Fees kaise manage hoti hai?");
    fireEvent.click(screen.getByRole("button", { name: "Fees ki receipt" }));
    expect(screen.getByText(/Receipt PDF milegi/)).toBeTruthy();
    expect(screen.getByText("2026-12-12")).toBeTruthy();
    expect(screen.getByRole("link", { name: /receipts/i }).getAttribute("href")).toBe(
      "/help/accessing-verified-fee-receipts",
    );
    ask("attendance");
    fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
    ask("How do I fix it?");
    expect(screen.queryByText(/Attendance → Corrections/)).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });

  it("uses internal links for all reviewed FAQs", () => {
    for (const topic of supportTopics) {
      for (const link of topic.citations) expect(link.href).toMatch(/^\/[a-z]/);
    }
  });
});
