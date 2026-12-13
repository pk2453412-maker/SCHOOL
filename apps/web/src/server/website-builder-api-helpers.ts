import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { EDITOR_LIMITS } from "@arclivo/website-builder";
import {
  resolveBuilderActor,
  WebsiteBuilderServiceError,
  type BuilderActorContext,
} from "@/server/website-builder.service";

const MAX_BUILDER_REQUEST_BYTES = EDITOR_LIMITS.MAX_PAGE_PAYLOAD_BYTES + 128 * 1024;
const RATE_WINDOW_MS = 10_000;
const RATE_MAX_REQUESTS = 80;
const actorRequestWindows = new Map<string, { count: number; resetAt: number }>();

function checkBuilderRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = actorRequestWindows.get(userId);
  if (!entry || now > entry.resetAt) {
    actorRequestWindows.set(userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function requireBuilderActor(): Promise<
  | { actor: BuilderActorContext; response?: never }
  | { actor?: never; response: NextResponse }
> {
  const actor = await resolveBuilderActor();
  if (!actor) {
    return {
      response: NextResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
        { status: 401 },
      ),
    };
  }
  if (!checkBuilderRateLimit(actor.actor.userId)) {
    return {
      response: NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many rapid builder requests. Please pause briefly." } },
        { status: 429 },
      ),
    };
  }
  return { actor };
}

export async function parseBuilderJsonBody(
  request: Request,
): Promise<{ body: unknown; response?: never } | { body?: never; response: NextResponse }> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_BUILDER_REQUEST_BYTES) {
    return {
      response: NextResponse.json(
        { error: { code: "PAYLOAD_TOO_LARGE", message: "Builder configuration payload exceeds limit." } },
        { status: 413 },
      ),
    };
  }
  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_BUILDER_REQUEST_BYTES) {
    return {
      response: NextResponse.json(
        { error: { code: "PAYLOAD_TOO_LARGE", message: "Builder configuration payload exceeds limit." } },
        { status: 413 },
      ),
    };
  }
  try {
    return { body: rawText ? (JSON.parse(rawText) as unknown) : {} };
  } catch {
    return {
      response: NextResponse.json(
        { error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } },
        { status: 400 },
      ),
    };
  }
}

export function handleBuilderApiError(error: unknown): NextResponse {
  if (error instanceof WebsiteBuilderServiceError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.conflict ? { conflict: error.conflict } : {}),
        },
      },
      { status: error.status },
    );
  }
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: error.issues[0]?.message ?? "Request failed schema validation.",
        },
      },
      { status: 400 },
    );
  }
  if (error instanceof Error && error.message.startsWith("WEBSITE_")) {
    return NextResponse.json(
      { error: { code: "ENTITLEMENT_OR_QUOTA", message: error.message } },
      { status: 403 },
    );
  }
  console.error("[website-builder-api]", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "An unexpected builder service error occurred." } },
    { status: 500 },
  );
}
