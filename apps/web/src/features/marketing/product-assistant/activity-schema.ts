import { z } from "zod";
export const clientEvent = z
  .strictObject({
    id: z.uuid(),
    conversation: z.uuid(),
    turn: z.string().regex(/^[a-z0-9-]{1,48}$/),
    kind: z.enum(["question", "answer", "feedback", "image", "handoff"]),
    audience: z.enum(["visitor", "owner", "admin"]),
    language: z.enum(["en", "hi", "hinglish"]),
    topic: z
      .string()
      .max(80)
      .regex(/^[a-z0-9-]*$/)
      .default(""),
    role: z
      .string()
      .max(80)
      .regex(/^[A-Za-z0-9_ -]*$/)
      .default(""),
    source: z.enum(["faq", "gemini", "fallback", "school", "image", "none"]).default("none"),
    outcome: z.enum([
      "received",
      "answered",
      "helpful",
      "unresolved",
      "unmatched",
      "abandoned",
      "requested",
      "failed",
    ]),
    duration: z.int().min(0).max(120000).default(0),
    transcript: z.boolean().default(false),
    question: z.string().max(300).default(""),
    answer: z.string().max(2400).default(""),
  })
  .refine(({ kind, outcome }) => {
    switch (kind) {
      case "question":
      case "image":
        return outcome === "received";
      case "answer":
        return outcome === "answered";
      case "feedback":
        return ["helpful", "unresolved", "unmatched", "abandoned"].includes(outcome);
      case "handoff":
        return outcome === "requested";
    }
  }, "Invalid outcome for this type of activity");
export type ClientEvent = z.infer<typeof clientEvent>;
// Text is optional. Never retain credentials, addresses or account numbers in review snippets.
export function reviewText(text: string) {
  if (
    /password|passwd|secret|api.?key|token|otp|पासवर्ड|ओटीपी|\b(?:AQ\.|AIza)[\w-]{20,}/i.test(text)
  )
    return "[Sensitive text omitted]";
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/\+?\d[\d ()-]{6,}\d/g, "[number]")
    .slice(0, 2400);
}
