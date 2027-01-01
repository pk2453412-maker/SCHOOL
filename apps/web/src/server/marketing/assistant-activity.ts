import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { visitorClient, visitorFingerprint } from "./visitor-controls";
import {
  reviewText,
  type ClientEvent,
} from "@/features/marketing/product-assistant/activity-schema";

export async function activityIdentity(
  h: Headers,
  trace: string,
  audience: ClientEvent["audience"],
) {
  const identity = audience === "visitor" ? null : await getVerifiedRequestSession();
  const session = identity?.authMode === "COOKIE" ? identity.session : null;
  if (audience === "admin" && !session?.platformMembershipId) return null;
  if (audience === "owner" && (!session?.schoolId || !session.membershipId)) return null;
  return {
    conversation: visitorFingerprint(
      "ai-conversation",
      audience + "/" + (session?.userId ?? visitorClient(h) ?? "anonymous") + "/" + trace,
    ),
    school: audience === "owner" ? session!.schoolId : null,
    audience,
  };
}
export async function recordActivity(event: Record<string, unknown>) {
  try {
    await getPrismaClient()
      .$executeRaw`SELECT public.assistant_record(${JSON.stringify(event)}::jsonb)`;
  } catch {
    console.warn("AI activity could not be recorded");
  }
}
export async function recordClient(h: Headers, event: ClientEvent) {
  const identity = await activityIdentity(h, event.conversation, event.audience);
  if (!identity) return false;
  await recordActivity({
    ...event,
    ...identity,
    evidence: "client",
    question: event.transcript ? reviewText(event.question) : "",
    answer: event.transcript ? reviewText(event.answer) : "",
  });
  return true;
}

// The wrapper observes successful authorized operations and their returned outcome.
// It never reads the contents of school records, drafts, tokens or image uploads.
export async function observeAction<T>(
  request: Request,
  audience: "owner" | "admin",
  input: { action: string; topic?: string; language?: string; draft?: { kind: string } },
  operation: () => Promise<T>,
): Promise<T> {
  const start = Date.now();
  const trace = z.uuid().safeParse(request.headers.get("x-support-conversation"));
  const turn = request.headers.get("x-support-turn") ?? "";
  let result: T;
  try {
    result = await operation();
  } catch (error) {
    if (trace.success) {
      const identity = await activityIdentity(request.headers, trace.data, audience).catch(
        () => null,
      );
      if (identity)
        await recordActivity({
          ...identity,
          id: randomUUID(),
          evidence: "server",
          kind: input.action,
          source: input.action === "gemini" ? "gemini" : "tool",
          topic: input.topic ?? input.draft?.kind ?? "",
          outcome: "failed",
          duration: Math.min(120000, Date.now() - start),
          turn: /^[a-z0-9-]{1,48}$/.test(turn) ? turn : "",
        });
    }
    throw error;
  }
  const identity = await activityIdentity(
    request.headers,
    trace.success ? trace.data : randomUUID(),
    audience,
  ).catch(() => null);
  if (identity) {
    const generated = input.action === "gemini" && !!(result as { answer?: unknown })?.answer;
    await recordActivity({
      ...identity,
      id: randomUUID(),
      evidence: "server",
      kind: input.action,
      source: input.action === "gemini" ? (generated ? "gemini" : "fallback") : "tool",
      topic: input.topic ?? input.draft?.kind ?? "",
      language: input.language ?? "",
      outcome:
        input.action === "gemini"
          ? generated
            ? "answered"
            : "fallback"
          : input.action === "review"
            ? "awaiting_confirmation"
            : "completed",
      duration: Math.min(120000, Date.now() - start),
      turn: /^[a-z0-9-]{1,48}$/.test(turn) ? turn : "",
    });
  }
  return result;
}
