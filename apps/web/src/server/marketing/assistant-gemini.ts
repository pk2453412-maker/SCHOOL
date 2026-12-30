import "server-only";
import { z } from "zod";
import { previewEnabled } from "./visitor-controls";
import { reservePreview, VisitorLimit } from "./visitor-usage.service";
import { knowledgeBase } from "@/features/marketing/product-assistant/knowledge-base";

const languageNames = {
  en: "English",
  hi: "Hindi in Devanagari",
  hinglish: "Hinglish in Latin script",
};
let calls: number[] = [];

export const geminiRequest = z.strictObject({
  action: z.literal("gemini"),
  scope: z.string().regex(/^[a-f0-9]{64}$/),
  topic: z
    .string()
    .min(1)
    .max(80)
    .refine((id) => knowledgeBase.some((item) => item.id === id)),
  language: z.enum(["en", "hi", "hinglish"]),
});

// Call only after workspace authorization has finished. The provider receives
// a reviewed public answer, never a scope, question, transcript or record.
export async function workspaceAnswer({ topic, language }: z.infer<typeof geminiRequest>) {
  const result = await generateAnswer(topic, language);
  return { answer: result.status === 200 ? result.answer : null };
}

type Result = { status: 200; answer: string } | { status: 400 | 429 | 503; retry?: number };
export async function generateAnswer(
  id: string,
  language: keyof typeof languageNames,
): Promise<Result> {
  const topic = knowledgeBase.find((item) => item.id === id);
  if (!topic) return { status: 400 };
  const key = process.env.ARCLIVO_ASSISTANT_GEMINI_KEY?.trim();
  if (!key || !previewEnabled()) return { status: 503 };
  const now = Date.now();
  calls = calls.filter((time) => now - time < 60_000);
  if (calls.length >= 5) return { status: 429 };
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
    if (!result.ok) return { status: result.status === 429 ? 429 : 503 };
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
      return { status: 200, answer };
    }
  } catch (error) {
    if (error instanceof VisitorLimit) return { status: 429, retry: error.retry };
    // Do not return credentials, provider errors or unvalidated text.
  }
  return { status: 503 };
}
