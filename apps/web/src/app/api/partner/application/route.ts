import { createHash, randomBytes } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import { consumeLoginRateLimit } from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";

const text = z.string().trim().min(1).max(120);
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), key: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict(),
  z.object({ action: z.literal("resubmit"), key: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict(),
  z.object({ action: z.literal("apply"), email: z.email().max(254), name: z.string().trim().min(2).max(160),
    phone: z.string().regex(/^\+[0-9]{8,15}$/), state: text, district: text, city: text, postalCode: text,
    language: text, experience: z.string().trim().max(500), territory: text, referralCode: z.string().trim().regex(/^[A-Za-z0-9-]{4,24}$/).optional(), terms: z.literal(true) }).strict(),
]);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export async function POST(request: Request) {
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Check the application fields or tracking code.", 400);
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = await consumeLoginRateLimit(getServerEnv().REDIS_URL, "partner-application:" + address, 15, 900);
  if (!rate.allowed) return errorResponse("RATE_LIMITED", "Try again later.", 429);
  const db = getPrismaClient();
  if (parsed.data.action === "status") {
    const [record] = await db.$queryRaw<Array<{ status: string; decision: string | null }>>`
      SELECT status, decision FROM public.sales_partner_application_status(${digest(parsed.data.key)})`;
    if (!record) return errorResponse("NOT_FOUND", "Application tracking is unavailable for this code.", 404);
    const response = successResponse(record);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (parsed.data.action === "resubmit") {
    const [result] = await db.$queryRaw<Array<{ outcome: string }>>`SELECT public.resubmit_partner_application(${digest(parsed.data.key)}) AS outcome`;
    if (result?.outcome === "NOT_FOUND") return errorResponse("NOT_FOUND", "Application tracking code not found.", 404);
    if (result?.outcome !== "RESUBMITTED") return errorResponse("NOT_READY", "Only a rejected application can be resubmitted. Contact Admin if this decision needs review.", 409);
    const response = successResponse({ status: "SUBMITTED" });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  const { name, email, phone, terms, action, referralCode, ...details } = parsed.data;
  const key = randomBytes(32).toString("base64url");
  const [submission] = await db.$queryRaw<Array<{ result: string }>>`SELECT public.submit_partner_application(${email.toLowerCase()}, ${name}, ${phone},
    ${JSON.stringify({ ...details, programmeTermsAcceptedAt: new Date().toISOString() })}::jsonb, ${digest(key)}, ${referralCode ?? null})::text AS result`;
  if (submission?.result === "INVALID_REFERRAL") {
    return errorResponse("INVALID_REFERRAL", "This referral link is no longer active. Continue without the referral or ask the partner for a current link.", 400);
  }
  if (submission?.result !== "CREATED") {
    return errorResponse("APPLICATION_EXISTS", "An application already exists for this email. Use the private tracking code from that submission.", 409);
  }
  const response = successResponse({ key, status: "RECEIVED" });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
