import "server-only";
import { previewEnabled } from "./visitor-controls";
import { reservePreview, VisitorLimit } from "./visitor-usage.service";
import { knowledgeBase } from "@/features/marketing/product-assistant/knowledge-base";

export function isLocalPreview(host: string | null) {
  return (
    process.env.NODE_ENV === "development" &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? "")
  );
}

const languageNames = {
  en: "English",
  hi: "Hindi in Devanagari",
  hinglish: "Hinglish in Latin script",
};
let calls: number[] = [];

// This dev-only endpoint never takes a prompt, chat history or contact data.
export async function previewAnswer(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!isLocalPreview(host) || (origin !== "http://" + host && origin !== "https://" + host)) {
    return new Response(null, { status: 404 });
  }

  const params = new URL(request.url).searchParams;
  const topic = knowledgeBase.find(({ id }) => params.get("topic") === id);
  const language = params.get("language");
  if (!topic || (language !== "en" && language !== "hi" && language !== "hinglish")) {
    return new Response(null, { status: 400 });
  }

  const key = process.env.ARCLIVO_ASSISTANT_GEMINI_KEY?.trim();
  if (!key || !previewEnabled()) return new Response(null, { status: 503 });
  const now = Date.now();
  calls = calls.filter((time) => now - time < 60_000);
  if (calls.length >= 5) return new Response(null, { status: 429 });
  calls.push(now);

  try {
    await reservePreview();
    const result = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    "Rewrite the following Arclivo FAQ as a friendly support reply in " +
                    languageNames[language] +
                    ". Use at most three short sentences of plain text. " +
                    "Preserve restrictions. Add no facts, prices, promises, requests for details or links.\n" +
                    topic.answer.en,
                },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 512 },
        }),
      },
    );
    if (!result.ok) return new Response(null, { status: result.status === 429 ? 429 : 503 });
    const candidate = (await result.json()).candidates?.[0];
    const parts: { text?: string; thought?: boolean }[] = candidate?.content?.parts ?? [];
    const answer = parts
      .filter((part) => !part.thought)
      .map((part) => part.text)
      .join("")
      .trim();
    if (
      candidate?.finishReason === "STOP" &&
      answer &&
      answer.length <= 700 &&
      !/https?:|www\.|[<>]/i.test(answer)
    ) {
      return Response.json({ answer }, { headers: { "Cache-Control": "no-store" } });
    }
  } catch (error) {
    if (error instanceof VisitorLimit)
      return new Response(null, { status: 429, headers: { "Retry-After": String(error.retry) } });
    // Do not return credentials, provider errors or unvalidated text.
  }
  return new Response(null, { status: 503 });
}
