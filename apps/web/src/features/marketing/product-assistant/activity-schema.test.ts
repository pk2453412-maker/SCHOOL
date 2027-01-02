import { describe, it, expect, vi, afterEach } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { clientEvent, reviewText } from "./activity-schema";
import { useActivityLog } from "./useActivityLog";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("AI activity recording", () => {
  it("rejects browser claims of verified actions and injected fields", () => {
    const valid = {
      id: crypto.randomUUID(),
      conversation: crypto.randomUUID(),
      turn: "1",
      kind: "answer",
      audience: "visitor",
      language: "en",
      outcome: "answered",
    };
    expect(clientEvent.safeParse(valid).success).toBe(true);
    for (const patch of [
      { kind: "confirm" },
      { kind: "image" },
      { kind: "feedback" },
      { outcome: "helpful" },
      { evidence: "server" },
      { school: "any" },
      { duration: -5 },
      { outcome: "completed" },
      { answer: "a".repeat(2401) },
    ])
      expect(clientEvent.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
  it("removes common identifiers and credentials from permitted snippets", () => {
    expect(reviewText("email person@example.com call +91 99887 77665")).toBe(
      "email [email] call [number]",
    );
    expect(reviewText("my password is private")).toBe("[Sensitive text omitted]");
    expect(reviewText("OTP 123456")).toBe("[Sensitive text omitted]");
    expect(reviewText("school help")).toBe("school help");
  });
  const turn = {
    id: 1,
    question: "What does Arclivo do?",
    language: "en" as const,
    response: {
      topicId: "erp-demo",
      answer: { en: "School ERP", hi: "School ERP", hinglish: "School ERP" },
    },
  };
  for (const consent of [false, true])
    it("records each turn once with consent " + consent, async () => {
      const fetch = vi.fn(async () => new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetch);
      const hook = renderHook(({ turns }) => useActivityLog(turns, "visitor", undefined, false), {
        initialProps: { turns: [] as (typeof turn)[] },
      });
      act(() => hook.result.current.setTranscript(consent));
      hook.rerender({ turns: [turn] });
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
      hook.rerender({ turns: [turn] });
      expect(fetch).toHaveBeenCalledTimes(2);
      const bodies = fetch.mock.calls.map((c) =>
        JSON.parse((c as unknown as [string, RequestInit])[1].body as string),
      );
      expect(bodies[0].transcript).toBe(consent);
      expect(bodies[1].transcript).toBe(consent);
      expect(bodies[0].question).toBe(consent ? turn.question : "");
      expect(bodies[1].answer).toBe(consent ? turn.response.answer.en : "");
      expect(bodies[0].conversation).toBe(bodies[1].conversation);
    });
  it("starts a separate conversation without consent after reset", () => {
    const fetch = vi.fn(
      async (_url: string, _init: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal("fetch", fetch);
    const hook = renderHook(({ turns }) => useActivityLog(turns, "visitor", undefined, false), {
      initialProps: { turns: [] as (typeof turn)[] },
    });
    act(() => hook.result.current.setTranscript(true));
    hook.rerender({ turns: [turn] });
    hook.rerender({ turns: [] });
    act(() => hook.result.current.reset());
    hook.rerender({ turns: [turn] });
    const events = fetch.mock.calls.map(([, init]) => JSON.parse(String(init.body)));
    expect(events).toHaveLength(4);
    expect(events[2].conversation).not.toEqual(events[0].conversation);
    expect(events[2].question).toBe("");
    expect(events[3].answer).toBe("");
  });
  it("logs one completed answer after generation and never records preview activity", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const pending = { ...turn, generation: "pending" };
    const hook = renderHook(
      ({ item, disabled }) => useActivityLog([item], "admin", undefined, disabled),
      { initialProps: { item: pending, disabled: true } },
    );
    expect(fetch).not.toHaveBeenCalled();
    hook.rerender({ item: pending, disabled: false });
    expect(fetch).toHaveBeenCalledTimes(1);
    hook.rerender({ item: { ...pending, generation: "generated" }, disabled: false });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("excludes image and private lookup text even with consent", () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const hook = renderHook(({ turns }) => useActivityLog(turns, "owner", undefined, false), {
      initialProps: { turns: [] as (typeof turn & { lookup?: string; thumbnail?: string })[] },
    });
    act(() => hook.result.current.setTranscript(true));
    hook.rerender({
      turns: [
        { ...turn, lookup: "fees" },
        { ...turn, id: 2, thumbnail: "data:image/png" },
      ],
    });
    for (const call of fetch.mock.calls)
      expect(
        JSON.parse((call as unknown as [string, RequestInit])[1].body as string).transcript,
      ).toBe(false);
  });
});
