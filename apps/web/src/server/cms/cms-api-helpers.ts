import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CmsServiceError } from "./cms-auth";

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "";
  return fwd.split(",")[0]?.trim() || "127.0.0.1";
}

export async function parseSafeJson(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 512 * 1024) {
    throw new CmsServiceError("Request payload exceeds maximum JSON size.", 413, "PAYLOAD_TOO_LARGE");
  }
  return raw ? JSON.parse(raw) : {};
}

export function handleCmsApiError(err: unknown): NextResponse {
  if (err instanceof CmsServiceError) {
    return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: err.issues[0]?.message ?? "Invalid payload." } },
      { status: 400 },
    );
  }
  if (err instanceof RangeError) {
    return NextResponse.json({ error: { code: "LIMIT_EXCEEDED", message: err.message } }, { status: 400 });
  }
  if (err instanceof Error && err.message.startsWith("WEBSITE_")) {
    return NextResponse.json({ error: { code: "QUOTA_OR_ENTITLEMENT", message: err.message } }, { status: 403 });
  }
  console.error("[cms-api]", err);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "An unexpected CMS error occurred." } },
    { status: 500 },
  );
}
