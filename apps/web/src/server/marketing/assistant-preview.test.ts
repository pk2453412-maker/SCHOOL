import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const quota = vi.hoisted(() => vi.fn());
vi.mock("./visitor-usage.service", () => ({
  reservePreview: quota,
  VisitorLimit: class extends Error {
    retry = 60;
  },
}));
import { VisitorLimit } from "./visitor-usage.service";
import { previewAnswer } from "./assistant-preview";

const request = (
  query = "topic=pricing&language=hinglish",
  host = "localhost:3000",
  origin = "http://" + host,
) =>
  new Request("http://" + host + "/dev/product-assistant/preview?" + query, {
    method: "POST",
    headers: { host, origin },
  });

describe("Internal Gemini preview", () => {
  const network = vi.fn();
  let clock = Date.now();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    clock += 60_001;
    vi.setSystemTime(clock);
    quota.mockReset();
    vi.stubEnv("VISITOR_SUPPORT_MODE", "active");
    vi.stubEnv("VISITOR_GEMINI_DAILY_LIMIT", "20");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ARCLIVO_ASSISTANT_GEMINI_KEY", "fake-test-key");
    vi.stubGlobal("fetch", network.mockReset());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("fails closed outside local dev, for arbitrary prompts and without a key", async () => {
    expect((await previewAnswer(request(undefined, "public.example"))).status).toBe(404);
    expect(
      (await previewAnswer(request(undefined, undefined, "https://other.example"))).status,
    ).toBe(404);
    expect((await previewAnswer(request("topic=personal&language=en"))).status).toBe(400);
    expect((await previewAnswer(request("topic=pricing&language=custom"))).status).toBe(400);
    vi.stubEnv("NODE_ENV", "production");
    expect((await previewAnswer(request())).status).toBe(404);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ARCLIVO_ASSISTANT_GEMINI_KEY", "");
    expect((await previewAnswer(request())).status).toBe(503);
    expect(network).not.toHaveBeenCalled();
  });

  it("honours provider rollback and shared daily quota before any network request", async () => {
    vi.stubEnv("VISITOR_SUPPORT_MODE", "faq");
    expect((await previewAnswer(request())).status).toBe(503);
    vi.stubEnv("VISITOR_SUPPORT_MODE", "active");
    vi.stubEnv("VISITOR_GEMINI_DAILY_LIMIT", "0");
    expect((await previewAnswer(request())).status).toBe(503);
    vi.stubEnv("VISITOR_GEMINI_DAILY_LIMIT", "1");
    quota.mockRejectedValueOnce(new VisitorLimit(60, "preview"));
    const response = await previewAnswer(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(network).not.toHaveBeenCalled();
  });
  it("uses only approved text and returns the finished answer without thoughts", async () => {
    network.mockResolvedValueOnce(
      Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ thought: true, text: "private" }, { text: "Plans dekhein." }] },
          },
        ],
      }),
    );
    const response = await previewAnswer(
      request("topic=pricing&language=hinglish&question=personal"),
    );
    expect(await response.json()).toEqual({ answer: "Plans dekhein." });
    const [url, options] = network.mock.calls[0]!;
    expect(url).toContain("gemini-3.5-flash-lite:generateContent");
    expect(options.headers["x-goog-api-key"]).toBe("fake-test-key");
    expect(options.body).toContain("Hinglish");
    expect(options.body).not.toContain("personal");
  });

  it("previews a known guide without sending other query parameters or contact details", async () => {
    network.mockResolvedValueOnce(
      Response.json({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Sample answer" }] } }],
      }),
    );
    const result = await previewAnswer(
      request("topic=receipts&language=hi&message=visitor@example.org"),
    );
    expect(result.status).toBe(200);
    const body = network.mock.calls[0]![1].body;
    expect(body).toContain("Receipt PDF");
    expect(body).toContain("Hindi in Devanagari");
    expect(body).not.toContain("visitor@example.org");
  });

  it("falls back on quota, failure, incomplete responses and unexpected links", async () => {
    network
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(Response.json({ candidates: [] }))
      .mockResolvedValueOnce(
        Response.json({
          candidates: [
            { finishReason: "STOP", content: { parts: [{ text: "https://other.example" }] } },
          ],
        }),
      );
    for (const status of [429, 503, 503, 503]) {
      expect((await previewAnswer(request())).status).toBe(status);
    }
  });
});
