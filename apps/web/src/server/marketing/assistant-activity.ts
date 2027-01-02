import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import { activeAssistantOwner } from "@/server/school/assistant-owner-role";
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
  if (audience !== "visitor" && session?.userStatus !== "ACTIVE") return null;
  if (audience === "admin") {
    if (!session?.platformMembershipId || session.schoolId || session.membershipId) return null;
    const { userId, platformMembershipId, twoFactorVerifiedAt } = session;
    if (
      (await getPlatformProfile({ userId, platformMembershipId, twoFactorVerifiedAt })).role !==
      "Admin"
    )
      return null;
  }
  if (audience === "owner") {
    if (!session?.schoolId || !session.membershipId || session.platformMembershipId) return null;
    const { schoolId, membershipId, userId } = session;
    const owner = await withTenantTransaction(
      getPrismaClient(),
      { schoolId, actorMembershipId: membershipId, actorId: userId },
      (tx) =>
        tx.schoolRoleAssignment.findFirst({
          where: activeAssistantOwner(schoolId, membershipId, new Date()),
          select: { id: true },
        }),
    );
    if (!owner) return null;
  }
  const participant = session
    ? [session.sessionId, session.schoolId].join("/")
    : (visitorClient(h) ?? "anonymous");
  return {
    conversation: visitorFingerprint("ai-conversation", audience + "/" + participant + "/" + trace),
    school: audience === "owner" ? session!.schoolId : null,
    audience,
  };
}
export async function recordActivity(event: Record<string, unknown>) {
  try {
    await getPrismaClient()
      .$executeRaw`SELECT public.assistant_record(${JSON.stringify(event)}::jsonb)`;
    return true;
  } catch {
    console.warn("AI activity could not be recorded");
    return false;
  }
}
export async function recordClient(h: Headers, event: ClientEvent) {
  const identity = await activityIdentity(h, event.conversation, event.audience);
  if (!identity) return 403;
  const retain =
    event.transcript && event.source !== "image" && !event.topic.startsWith("verified-");
  const saved = await recordActivity({
    ...event,
    ...identity,
    evidence: "client",
    question: retain && event.kind === "question" ? reviewText(event.question).slice(0, 300) : "",
    answer: retain && event.kind === "answer" ? reviewText(event.answer) : "",
  });
  return saved ? 204 : 503;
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
